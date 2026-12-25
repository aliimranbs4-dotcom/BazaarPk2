import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '../lib/firebase';
import { AdminMember, UserPrivate, UserPublic } from '../types/marketplace';
import { realtime } from '../lib/realtime';

interface AuthContextValue {
  user: User | null;
  profile: UserPublic | null;
  privateProfile: UserPrivate | null;
  adminMember: AdminMember | null;
  isAdmin: boolean;
  authReady: boolean;
  signingIn: boolean;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [privateProfile, setPrivateProfile] = useState<UserPrivate | null>(null);
  const [adminMember, setAdminMember] = useState<AdminMember | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const syncUserProfiles = async (fbUser: User) => {
    try {
      const pubRef = doc(db, 'users', fbUser.uid);
      const privRef = doc(db, 'users_private', fbUser.uid);

      const pubSnap = await getDoc(pubRef);
      if (!pubSnap.exists()) {
        const newPub: UserPublic = {
          uid: fbUser.uid,
          displayName: (fbUser.displayName || 'BazarPk Member').slice(0, 80),
          city: 'Lahore',
          area: '',
          bio: '',
          photoUrl: fbUser.photoURL?.startsWith('https://') ? fbUser.photoURL.slice(0, 500) : '',
          role: 'buyer',
          kycStatus: 'unverified',
          ratingAvg: 0,
          reviewCount: 0,
          totalSales: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(pubRef, newPub);
        setProfile(newPub);
      } else {
        setProfile(pubSnap.data() as UserPublic);
      }

      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        const newPriv: UserPrivate = {
          uid: fbUser.uid,
          email: (fbUser.email || '').slice(0, 160),
          phone: '',
          fullLegalName: '',
          cnicLast4: '',
          cnicHash: '',
          address: '',
          kycStatus: 'unverified',
          kycNote: '',
          walletBalancePkr: 0,
          pendingReleasePkr: 0,
          twoFactorEnabled: false,
          updatedAt: serverTimestamp(),
        };
        await setDoc(privRef, newPriv);
        setPrivateProfile(newPriv);
      } else {
        setPrivateProfile(privSnap.data() as UserPrivate);
      }

      // Check RBAC Admin membership
      if (fbUser.emailVerified && fbUser.email === BOOTSTRAP_ADMIN_EMAIL) {
        const bootstrap: AdminMember = {
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName || 'Super Admin',
          role: 'super_admin',
          active: true,
        };
        setAdminMember(bootstrap);
      } else {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
          if (adminSnap.exists() && (adminSnap.data() as AdminMember).active) {
            setAdminMember(adminSnap.data() as AdminMember);
          } else {
            setAdminMember(null);
          }
        } catch {
          setAdminMember(null);
        }
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
      } catch (formatted) {
        setAuthError(formatted instanceof Error ? formatted.message : 'Unable to sync profile.');
      }
    }
  };

  useEffect(() => {
    void testFirestoreConnection();
    realtime.connect();

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        realtime.subscribeRoom(`user:${fbUser.uid}`);
        await syncUserProfiles(fbUser);
      } else {
        setProfile(null);
        setPrivateProfile(null);
        setAdminMember(null);
      }
      setAuthReady(true);
    });

    return () => {
      unsub();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await syncUserProfiles(auth.currentUser);
    }
  };

  const isAdmin = Boolean(
    adminMember?.active ||
      (user?.emailVerified && user?.email === BOOTSTRAP_ADMIN_EMAIL)
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        privateProfile,
        adminMember,
        isAdmin,
        authReady,
        signingIn,
        authError,
        signInWithGoogle,
        signOut,
        refreshProfile,
        clearAuthError: () => setAuthError(''),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
