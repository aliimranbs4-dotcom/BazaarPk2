import React, { useEffect, useState } from 'react';
import { Download, Gavel, Handshake, Heart, Package, ShieldAlert, UserCheck } from 'lucide-react';
import {
  LAHORE_AREAS,
  Listing,
  OfferItem,
  Order,
  PAKISTANI_CITIES,
  UserBidRecord,
  WishlistItem,
} from '../types/marketplace';
import {
  fetchOffers,
  fetchUserBids,
  fetchUserOrders,
  fetchWishlist,
  openOrderDispute,
  respondToOffer,
  updateOrderStatus,
  updateTwoFactorPreference,
  updateUserProfile,
} from '../lib/marketplaceService';
import { useAuth } from '../context/AuthContext';
import { downloadTextReceipt, formatDateTime, formatPkr, statusLabel } from '../lib/format';
import { MediaFrame } from './MediaFrame';

interface BuyerDashboardViewProps {
  listings: Listing[];
  onOpenListing: (listing: Listing) => void;
  onRemoveWishlist: (listingId: string) => void;
}

type BuyerTab = 'orders' | 'bids' | 'offers' | 'wishlist' | 'account';

export function BuyerDashboardView({
  listings,
  onOpenListing,
  onRemoveWishlist,
}: BuyerDashboardViewProps) {
  const { user, profile, privateProfile, authReady, refreshProfile, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<BuyerTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [myBids, setMyBids] = useState<UserBidRecord[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [disputeOrder, setDisputeOrder] = useState<Order | null>(null);
  const [disputeReason, setDisputeReason] = useState('Item not as described');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [feedback, setFeedback] = useState('');

  // Account & Security form
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('Lahore');
  const [area, setArea] = useState('');
  const [bio, setBio] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [o, w, b, of] = await Promise.all([
        fetchUserOrders(user.uid, 'buyer'),
        fetchWishlist(user.uid),
        fetchUserBids(user.uid),
        fetchOffers(user.uid, 'buyer'),
      ]);
      setOrders(o);
      setWishlist(w);
      setMyBids(b);
      setOffers(of);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && user) {
      void loadData();
    }
  }, [authReady, user]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setCity(profile.city || 'Lahore');
      setArea(profile.area || '');
      setBio(profile.bio || '');
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
        <Package className="w-10 h-10 mx-auto text-stone-400" />
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
          Buyer Dashboard
        </h1>
        <p className="text-sm text-stone-600 dark:text-zinc-400">
          Sign in to track orders, monitor your bids and offers, manage your wishlist, or update security settings.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const handleConfirmDelivery = async (order: Order) => {
    await updateOrderStatus(order.id, { escrowStatus: 'released' });
    setFeedback(`Order ${order.id} marked delivered and completed.`);
    void loadData();
  };

  const handleDisputeSubmit = async () => {
    if (!disputeOrder) return;
    await openOrderDispute({
      order: disputeOrder,
      buyerId: user.uid,
      reason: disputeReason,
      details: disputeDetails.trim(),
    });
    setDisputeOrder(null);
    setDisputeDetails('');
    setFeedback('Dispute opened. Automatic release has been paused for moderation review.');
    void loadData();
  };

  const handleOfferAction = async (offer: OfferItem, status: 'accepted' | 'rejected' | 'withdrawn') => {
    await respondToOffer({ offer, actorRole: 'buyer', status });
    setFeedback(`Offer on "${offer.listingTitle}" marked ${status}.`);
    void loadData();
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setFeedback('Display name cannot be empty.');
      return;
    }
    setSavingAccount(true);
    try {
      await updateUserProfile(user.uid, {
        displayName: displayName.trim().slice(0, 80),
        city,
        area: city === 'Lahore' ? area : '',
        bio: bio.trim().slice(0, 400),
      });
      await refreshProfile();
      setFeedback('Profile settings saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleToggle2FA = async () => {
    const next = !privateProfile?.twoFactorEnabled;
    try {
      await updateTwoFactorPreference(user.uid, next);
      await refreshProfile();
      setFeedback(
        next
          ? 'Two-factor preference enabled for your BazarPk account.'
          : 'Two-factor preference disabled.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not update security setting.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
            Buyer Dashboard
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
            Track orders, bids, offers, wishlist items, and account security on BazarPk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg">
          {([
            ['orders', `Orders (${orders.length})`],
            ['bids', `My Bids (${myBids.length})`],
            ['offers', `Offers (${offers.length})`],
            ['wishlist', `Wishlist (${wishlist.length})`],
            ['account', 'Account & Security'],
          ] as [BuyerTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-900 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {tab === 'orders' && (
        loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-stone-100 dark:bg-zinc-900 animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
            <Package className="w-8 h-8 mx-auto text-stone-400 mb-3" />
            <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">No orders placed yet</p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
              Browse the marketplace or Lahore local listings to place your first order.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                      Order {order.id} · {formatDateTime(order.createdAt)} · {statusLabel(order.escrowStatus)}
                    </p>
                    <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                      {order.listingTitle}
                    </h2>
                    <p className="text-xs text-stone-600 dark:text-zinc-400">
                      Seller: {order.sellerName} · Method: {statusLabel(order.paymentMethod)} · Courier: {order.courier || 'TBD'}
                    </p>
                    {order.trackingNumber && (
                      <p className="text-xs font-mono text-emerald-800 dark:text-emerald-400">
                        Tracking: {order.trackingNumber}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p className="font-mono text-lg font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">
                      {formatPkr(order.totalPkr)}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      Qty {order.quantity} · {order.city}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextReceipt(`BazarPk-${order.id}.txt`, `Order Receipt — ${order.id}`, [
                        ['Listing', order.listingTitle],
                        ['Seller', order.sellerName],
                        ['Buyer', order.buyerName],
                        ['Quantity', String(order.quantity)],
                        ['Subtotal', formatPkr(order.itemPricePkr)],
                        ['Shipping', formatPkr(order.shippingFeePkr)],
                        ['Service Fee', formatPkr(order.serviceFeePkr)],
                        ['Total', formatPkr(order.totalPkr)],
                        ['Payment Method', statusLabel(order.paymentMethod)],
                        ['Status', statusLabel(order.escrowStatus)],
                        ['Tracking Number', order.trackingNumber || 'Not yet dispatched'],
                      ])
                    }
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Receipt
                  </button>

                  {!['released', 'refunded', 'cancelled', 'disputed'].includes(order.escrowStatus) && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelivery(order)}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
                      >
                        Confirm delivery
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisputeOrder(order)}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1.5"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> Open dispute
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'bids' && (
        myBids.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
            <Gavel className="w-8 h-8 mx-auto text-stone-400 mb-3" />
            <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">No auction bids placed yet</p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
              Visit Live Auctions to place a server-validated bid.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-stone-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-stone-200 dark:border-zinc-800 text-xs text-stone-500 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Auction</th>
                  <th className="px-4 py-3 font-medium text-right">Your Bid</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Placed</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {myBids.map((bid) => {
                  const target = listings.find((l) => l.id === bid.listingId);
                  const isLeading = target && target.highestBidderId === user.uid && (target.currentBidPkr || 0) === bid.amountPkr;
                  const bidStatus = !target
                    ? 'Recorded'
                    : target.auctionStatus === 'sold'
                    ? target.highestBidderId === user.uid
                      ? 'Won'
                      : 'Ended'
                    : target.auctionStatus === 'ended'
                    ? 'Ended'
                    : isLeading
                    ? 'Highest bidder'
                    : 'Outbid';
                  return (
                    <tr key={bid.id}>
                      <td className="px-4 py-3 font-medium text-stone-900 dark:text-zinc-100">
                        {bid.listingTitle}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatPkr(bid.amountPkr)}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600 dark:text-zinc-400">{bidStatus}</td>
                      <td className="px-4 py-3 text-xs text-stone-500 dark:text-zinc-400 font-mono">
                        {formatDateTime(bid.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {target && (
                          <button
                            type="button"
                            onClick={() => onOpenListing(target)}
                            className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
                          >
                            View auction
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'offers' && (
        offers.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
            <Handshake className="w-8 h-8 mx-auto text-stone-400 mb-3" />
            <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">No offers sent yet</p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
              Use &ldquo;Make an offer&rdquo; on negotiable product listings.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {offers.map((offer) => {
              const target = listings.find((l) => l.id === offer.listingId);
              return (
                <div
                  key={offer.id}
                  className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                      {offer.id} · {statusLabel(offer.status)} · {formatDateTime(offer.updatedAt || offer.createdAt)}
                    </p>
                    <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                      {offer.listingTitle}
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-zinc-400 font-mono tabular-nums">
                      Listed: {formatPkr(offer.listedPricePkr)} · Your offer: {formatPkr(offer.offerAmountPkr)}
                      {offer.counterAmountPkr ? ` · Seller counter: ${formatPkr(offer.counterAmountPkr)}` : ''}
                    </p>
                    {offer.message && (
                      <p className="text-xs text-stone-500 dark:text-zinc-400 italic">&ldquo;{offer.message}&rdquo;</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {offer.status === 'countered' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleOfferAction(offer, 'accepted')}
                          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
                        >
                          Accept counter
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOfferAction(offer, 'rejected')}
                          className="px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {offer.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void handleOfferAction(offer, 'withdrawn')}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700"
                      >
                        Withdraw
                      </button>
                    )}
                    {target && (
                      <button
                        type="button"
                        onClick={() => onOpenListing(target)}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700"
                      >
                        Open listing
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'wishlist' && (
        wishlist.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
            <Heart className="w-8 h-8 mx-auto text-stone-400 mb-3" />
            <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">Your wishlist is empty</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishlist.map((w) => (
              <div
                key={w.listingId}
                className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden flex flex-col"
              >
                <MediaFrame src={w.imageUrl} alt={w.title} category={w.category} aspectClass="aspect-[4/3]" />
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {w.category} · {w.city}
                  </p>
                  <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100 line-clamp-2">{w.title}</p>
                  <p className="font-mono text-sm font-semibold text-stone-900 dark:text-zinc-100 tabular-nums mt-auto pt-2">
                    {formatPkr(w.pricePkr)}
                  </p>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const found = listings.find((l) => l.id === w.listingId);
                        if (found) onOpenListing(found);
                      }}
                      className="flex-1 py-2 text-xs font-semibold rounded-lg bg-emerald-800 text-white hover:bg-emerald-900"
                    >
                      Open listing
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveWishlist(w.listingId);
                        setWishlist((prev) => prev.filter((i) => i.listingId !== w.listingId));
                      }}
                      className="px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveAccount}
            className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Public profile details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Display name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  {PAKISTANI_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              {city === 'Lahore' && (
                <div>
                  <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Lahore Area</label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  >
                    <option value="">Select area</option>
                    {LAHORE_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Short bio</label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Optional buyer or collector introduction..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingAccount}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white disabled:opacity-50"
            >
              {savingAccount ? 'Saving...' : 'Save profile'}
            </button>
          </form>

          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-800 dark:text-emerald-400" />
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
                Security status
              </h2>
            </div>
            <dl className="divide-y divide-stone-100 dark:divide-zinc-800 text-xs">
              <div className="py-3 flex justify-between gap-2">
                <dt className="text-stone-500 dark:text-zinc-400">Account email</dt>
                <dd className="font-mono text-stone-900 dark:text-zinc-100 truncate">{user.email}</dd>
              </div>
              <div className="py-3 flex justify-between gap-2">
                <dt className="text-stone-500 dark:text-zinc-400">Email verification</dt>
                <dd className="font-medium text-emerald-800 dark:text-emerald-400">
                  {user.emailVerified ? 'Verified' : 'Unverified'}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-2">
                <dt className="text-stone-500 dark:text-zinc-400">KYC status</dt>
                <dd className="font-medium text-stone-900 dark:text-zinc-100">
                  {statusLabel(profile?.kycStatus || 'unverified')}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-2">
                <dt className="text-stone-500 dark:text-zinc-400">Account standing</dt>
                <dd className="font-medium text-stone-900 dark:text-zinc-100">
                  {profile?.accountStatus === 'suspended' ? 'Suspended' : 'Active'}
                </dd>
              </div>
            </dl>
            <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-stone-900 dark:text-zinc-100">Two-factor protection flag</p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Stored privately. SMS/TOTP challenge connects when provider keys are configured.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleToggle2FA()}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border shrink-0 ${
                  privateProfile?.twoFactorEnabled
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                }`}
              >
                {privateProfile?.twoFactorEnabled ? 'Enabled' : 'Enable'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispute modal */}
      {disputeOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Open dispute for {disputeOrder.id}
            </h3>
            <p className="text-xs text-stone-600 dark:text-zinc-400">
              This pauses automatic order completion and notifies BazarPk Support Managers.
            </p>
            <select
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
            >
              <option>Item not as described</option>
              <option>Damaged in courier transit</option>
              <option>Package never delivered</option>
              <option>Suspected counterfeit item</option>
            </select>
            <textarea
              rows={3}
              value={disputeDetails}
              onChange={(e) => setDisputeDetails(e.target.value)}
              placeholder="Describe the issue clearly..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeOrder(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDisputeSubmit()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-700 text-white hover:bg-red-800"
              >
                Submit dispute
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
