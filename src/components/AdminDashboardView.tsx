import React, { useEffect, useMemo, useState } from 'react';
import {
  ADMIN_ROLE_LABELS,
  AdminMember,
  AdminRole,
  Announcement,
  AuditLogItem,
  CategoryItem,
  DisputeItem,
  Listing,
  ListingType,
  ModerationIncident,
  Order,
  PlatformSettings,
  ReportItem,
  UserPublic,
  WalletTransaction,
} from '../types/marketplace';
import {
  adminAssignRole,
  adminDeleteCategory,
  adminFetchOverview,
  adminModerateListing,
  adminSaveAnnouncement,
  adminSaveCategory,
  adminSetAccountStatus,
  adminUpdateKyc,
  adminUpdateSettings,
  seedLaunchCatalog,
  settleAuction,
  writeAuditLog,
} from '../lib/marketplaceService';
import { useAuth } from '../context/AuthContext';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDateTime, formatPkr, makeSafeId, statusLabel } from '../lib/format';
import { ImageUploader } from './ImageUploader';

type AdminTab =
  | 'overview'
  | 'users'
  | 'listings'
  | 'categories'
  | 'orders'
  | 'wallet'
  | 'moderation'
  | 'news'
  | 'settings'
  | 'roles'
  | 'logs';

interface AdminDashboardViewProps {
  settings: PlatformSettings;
  onRefreshGlobal: () => void;
}

const PAGE_SIZE = 10;

