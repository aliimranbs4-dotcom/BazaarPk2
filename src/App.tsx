import { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { ProductDetailView } from './components/ProductDetailView';
import { MessagesView } from './components/MessagesView';
import { BuyerDashboardView } from './components/BuyerDashboardView';
import { SellerDashboardView } from './components/SellerDashboardView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { NewsView } from './components/NewsView';
import { GuideView } from './components/GuideView';
import { PoliciesView } from './components/PoliciesView';
import { Footer } from './components/Footer';
import {
  Announcement,
  AppView,
  CategoryItem,
  Listing,
  NotificationItem,
  PlatformSettings,
} from './types/marketplace';
import {
  fetchAnnouncements,
  fetchCategories,
  fetchListings,
  fetchPlatformSettings,
  fetchWishlist,
  markNotificationRead,
  openOrCreateThread,
  toggleWishlistItem,
} from './lib/marketplaceService';
import { SEED_ANNOUNCEMENTS, SEED_LISTINGS } from './data/seedData';
import { db } from './lib/firebase';
import { realtime } from './lib/realtime';

function MarketplaceApp() {
  const { user, profile, authReady, authError, clearAuthError, signInWithGoogle } = useAuth();
  const [view, setView] = useState<AppView>('home');
  const [darkMode, setDarkMode] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [dbListings, setDbListings] = useState<Listing[]>([]);
  const [dbAnnouncements, setDbAnnouncements] = useState<Announcement[]>([]);
  const [dbCategories, setDbCategories] = useState<CategoryItem[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>({
    topupFeePercent: 1.5,
    commissionPercent: 3,
    launchCity: 'Lahore',
    activeCities: ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan'],
    maintenanceMode: false,
  });

  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [selectedPolicyId, setSelectedPolicyId] = useState('about');
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('All Pakistan');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Theme sync on <html>
  useEffect(() => {
    const saved =
      window.localStorage.getItem('bazarpk_theme') ??
      window.localStorage.getItem('bazaarpk_theme');
    if (saved === 'dark') {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleDark = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      window.localStorage.setItem('bazarpk_theme', next ? 'dark' : 'light');
      return next;
    });
  };

  // Live 1-second auction countdown ticker
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadGlobalData = async () => {
    try {
      const [lst, ann, cfg, cats] = await Promise.all([
        fetchListings(60),
        fetchAnnouncements(20),
        fetchPlatformSettings(),
        fetchCategories(60),
      ]);
      setDbListings(lst);
      setDbAnnouncements(ann);
      setSettings(cfg);
      setDbCategories(cats);
    } catch {
      // Fallback to read-only launch preview when database is empty or offline
    }
  };

  useEffect(() => {
    void loadGlobalData();
    const unsubAnn = realtime.on('announcement:updated', () => {
      void loadGlobalData();
    });
    const unsubBid = realtime.on('auction:bid', (payload) => {
      const lid = String(payload.listingId || '');
      const amt = Number(payload.amountPkr || 0);
      const bidder = String(payload.bidderName || '');
      const cnt = Number(payload.bidCount || 0);
      if (!lid || !amt) return;
      setDbListings((prev) =>
        prev.map((item) =>
          item.id === lid
            ? { ...item, currentBidPkr: amt, highestBidderName: bidder, bidCount: cnt || item.bidCount + 1 }
            : item
        )
      );
    });
    return () => {
      unsubAnn();
      unsubBid();
    };
  }, []);

  // Load wishlist and subscribe to notifications only when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setWishlistIds(new Set());
      setNotifications([]);
      return;
    }
    void fetchWishlist(user.uid).then((items) => {
      setWishlistIds(new Set(items.map((i) => i.listingId)));
    });
    const q = query(collection(db, 'notifications', user.uid, 'items'), limit(25));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as NotificationItem));
      },
      () => {
        // Ignore transient permission errors before profile bootstrap completes
      }
    );
    return unsub;
  }, [authReady, user]);

  // Display Firestore records when seeded; otherwise show clearly marked launch preview
  const isPreviewData = dbListings.length === 0;
  const listings: Listing[] = useMemo(() => {
    if (dbListings.length > 0) return dbListings;
    return SEED_LISTINGS.map((s) => ({ ...s, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
  }, [dbListings]);

  const announcements: Announcement[] = useMemo(() => {
    if (dbAnnouncements.length > 0) return dbAnnouncements.filter((a) => a.active);
    return SEED_ANNOUNCEMENTS.map((a) => ({ ...a, createdAt: new Date().toISOString() }));
  }, [dbAnnouncements]);

  const activeListing = useMemo(
    () => listings.find((l) => l.id === selectedListingId) || null,
    [listings, selectedListingId]
  );

  const navigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenListing = (listing: Listing) => {
    setSelectedListingId(listing.id);
    navigate('product');
  };

  const handleToggleWishlist = async (listing: Listing) => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const already = wishlistIds.has(listing.id);
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(listing.id);
      else next.add(listing.id);
      return next;
    });
    try {
      await toggleWishlistItem(user.uid, listing, already);
    } catch {
      // Revert optimistic toggle if write failed
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (already) next.add(listing.id);
        else next.delete(listing.id);
        return next;
      });
    }
  };

  const handleMessageSeller = async (listing: Listing) => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (user.uid === listing.sellerId) {
      navigate('messages');
      return;
    }
    const thr = await openOrCreateThread({
      buyerId: user.uid,
      buyerName: profile?.displayName || user.displayName || 'Buyer',
      sellerId: listing.sellerId,
      sellerName: listing.sellerName,
      listingId: listing.id,
      listingTitle: listing.title,
    });
    setActiveThreadId(thr.id);
    navigate('messages');
  };

  const handleMarkNotifRead = (id: string) => {
    if (!user) return;
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    void markNotificationRead(user.uid, id);
  };

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Header
        activeView={view}
        darkMode={darkMode}
        announcement={!bannerDismissed && announcements.length > 0 ? announcements[0] : null}
        notifications={notifications}
        onNavigate={navigate}
        onToggleDark={toggleDark}
        onMarkNotifRead={handleMarkNotifRead}
        onDismissAnnouncement={() => setBannerDismissed(true)}
      />

      {authError && (
        <div className="bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-red-800 dark:text-red-200">
            <span className="truncate">{authError}</span>
            <button type="button" onClick={clearAuthError} className="font-semibold underline shrink-0">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {profile?.accountStatus === 'suspended' && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            Your BazarPk account is currently suspended pending moderation review. Contact Support through Policies &amp; Contact for assistance.
          </div>
        </div>
      )}

      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            listings={listings}
            nowMs={nowMs}
            searchQuery={searchQuery}
            selectedCity={selectedCity}
            wishlistIds={wishlistIds}
            isPreviewData={isPreviewData}
            onSearchChange={setSearchQuery}
            onCityChange={setSelectedCity}
            onSearchSubmit={() => navigate('marketplace')}
            onNavigate={navigate}
            onSelectCategory={(cat, type) => {
              setSelectedCategory(cat);
              navigate(type === 'service' ? 'services' : 'marketplace');
            }}
            onOpenListing={handleOpenListing}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {(view === 'marketplace' || view === 'auctions' || view === 'services') && (
          <CatalogView
            mode={view}
            listings={listings}
            categories={dbCategories}
            nowMs={nowMs}
            searchQuery={searchQuery}
            selectedCity={selectedCity}
            selectedCategory={selectedCategory}
            wishlistIds={wishlistIds}
            onSearchChange={setSearchQuery}
            onCityChange={setSelectedCity}
            onCategoryChange={setSelectedCategory}
            onOpenListing={handleOpenListing}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'product' && activeListing && (
          <ProductDetailView
            listing={activeListing}
            nowMs={nowMs}
            settings={settings}
            wishlisted={wishlistIds.has(activeListing.id)}
            isPreviewListing={isPreviewData}
            onBack={() => navigate(activeListing.isAuction ? 'auctions' : activeListing.listingType === 'service' ? 'services' : 'marketplace')}
            onToggleWishlist={handleToggleWishlist}
            onMessageSeller={handleMessageSeller}
            onOrderCreated={() => void loadGlobalData()}
            onListingUpdated={(updated) => {
              setDbListings((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
            }}
          />
        )}

        {view === 'messages' && <MessagesView initialThreadId={activeThreadId} />}

        {view === 'buyer' && (
          <BuyerDashboardView
            listings={listings}
            onOpenListing={handleOpenListing}
            onRemoveWishlist={(listingId) => {
              const target = listings.find((l) => l.id === listingId);
              if (target) void handleToggleWishlist(target);
            }}
          />
        )}

        {view === 'seller' && (
          <SellerDashboardView
            listings={dbListings}
            categories={dbCategories}
            settings={settings}
            onListingCreated={() => void loadGlobalData()}
          />
        )}

        {view === 'admin' && (
          <AdminDashboardView
            settings={settings}
            onRefreshGlobal={() => void loadGlobalData()}
          />
        )}

        {view === 'news' && <NewsView announcements={announcements} onNavigate={navigate} />}

        {view === 'guide' && <GuideView onNavigate={navigate} />}

        {view === 'policies' && (
          <PoliciesView
            selectedPolicyId={selectedPolicyId}
            onSelectPolicy={setSelectedPolicyId}
          />
        )}
      </main>

      <Footer
        onNavigate={navigate}
        onOpenPolicy={(id) => {
          setSelectedPolicyId(id);
          navigate('policies');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MarketplaceApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