export function AdminDashboardView({ settings, onRefreshGlobal }: AdminDashboardViewProps) {
  const { user, adminMember, isAdmin, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [incidents, setIncidents] = useState<ModerationIncident[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  // Filters & Pagination
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'buyer' | 'seller'>('all');
  const [userPage, setUserPage] = useState(1);

  const [listingSearch, setListingSearch] = useState('');
  const [listingFilter, setListingFilter] = useState<string>('all');
  const [listingPage, setListingPage] = useState(1);

  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [orderPage, setOrderPage] = useState(1);

  // Category CMS form
  const [catEditId, setCatEditId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<ListingType>('product');
  const [catSubs, setCatSubs] = useState('');
  const [catOrder, setCatOrder] = useState('1');
  const [catActive, setCatActive] = useState(true);

  // Settings form
  const [topupFee, setTopupFee] = useState(String(settings.topupFeePercent));
  const [commissionFee, setCommissionFee] = useState(String(settings.commissionPercent));
  const [citiesInput, setCitiesInput] = useState(settings.activeCities.join(', '));
  const [maintenance, setMaintenance] = useState(settings.maintenanceMode);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<Announcement['category']>('eid_offer');
  const [annExpires, setAnnExpires] = useState('2027-06-30');
  const [annImages, setAnnImages] = useState<string[]>([]);

  // Staff role form
  const [staffUid, setStaffUid] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<AdminRole>('moderator');

  const loadAll = async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    try {
      const data = await adminFetchOverview();
      setOrders(data.orders);
      setListings(data.listings);
      setUsers(data.users);
      setIncidents(data.incidents);
      setReports(data.reports);
      setDisputes(data.disputes);
      setWalletTxs(data.walletTxs);
      setAnnouncements(data.announcements);
      setLogs(data.logs);
      setAdmins(data.admins);
      setCategories(data.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) void loadAll();
  }, [isAdmin]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (q && !`${u.displayName} ${u.city} ${u.uid}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, userSearch, userRoleFilter]);

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    return listings.filter((l) => {
      if (listingFilter === 'auctions' && !l.isAuction) return false;
      if (listingFilter !== 'all' && listingFilter !== 'auctions' && l.status !== listingFilter) return false;
      if (q && !`${l.title} ${l.sellerName} ${l.category} ${l.city}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [listings, listingSearch, listingFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.escrowStatus !== orderFilter) return false;
      if (q && !`${o.id} ${o.listingTitle} ${o.buyerName} ${o.sellerName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, orderSearch, orderFilter]);

  // Real live analytics breakdowns (strictly from Firestore data)
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of listings) {
      map.set(l.category, (map.get(l.category) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [listings]);

  const orderStatusBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const o of orders) {
      const cur = map.get(o.escrowStatus) || { count: 0, total: 0 };
      map.set(o.escrowStatus, { count: cur.count + 1, total: cur.total + o.totalPkr });
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [orders]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Admin Control Panel</h1>
        <p className="text-sm text-stone-600 dark:text-zinc-400">
          Sign in with an authorized administrator account to access BazarPk governance controls.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 text-white"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-3">
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
          Restricted Staff Area
        </h1>
        <p className="text-sm text-stone-600 dark:text-zinc-400">
          Your account ({user.email}) does not currently hold an active BazarPk staff role.
        </p>
      </div>
    );
  }

  const recordLog = async (action: string, targetType: string, targetId: string, summary: string) => {
    await writeAuditLog({
      actorId: user.uid,
      actorEmail: user.email || '',
      actorRole: adminMember?.role || 'super_admin',
      action,
      targetType,
      targetId,
      summary,
    });
  };

  const handleSeed = async () => {
    await seedLaunchCatalog(user.uid);
    await recordLog('seed_catalog', 'listings', 'launch-batch', 'Published Lahore launch catalog and announcements');
    setStatusMsg('Launch catalog (8 listings + 2 announcements) published to Firestore.');
    onRefreshGlobal();
    void loadAll();
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (catName.trim().length < 2) {
      setStatusMsg('Category name must be at least 2 characters.');
      return;
    }
    const id = catEditId || makeSafeId('cat');
    const subs = catSubs
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 30);
    await adminSaveCategory({
      id,
      name: catName.trim().slice(0, 64),
      listingType: catType,
      subcategories: subs,
      sortOrder: Math.max(0, Math.min(9999, Number(catOrder) || 0)),
      active: catActive,
    });
    await recordLog(catEditId ? 'update_category' : 'create_category', 'category', id, `Saved category "${catName.trim()}"`);
    setCatEditId(null);
    setCatName('');
    setCatSubs('');
    setCatOrder(String(categories.length + 1));
    setCatActive(true);
    setStatusMsg('Category saved.');
    onRefreshGlobal();
    void loadAll();
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = makeSafeId('ann');
    await adminSaveAnnouncement({
      id,
      title: annTitle.trim(),
      body: annBody.trim(),
      category: annCategory,
      imageUrl: annImages[0] || '',
      ctaLabel: 'Explore',
      ctaView: 'marketplace',
      expiresAt: annExpires,
      active: true,
      authorId: user.uid,
    });
    await recordLog('publish_announcement', 'announcement', id, annTitle.trim());
    setAnnTitle('');
    setAnnBody('');
    setAnnImages([]);
    setStatusMsg('Official announcement published.');
    onRefreshGlobal();
    void loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminUpdateSettings({
      topupFeePercent: Math.min(10, Math.max(0, Number(topupFee))),
      commissionPercent: Math.min(20, Math.max(0, Number(commissionFee))),
      launchCity: 'Lahore',
      activeCities: citiesInput
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      maintenanceMode: maintenance,
    });
    await recordLog('update_settings', 'settings', 'platform', `Top-up fee ${topupFee}%, commission ${commissionFee}%`);
    setStatusMsg('Platform settings updated.');
    onRefreshGlobal();
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminAssignRole({
      uid: staffUid.trim(),
      email: staffEmail.trim(),
      displayName: staffName.trim(),
      role: staffRole,
      active: true,
    });
    await recordLog('assign_role', 'admin', staffUid.trim(), `Assigned ${staffRole} to ${staffEmail}`);
    setStaffUid('');
    setStaffEmail('');
    setStaffName('');
    setStatusMsg('Staff permission saved.');
    void loadAll();
  };

  const pendingApprovals = listings.filter((l) => l.status === 'pending_review');
  const activeListingsCount = listings.filter((l) => l.status === 'active').length;
  const gmv = orders.reduce((acc, o) => acc + o.totalPkr, 0);
  const maxCatCount = Math.max(1, ...categoryBreakdown.map(([, c]) => c));
  const maxOrderTotal = Math.max(1, ...orderStatusBreakdown.map(([, v]) => v.total));

  const sidebarTabs: [AdminTab, string][] = [
    ['overview', 'Overview'],
    ['users', `Users & KYC (${users.length})`],
    ['listings', `Listings & Auctions (${listings.length})`],
    ['categories', `Categories CMS (${categories.length})`],
    ['orders', `Orders & Disputes (${orders.length})`],
    ['wallet', `Wallet Requests (${walletTxs.length})`],
    ['moderation', `Moderation & Reports (${incidents.length + reports.length})`],
    ['news', `News & Banners (${announcements.length})`],
    ['settings', 'Fees & City Settings'],
    ['roles', `Staff Roles (${admins.length})`],
    ['logs', `Audit Logs (${logs.length})`],
  ];

  const userTotalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const pagedUsers = filteredUsers.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE);

  const listingTotalPages = Math.max(1, Math.ceil(filteredListings.length / PAGE_SIZE));
  const pagedListings = filteredListings.slice((listingPage - 1) * PAGE_SIZE, listingPage * PAGE_SIZE);

  const orderTotalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const pagedOrders = filteredOrders.slice((orderPage - 1) * PAGE_SIZE, orderPage * PAGE_SIZE);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-4 space-y-1 lg:sticky lg:top-24">
          <div className="px-3 pb-3 mb-2 border-b border-stone-200 dark:border-zinc-800">
            <p className="font-display text-lg font-semibold text-stone-900 dark:text-zinc-100">
              BazarPk Admin
            </p>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              {ADMIN_ROLE_LABELS[adminMember?.role || 'super_admin']}
            </p>
          </div>
          {sidebarTabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`w-full text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                tab === id
                  ? 'bg-emerald-800 text-white'
                  : 'text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
              }`}
            >
              {label}
            </button>
          ))}
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {statusMsg && (
            <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-900 dark:text-emerald-200">
              {statusMsg}
            </div>
          )}

          {loading && <p className="text-xs text-stone-500">Refreshing console data...</p>}

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
                  Platform Overview
                </h1>
                <button
                  type="button"
                  onClick={() => void handleSeed()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
                >
                  Publish Lahore launch catalog
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
                  <p className="text-xs text-stone-500 dark:text-zinc-400">Gross order volume</p>
                  <p className="font-mono text-xl font-semibold tabular-nums mt-1">{formatPkr(gmv)}</p>
                </div>
                <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
                  <p className="text-xs text-stone-500 dark:text-zinc-400">Active listings</p>
                  <p className="font-mono text-xl font-semibold tabular-nums mt-1">{activeListingsCount}</p>
                </div>
                <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
                  <p className="text-xs text-stone-500 dark:text-zinc-400">Total users</p>
                  <p className="font-mono text-xl font-semibold tabular-nums mt-1">{users.length}</p>
                </div>
                <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
                  <p className="text-xs text-stone-500 dark:text-zinc-400">Pending approvals</p>
                  <p className="font-mono text-xl font-semibold tabular-nums mt-1">{pendingApprovals.length}</p>
                </div>
              </div>

              {/* Live Marketplace Analytics Charts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl space-y-4">
                  <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-zinc-100">
                    Order volume by status
                  </h2>
                  {orderStatusBreakdown.length === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-zinc-400">No live order records yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {orderStatusBreakdown.map(([status, stats]) => (
                        <div key={status} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-stone-700 dark:text-zinc-300">{statusLabel(status)} ({stats.count})</span>
                            <span className="font-mono tabular-nums text-stone-900 dark:text-zinc-100">{formatPkr(stats.total)}</span>
                          </div>
                          <div className="h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-800 dark:bg-emerald-500"
                              style={{ width: `${Math.max(4, Math.round((stats.total / maxOrderTotal) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl space-y-4">
                  <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-zinc-100">
                    Listings by top categories
                  </h2>
                  {categoryBreakdown.length === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-zinc-400">No listings recorded in Firestore yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {categoryBreakdown.map(([cat, count]) => (
                        <div key={cat} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-stone-700 dark:text-zinc-300 truncate pr-2">{cat}</span>
                            <span className="font-mono tabular-nums text-stone-900 dark:text-zinc-100">{count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-stone-800 dark:bg-zinc-300"
                              style={{ width: `${Math.max(6, Math.round((count / maxCatCount) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {pendingApprovals.length > 0 && (
                <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl space-y-3">
                  <h2 className="font-display text-lg font-semibold">Pending approval queue</h2>
                  {pendingApprovals.map((item) => (
                    <div key={item.id} className="py-2.5 border-t border-stone-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-medium text-stone-900 dark:text-zinc-100">{item.title}</p>
                        <p className="text-xs text-stone-500">{item.sellerName} · {item.category} · {formatPkr(item.pricePkr)}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminModerateListing(item.id, 'active');
                            await recordLog('approve_listing', 'listing', item.id, `Approved "${item.title}"`);
                            onRefreshGlobal();
                            void loadAll();
                          }}
                          className="px-3 py-1 text-xs font-semibold rounded bg-emerald-800 text-white"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminModerateListing(item.id, 'rejected');
                            await recordLog('reject_listing', 'listing', item.id, `Rejected "${item.title}"`);
                            onRefreshGlobal();
                            void loadAll();
                          }}
                          className="px-3 py-1 text-xs rounded border border-red-300 text-red-700"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl space-y-3">
                <h2 className="font-display text-lg font-semibold">Recent administrative activity</h2>
                {logs.length === 0 ? (
                  <p className="text-xs text-stone-500">No audit entries logged yet.</p>
                ) : (
                  logs.slice(0, 5).map((log) => (
                    <div key={log.id} className="py-2 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs">
                      <span className="text-stone-700 dark:text-zinc-300 truncate">{log.summary}</span>
                      <span className="font-mono text-stone-500 shrink-0">{formatDateTime(log.createdAt)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUserPage(1);
                  }}
                  placeholder="Search name, city, or UID..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => {
                    setUserRoleFilter(e.target.value as 'all' | 'buyer' | 'seller');
                    setUserPage(1);
                  }}
                  className="px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="all">All roles</option>
                  <option value="buyer">Buyers</option>
                  <option value="seller">Sellers</option>
                </select>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-stone-200 dark:border-zinc-800 text-xs text-stone-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">City</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">KYC</th>
                      <th className="px-4 py-3 font-medium">Standing</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                    {pagedUsers.map((u) => {
                      const suspended = u.accountStatus === 'suspended';
                      return (
                        <tr key={u.uid}>
                          <td className="px-4 py-3 font-medium">{u.displayName}</td>
                          <td className="px-4 py-3">{u.city}</td>
                          <td className="px-4 py-3 text-xs">{statusLabel(u.role)}</td>
                          <td className="px-4 py-3 text-xs">{statusLabel(u.kycStatus)}</td>
                          <td className="px-4 py-3 text-xs">{suspended ? 'Suspended' : 'Active'}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateKyc(u.uid, 'verified', 'Approved by staff');
                                await recordLog('kyc_verify', 'user', u.uid, `Verified KYC for ${u.displayName}`);
                                void loadAll();
                              }}
                              className="px-2.5 py-1 text-xs font-semibold rounded bg-emerald-800 text-white"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateKyc(u.uid, 'rejected', 'Documents incomplete');
                                await recordLog('kyc_reject', 'user', u.uid, `Rejected KYC for ${u.displayName}`);
                                void loadAll();
                              }}
                              className="px-2.5 py-1 text-xs rounded border border-red-300 text-red-700"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const next = suspended ? 'active' : 'suspended';
                                await adminSetAccountStatus(u.uid, next);
                                await recordLog(
                                  next === 'suspended' ? 'suspend_user' : 'reactivate_user',
                                  'user',
                                  u.uid,
                                  `Set account standing to ${next} for ${u.displayName}`
                                );
                                void loadAll();
                              }}
                              className="px-2.5 py-1 text-xs rounded border border-stone-300 dark:border-zinc-700"
                            >
                              {suspended ? 'Reactivate' : 'Suspend'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>Page {userPage} of {userTotalPages} ({filteredUsers.length} users)</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={userPage <= 1}
                    onClick={() => setUserPage((p) => p - 1)}
                    className="px-3 py-1 rounded border border-stone-300 dark:border-zinc-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={userPage >= userTotalPages}
                    onClick={() => setUserPage((p) => p + 1)}
                    className="px-3 py-1 rounded border border-stone-300 dark:border-zinc-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'listings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={listingSearch}
                  onChange={(e) => {
                    setListingSearch(e.target.value);
                    setListingPage(1);
                  }}
                  placeholder="Search title, seller, category..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                <select
                  value={listingFilter}
                  onChange={(e) => {
                    setListingFilter(e.target.value);
                    setListingPage(1);
                  }}
                  className="px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="all">All statuses</option>
                  <option value="pending_review">Pending review</option>
                  <option value="active">Active</option>
                  <option value="auctions">Auctions only</option>
                  <option value="draft">Draft</option>
                  <option value="paused">Paused</option>
                  <option value="rejected">Rejected</option>
                  <option value="sold">Sold</option>
                </select>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-stone-200 dark:border-zinc-800 text-xs text-stone-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Listing</th>
                      <th className="px-4 py-3 font-medium">Seller</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Price / Bid</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                    {pagedListings.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3 font-medium max-w-xs truncate">{l.title}</td>
                        <td className="px-4 py-3 text-xs">{l.sellerName}</td>
                        <td className="px-4 py-3 text-xs">
                          {statusLabel(l.status)}
                          {l.isAuction ? ` · ${statusLabel(l.auctionStatus)}` : ''}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatPkr(l.isAuction ? l.currentBidPkr || l.startingBidPkr : l.pricePkr)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                          {l.status === 'pending_review' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminModerateListing(l.id, 'active');
                                  await recordLog('approve_listing', 'listing', l.id, `Approved "${l.title}"`);
                                  onRefreshGlobal();
                                  void loadAll();
                                }}
                                className="px-2.5 py-1 text-xs font-semibold rounded bg-emerald-800 text-white"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminModerateListing(l.id, 'rejected');
                                  await recordLog('reject_listing', 'listing', l.id, `Rejected "${l.title}"`);
                                  onRefreshGlobal();
                                  void loadAll();
                                }}
                                className="px-2.5 py-1 text-xs rounded border border-red-300 text-red-700"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {l.isAuction && l.auctionStatus === 'live' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await settleAuction(l);
                                await recordLog('settle_auction', 'listing', l.id, `Settled auction "${l.title}" as ${res}`);
                                onRefreshGlobal();
                                void loadAll();
                              }}
                              className="px-2.5 py-1 text-xs font-semibold rounded border border-amber-700/40 text-amber-800 dark:text-amber-300"
                            >
                              Settle
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const next = l.status === 'active' ? 'paused' : 'active';
                              await adminModerateListing(l.id, next);
                              await recordLog('listing_status', 'listing', l.id, `Set status to ${next}`);
                              onRefreshGlobal();
                              void loadAll();
                            }}
                            className="px-2.5 py-1 text-xs rounded border border-stone-300 dark:border-zinc-700"
                          >
                            {l.status === 'active' ? 'Pause' : 'Restore'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>Page {listingPage} of {listingTotalPages} ({filteredListings.length} listings)</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={listingPage <= 1}
                    onClick={() => setListingPage((p) => p - 1)}
                    className="px-3 py-1 rounded border border-stone-300 dark:border-zinc-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={listingPage >= listingTotalPages}
                    onClick={() => setListingPage((p) => p + 1)}
                    className="px-3 py-1 rounded border border-stone-300 dark:border-zinc-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveCategory}
                className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold">
                    {catEditId ? 'Edit category' : 'Add marketplace category'}
                  </h2>
                  {catEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setCatEditId(null);
                        setCatName('');
                        setCatSubs('');
                      }}
                      className="text-xs text-stone-500"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Category name (e.g., Mobile Phones)"
                    className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                  <select
                    value={catType}
                    onChange={(e) => setCatType(e.target.value as ListingType)}
                    className="px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  >
                    <option value="product">Product</option>
                    <option value="service">Service</option>
                  </select>
                  <input
                    type="text"
                    value={catSubs}
                    onChange={(e) => setCatSubs(e.target.value)}
                    placeholder="Subcategories (comma separated, e.g., iPhone, Samsung, PTA Approved)"
                    className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={catOrder}
                    onChange={(e) => setCatOrder(e.target.value)}
                    placeholder="Sort order"
                    className="px-3 py-2 text-sm font-mono rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={catActive} onChange={(e) => setCatActive(e.target.checked)} />
                  Active in storefront and seller forms
                </label>
                <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-800 text-white">
                  {catEditId ? 'Update category' : 'Save category'}
                </button>
              </form>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl divide-y divide-stone-100 dark:divide-zinc-800">
                {categories.length === 0 ? (
                  <p className="p-6 text-xs text-stone-500">
                    No custom categories saved yet. The storefront uses the built-in 20 product and 10 service categories until you add custom entries here.
                  </p>
                ) : (
                  categories.map((cat) => (
                    <div key={cat.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                          {cat.name} · <span className="text-xs font-normal text-stone-500">{cat.listingType} · Order {cat.sortOrder} · {cat.active ? 'Active' : 'Hidden'}</span>
                        </p>
                        {cat.subcategories.length > 0 && (
                          <p className="text-xs text-stone-500 mt-0.5">{cat.subcategories.join(', ')}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCatEditId(cat.id);
                            setCatName(cat.name);
                            setCatType(cat.listingType);
                            setCatSubs(cat.subcategories.join(', '));
                            setCatOrder(String(cat.sortOrder));
                            setCatActive(cat.active);
                          }}
                          className="px-3 py-1 text-xs rounded border border-stone-300 dark:border-zinc-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminDeleteCategory(cat.id);
                            await recordLog('delete_category', 'category', cat.id, `Deleted category "${cat.name}"`);
                            onRefreshGlobal();
                            void loadAll();
                          }}
                          className="px-3 py-1 text-xs rounded border border-red-300 text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => {
                    setOrderSearch(e.target.value);
                    setOrderPage(1);
                  }}
                  placeholder="Search order ID, listing, buyer, seller..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                <select
                  value={orderFilter}
                  onChange={(e) => {
                    setOrderFilter(e.target.value);
                    setOrderPage(1);
                  }}
                  className="px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="all">All statuses</option>
                  <option value="cod_scheduled">COD scheduled</option>
                  <option value="in_escrow_pending">Escrow pending</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="released">Released</option>
                  <option value="disputed">Disputed</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-stone-200 dark:border-zinc-800 text-xs text-stone-500">
                    <tr>
                      <th className="px-4 py-3">Order ID</th>
                      <th className="px-4 py-3">Listing</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                    {pagedOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono text-xs">{o.id}</td>
                        <td className="px-4 py-3 max-w-xs truncate">{o.listingTitle}</td>
                        <td className="px-4 py-3 text-xs">{statusLabel(o.escrowStatus)}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{formatPkr(o.totalPkr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>Page {orderPage} of {orderTotalPages} ({filteredOrders.length} orders)</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={orderPage <= 1}
                    onClick={() => setOrderPage((p) => p - 1)}
                    className="px-3 py-1 rounded border border-stone-300 dark:border-zinc-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={orderPage >= orderTotalPages}
                    onClick={() => setOrderPage((p) => p + 1)}
                    className="px-3 py-1 rounded border border-stone-300 dark:border-zinc-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>

              {disputes.length > 0 && (
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-lg font-semibold">Dispute resolution queue</h2>
                  {disputes.map((d) => (
                    <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-stone-100 dark:border-zinc-800">
                      <div>
                        <p className="text-sm font-medium">{d.orderId} — {d.reason}</p>
                        <p className="text-xs text-stone-500">{statusLabel(d.status)} · {d.details}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'disputes', d.id), {
                              status: 'refunded',
                              resolutionNote: 'Refund approved by admin mediation',
                              updatedAt: serverTimestamp(),
                            });
                            await recordLog('dispute_refund', 'dispute', d.id, `Refunded order ${d.orderId}`);
                            void loadAll();
                          }}
                          className="px-3 py-1 text-xs rounded bg-red-700 text-white"
                        >
                          Approve refund
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'disputes', d.id), {
                              status: 'released',
                              resolutionNote: 'Released to seller after review',
                              updatedAt: serverTimestamp(),
                            });
                            await recordLog('dispute_release', 'dispute', d.id, `Released order ${d.orderId}`);
                            void loadAll();
                          }}
                          className="px-3 py-1 text-xs rounded bg-emerald-800 text-white"
                        >
                          Release to seller
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'wallet' && (
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl divide-y divide-stone-100 dark:divide-zinc-800">
              {walletTxs.length === 0 ? (
                <p className="p-8 text-sm text-stone-500 text-center">No wallet requests yet.</p>
              ) : (
                walletTxs.map((tx) => (
                  <div key={tx.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {statusLabel(tx.type)} · {tx.method} · {formatPkr(tx.netPkr)}
                      </p>
                      <p className="text-xs font-mono text-stone-500">
                        {tx.id} · Fee {formatPkr(tx.feePkr)} · Status: {tx.status}
                      </p>
                    </div>
                    {tx.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'wallet_transactions', tx.id), { status: 'completed' });
                            await recordLog('wallet_approve', 'wallet', tx.id, `Approved ${tx.type} ${formatPkr(tx.netPkr)}`);
                            void loadAll();
                          }}
                          className="px-3 py-1 text-xs font-semibold rounded bg-emerald-800 text-white"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'wallet_transactions', tx.id), { status: 'rejected' });
                            await recordLog('wallet_reject', 'wallet', tx.id, `Rejected ${tx.id}`);
                            void loadAll();
                          }}
                          className="px-3 py-1 text-xs rounded border border-red-300 text-red-700"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'moderation' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold">Chat moderation incidents &amp; appeals</h2>
                {incidents.length === 0 ? (
                  <p className="text-xs text-stone-500">No blocked messages recorded.</p>
                ) : (
                  incidents.map((inc) => (
                    <div key={inc.id} className="py-3 border-t border-stone-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">{inc.userName} — {inc.reason}</p>
                        <p className="text-xs text-stone-500">Appeal: {inc.appealStatus} {inc.appealNote ? `· "${inc.appealNote}"` : ''}</p>
                      </div>
                      {inc.appealStatus === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await updateDoc(doc(db, 'moderation_incidents', inc.id), { appealStatus: 'approved' });
                              await recordLog('appeal_approve', 'incident', inc.id, `Approved appeal for ${inc.userName}`);
                              void loadAll();
                            }}
                            className="px-3 py-1 text-xs rounded bg-emerald-800 text-white"
                          >
                            Approve appeal
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateDoc(doc(db, 'moderation_incidents', inc.id), { appealStatus: 'denied' });
                              await recordLog('appeal_deny', 'incident', inc.id, `Denied appeal for ${inc.userName}`);
                              void loadAll();
                            }}
                            className="px-3 py-1 text-xs rounded border border-red-300 text-red-700"
                          >
                            Deny
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold">User reports</h2>
                {reports.map((r) => (
                  <div key={r.id} className="py-3 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{r.targetLabel}</p>
                      <p className="text-xs text-stone-500">{r.reason} · {statusLabel(r.status)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'reports', r.id), { status: 'resolved' });
                        await recordLog('report_resolve', 'report', r.id, `Resolved report on ${r.targetLabel}`);
                        void loadAll();
                      }}
                      className="px-3 py-1 text-xs rounded border border-stone-300 dark:border-zinc-700"
                    >
                      Mark resolved
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'news' && (
            <form onSubmit={handlePublishAnnouncement} className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold">Publish news or promotional banner</h2>
              <ImageUploader purpose="announcement" urls={annImages} maxFiles={1} label="Banner image (optional)" onChange={setAnnImages} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title (e.g., Eid Mubarak Zero-Fee Week)"
                  className="sm:col-span-2 px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <select
                  value={annCategory}
                  onChange={(e) => setAnnCategory(e.target.value as Announcement['category'])}
                  className="px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option value="news">Official News</option>
                  <option value="update">Platform Update</option>
                  <option value="eid_offer">Eid Offer</option>
                  <option value="discount">Special Discount</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="security">Security Notification</option>
                </select>
                <input
                  type="date"
                  value={annExpires}
                  onChange={(e) => setAnnExpires(e.target.value)}
                  className="px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              </div>
              <textarea
                rows={3}
                required
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Write the official update..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
              >
                Publish announcement
              </button>
            </form>
          )}

          {tab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="max-w-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold">Fees &amp; City Rollout Settings</h2>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Wallet top-up fee (% — recommended 1% to 2%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={topupFee}
                  onChange={(e) => setTopupFee(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Marketplace commission (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={20}
                  value={commissionFee}
                  onChange={(e) => setCommissionFee(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Active cities (comma separated)</label>
                <input
                  type="text"
                  value={citiesInput}
                  onChange={(e) => setCitiesInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={maintenance} onChange={(e) => setMaintenance(e.target.checked)} />
                Maintenance mode notice
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 text-white"
              >
                Save settings
              </button>
            </form>
          )}

          {tab === 'roles' && (
            <div className="space-y-6">
              <form onSubmit={handleAssignRole} className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-xl font-semibold">Assign staff RBAC permission</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input type="text" required value={staffUid} onChange={(e) => setStaffUid(e.target.value)} placeholder="Firebase User UID" className="px-3 py-2 text-sm font-mono rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950" />
                  <input type="email" required value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Staff email" className="px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950" />
                  <input type="text" required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Display name" className="px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950" />
                  <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as AdminRole)} className="px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950">
                    {Object.entries(ADMIN_ROLE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-800 text-white">
                  Save role
                </button>
              </form>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl divide-y divide-stone-100 dark:divide-zinc-800">
                {admins.map((a) => (
                  <div key={a.uid} className="px-5 py-3 flex items-center justify-between text-sm">
                    <span>{a.displayName} ({a.email})</span>
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                      {ADMIN_ROLE_LABELS[a.role]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'logs' && (
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl divide-y divide-stone-100 dark:divide-zinc-800">
              {logs.length === 0 ? (
                <p className="p-8 text-sm text-stone-500 text-center">No administrative audit entries yet.</p>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-stone-900 dark:text-zinc-100">{log.summary}</p>
                      <p className="text-stone-500">
                        {log.actorEmail} ({log.actorRole}) · {log.action} · {log.targetType}:{log.targetId}
                      </p>
                    </div>
                    <span className="font-mono text-stone-500 shrink-0">{formatDateTime(log.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
