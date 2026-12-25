import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Heart,
  MessageSquare,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import {
  Bid,
  Listing,
  PAKISTANI_CITIES,
  PaymentMethod,
  PlatformSettings,
  ReviewItem,
} from '../types/marketplace';
import { formatCountdown, formatDateTime, formatPkr } from '../lib/format';
import {
  createOffer,
  createOrder,
  fetchListingBids,
  fetchListingReviews,
  placeAuctionBid,
  seedLaunchCatalog,
  settleAuction,
  submitReport,
  submitReview,
} from '../lib/marketplaceService';
import { useAuth } from '../context/AuthContext';
import { MediaFrame } from './MediaFrame';
import { realtime } from '../lib/realtime';

interface ShippingQuote {
  courier: string;
  code: string;
  etaDays: string;
  feePkr: number;
  apiStatus: string;
}

interface ProductDetailViewProps {
  listing: Listing;
  nowMs: number;
  settings: PlatformSettings;
  wishlisted: boolean;
  isPreviewListing?: boolean;
  onBack: () => void;
  onToggleWishlist: (listing: Listing) => void;
  onMessageSeller: (listing: Listing) => void;
  onOrderCreated: () => void;
  onListingUpdated: (updated: Listing) => void;
}

export function ProductDetailView({
  listing,
  nowMs,
  settings,
  wishlisted,
  isPreviewListing = false,
  onBack,
  onToggleWishlist,
  onMessageSeller,
  onOrderCreated,
  onListingUpdated,
}: ProductDetailViewProps) {
  const { user, profile, isAdmin, signInWithGoogle } = useAuth();
  const [selectedImage, setSelectedImage] = useState(0);
  const [bids, setBids] = useState<Bid[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [bidAmount, setBidAmount] = useState('');
  const [bidStatus, setBidStatus] = useState('');
  const [bidError, setBidError] = useState('');
  const [submittingBid, setSubmittingBid] = useState(false);
  const [settlingAuction, setSettlingAuction] = useState(false);

  // Make an Offer state
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerMessage, setOfferMessage] = useState('');
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [offerStatus, setOfferStatus] = useState('');

  // Checkout / Courier quotes state
  const [destCity, setDestCity] = useState('Lahore');
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [selectedCourierIdx, setSelectedCourierIdx] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('lahore_cod');
  const [quantity, setQuantity] = useState(1);
  const [address, setAddress] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutUnitPrice, setCheckoutUnitPrice] = useState<number | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutMsg, setCheckoutMsg] = useState('');

  // Review form
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  // Report modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Suspected scam or fake item');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState('');

  const isWinner =
    listing.isAuction &&
    listing.auctionStatus === 'sold' &&
    Boolean(user?.uid) &&
    listing.highestBidderId === user?.uid;
  const canSettle =
    listing.isAuction &&
    listing.auctionStatus === 'live' &&
    Boolean(user?.uid) &&
    (user?.uid === listing.sellerId || isAdmin);
  const countdown = listing.isAuction ? formatCountdown(listing.auctionEndsAt, nowMs) : null;
  const minNextBid = listing.isAuction
    ? (listing.currentBidPkr || 0) > 0
      ? (listing.currentBidPkr || 0) + 100
      : listing.startingBidPkr || listing.pricePkr
    : 0;

  useEffect(() => {
    let active = true;
    void fetchListingReviews(listing.id).then((r) => {
      if (active) setReviews(r);
    });
    if (listing.isAuction) {
      void fetchListingBids(listing.id).then((b) => {
        if (active) setBids(b);
      });
    }
    return () => {
      active = false;
    };
  }, [listing.id, listing.isAuction]);

  useEffect(() => {
    if (!listing.isAuction) return;
    const unsub = realtime.on('auction:bid', (payload) => {
      if (payload.listingId === listing.id) {
        const nextAmount = Number(payload.amountPkr || 0);
        const nextName = String(payload.bidderName || 'Bidder');
        const nextCount = Number(payload.bidCount || listing.bidCount + 1);
        onListingUpdated({
          ...listing,
          currentBidPkr: nextAmount,
          highestBidderName: nextName,
          bidCount: nextCount,
        });
        setBids((prev) => {
          const syntheticId = `ws-${nextAmount}`;
          if (prev.some((b) => b.amountPkr === nextAmount)) return prev;
          return [
            {
              id: syntheticId,
              listingId: listing.id,
              bidderId: '',
              bidderName: nextName,
              amountPkr: nextAmount,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ];
        });
      }
    });
    return unsub;
  }, [listing, onListingUpdated]);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/shipping/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originCity: listing.city,
        destCity,
        weightKg: 1.5,
        declaredValuePkr: listing.pricePkr,
      }),
    })
      .then((r) => r.json())
      .then((data: { quotes?: ShippingQuote[] }) => {
        if (!cancelled && data.quotes) {
          setQuotes(data.quotes);
          setSelectedCourierIdx(0);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [listing.city, listing.pricePkr, destCity]);

  const activeQuote = quotes[selectedCourierIdx] || {
    courier: 'Lahore Verified Local Meetup / Rider',
    code: 'lahore_local',
    etaDays: 'Same day',
    feePkr: 0,
    apiStatus: 'active_in_lahore',
  };

  const effectiveUnitPrice =
    checkoutUnitPrice ??
    (listing.isAuction
      ? isWinner && listing.currentBidPkr
        ? listing.currentBidPkr
        : listing.buyNowPricePkr || listing.pricePkr
      : listing.pricePkr);
  const subtotal = effectiveUnitPrice * quantity;
  const serviceFeePkr =
    paymentMethod === 'lahore_cod'
      ? 0
      : Math.round((subtotal * settings.topupFeePercent) / 100);
  const grandTotal = subtotal + activeQuote.feePkr + serviceFeePkr;

  const handlePlaceBid = async (e: React.FormEvent) => {
    e.preventDefault();
    setBidError('');
    setBidStatus('');
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const amt = Number(bidAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setBidError('Enter a valid bid amount in PKR.');
      return;
    }
    setSubmittingBid(true);
    try {
      if (isPreviewListing) {
        if (!isAdmin) {
          setBidError('This listing is from the preview catalog. Bidding opens once the catalog is published.');
          return;
        }
        await seedLaunchCatalog(user.uid);
        onOrderCreated();
      }
      const created = await placeAuctionBid({
        listing,
        bidderId: user.uid,
        bidderName: profile?.displayName || user.displayName || 'Bidder',
        amountPkr: amt,
      });
      setBids((prev) => [created, ...prev]);
      onListingUpdated({
        ...listing,
        currentBidPkr: amt,
        highestBidderId: user.uid,
        highestBidderName: created.bidderName,
        bidCount: listing.bidCount + 1,
      });
      setBidAmount('');
      setBidStatus('Bid accepted and broadcast live.');
    } catch (err) {
      setBidError(err instanceof Error ? err.message : 'Bid could not be placed.');
    } finally {
      setSubmittingBid(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutMsg('');
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (user.uid === listing.sellerId) {
      setCheckoutMsg('You cannot purchase your own listing.');
      return;
    }
    if (address.trim().length < 5) {
      setCheckoutMsg('Please enter a full delivery or meetup address.');
      return;
    }
    setCheckoutLoading(true);
    try {
      if (isPreviewListing) {
        if (!isAdmin) {
          setCheckoutMsg(
            'This item is from the preview catalog. Orders open once an administrator publishes the live catalog.'
          );
          return;
        }
        await seedLaunchCatalog(user.uid);
      }
      await createOrder({
        buyerId: user.uid,
        buyerName: profile?.displayName || user.displayName || 'Buyer',
        listing,
        quantity,
        shippingFeePkr: activeQuote.feePkr,
        serviceFeePkr,
        paymentMethod,
        courier: activeQuote.courier,
        shippingAddress: address.trim(),
        city: destCity,
        overrideUnitPricePkr: effectiveUnitPrice,
        notes:
          paymentMethod === 'lahore_cod'
            ? 'Lahore in-person verification recommended before payment.'
            : 'Online payment pending licensed provider activation.',
      });
      setCheckoutMsg('Order created! Track progress and courier updates in your Buyer Dashboard.');
      setCheckoutOpen(false);
      onOrderCreated();
    } catch (err) {
      setCheckoutMsg(err instanceof Error ? err.message : 'Could not create order.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfferStatus('');
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (user.uid === listing.sellerId) {
      setOfferStatus('You cannot submit an offer on your own listing.');
      return;
    }
    const amt = Number(offerAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setOfferStatus('Enter a valid offer amount in PKR.');
      return;
    }
    setOfferSubmitting(true);
    try {
      await createOffer({
        listing,
        buyerId: user.uid,
        buyerName: profile?.displayName || user.displayName || 'Buyer',
        offerAmountPkr: amt,
        message: offerMessage.trim(),
      });
      setOfferAmount('');
      setOfferMessage('');
      setOfferStatus('Offer sent! View seller responses inside your Buyer Dashboard.');
    } catch (err) {
      setOfferStatus(err instanceof Error ? err.message : 'Could not send offer.');
    } finally {
      setOfferSubmitting(false);
    }
  };

  const handleSettleAuction = async () => {
    setBidError('');
    setBidStatus('');
    setSettlingAuction(true);
    try {
      const nextStatus = await settleAuction(listing);
      onListingUpdated({
        ...listing,
        auctionStatus: nextStatus,
        status: nextStatus === 'sold' ? 'sold' : 'paused',
      });
      setBidStatus(
        nextStatus === 'sold'
          ? 'Auction settled and winner notified.'
          : 'Auction ended without meeting the reserve price.'
      );
    } catch (err) {
      setBidError(err instanceof Error ? err.message : 'Could not settle auction.');
    } finally {
      setSettlingAuction(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg('');
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (reviewComment.trim().length < 3) return;
    try {
      const created = await submitReview({
        listingId: listing.id,
        sellerId: listing.sellerId,
        buyerId: user.uid,
        buyerName: profile?.displayName || user.displayName || 'Buyer',
        rating,
        comment: reviewComment.trim(),
      });
      setReviews((prev) => [created, ...prev]);
      setReviewComment('');
      setReviewMsg('Review submitted. Thank you!');
    } catch (err) {
      setReviewMsg(err instanceof Error ? err.message : 'Unable to submit review.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    try {
      await submitReport({
        reporterId: user.uid,
        targetType: 'listing',
        targetId: listing.id,
        targetLabel: listing.title,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      setReportMsg('Report logged for the BazarPk moderation team.');
      setReportDetails('');
    } catch (err) {
      setReportMsg(err instanceof Error ? err.message : 'Failed to send report.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to catalog
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Sticky Media Gallery + Details */}
        <div className="lg:col-span-7 space-y-8">
          <div className="rounded-2xl overflow-hidden border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900">
            <MediaFrame
              src={listing.imageUrls[selectedImage]}
              alt={listing.title}
              category={listing.category}
              aspectClass="aspect-[4/3]"
            />
          </div>

          {listing.imageUrls.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {listing.imageUrls.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                    selectedImage === idx
                      ? 'border-emerald-800 dark:border-emerald-400'
                      : 'border-stone-200 dark:border-zinc-800'
                  }`}
                >
                  <img src={url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Description */}
          <div className="space-y-3 border-t border-stone-200 dark:border-zinc-800 pt-6">
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Overview
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-zinc-300 whitespace-pre-line">
              {listing.description}
            </p>
          </div>

          {/* Specifications */}
          {listing.specs && Object.keys(listing.specs).length > 0 && (
            <div className="space-y-3 border-t border-stone-200 dark:border-zinc-800 pt-6">
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
                Specifications
              </h2>
              <dl className="divide-y divide-stone-200 dark:divide-zinc-800 border-y border-stone-200 dark:border-zinc-800">
                {Object.entries(listing.specs).map(([k, v]) => (
                  <div key={k} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <dt className="text-stone-500 dark:text-zinc-400">{k}</dt>
                    <dd className="font-medium text-stone-900 dark:text-zinc-100 text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Auction Bid History */}
          {listing.isAuction && (
            <div className="space-y-4 border-t border-stone-200 dark:border-zinc-800 pt-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
                  Bid history
                </h2>
                <span className="font-mono text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                  {listing.bidCount} total bids
                </span>
              </div>
              {bids.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-zinc-400">
                  No bid history recorded yet. Place the next bid to lead this auction.
                </p>
              ) : (
                <div className="divide-y divide-stone-200 dark:divide-zinc-800 border-y border-stone-200 dark:border-zinc-800">
                  {bids.map((b) => (
                    <div key={b.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <span className="font-medium text-stone-900 dark:text-zinc-100">{b.bidderName}</span>
                        <span className="text-xs text-stone-500 dark:text-zinc-400 ml-2">
                          {formatDateTime(b.createdAt)}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-emerald-800 dark:text-emerald-400 tabular-nums">
                        {formatPkr(b.amountPkr)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reviews */}
          <div className="space-y-5 border-t border-stone-200 dark:border-zinc-800 pt-6">
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Buyer reviews ({reviews.length})
            </h2>

            <form onSubmit={handleReviewSubmit} className="space-y-3 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-stone-600 dark:text-zinc-400">Rating:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} stars`}
                    className="p-0.5"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= rating
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-stone-300 dark:text-zinc-700'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your experience with this product or seller..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100"
              />
              <div className="flex items-center justify-between gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
                >
                  Submit review
                </button>
                {reviewMsg && <span className="text-xs text-emerald-800 dark:text-emerald-400">{reviewMsg}</span>}
              </div>
            </form>

            {reviews.length > 0 && (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="pb-4 border-b border-stone-200 dark:border-zinc-800">
                    <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
                      <span className="font-semibold text-stone-900 dark:text-zinc-100">{rev.buyerName}</span>
                      <span className="font-mono tabular-nums">{rev.rating}/5 · {formatDateTime(rev.createdAt)}</span>
                    </div>
                    <p className="text-sm text-stone-700 dark:text-zinc-300 mt-1.5">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Contiguous Purchase / Auction Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-6">
          <div>
            <div className="text-xs text-stone-500 dark:text-zinc-400 mb-2">
              {listing.category} · {listing.city}{listing.area ? `, ${listing.area}` : ''} · {listing.condition}
              {listing.status !== 'active' ? ` · ${listing.status.replace('_', ' ')}` : ''}
            </div>
            <h1 className="font-display text-2xl sm:text-[26px] leading-snug font-semibold text-stone-900 dark:text-zinc-100">
              {listing.title}
            </h1>
            {(listing.status === 'draft' || listing.status === 'pending_review' || listing.status === 'rejected') && (
              <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
                Status: {listing.status === 'pending_review' ? 'Pending admin approval before appearing in the public catalog.' : listing.status === 'rejected' ? 'Rejected during moderation review.' : 'Saved as draft (not yet visible to buyers).'}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-stone-100 dark:border-zinc-800">
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              {listing.isAuction ? 'Current highest bid' : 'Price'}
            </p>
            <p className="font-mono text-3xl font-semibold text-stone-900 dark:text-zinc-100 tabular-nums mt-0.5">
              {formatPkr(
                listing.isAuction
                  ? listing.currentBidPkr || listing.startingBidPkr || listing.pricePkr
                  : listing.pricePkr
              )}
            </p>
            {listing.isAuction && countdown && (
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-stone-500 dark:text-zinc-400">
                  Leading bidder: {listing.highestBidderName || 'None yet'}
                </span>
                <span className="font-mono font-medium text-emerald-800 dark:text-emerald-400 tabular-nums">
                  {countdown.ended ? 'Auction ended' : `Ends in ${countdown.label}`}
                </span>
              </div>
            )}
          </div>

          {/* Auction Bid Form */}
          {listing.isAuction && (
            <form onSubmit={handlePlaceBid} className="space-y-3 pt-4 border-t border-stone-100 dark:border-zinc-800">
              <div className="flex justify-between text-xs text-stone-500 dark:text-zinc-400">
                <span>Minimum next bid</span>
                <span className="font-mono tabular-nums">{formatPkr(minNextBid)}</span>
              </div>
              {listing.reservePricePkr && (
                <div className="flex justify-between text-xs text-stone-500 dark:text-zinc-400">
                  <span>Reserve status</span>
                  <span>
                    {(listing.currentBidPkr || 0) >= listing.reservePricePkr ? 'Reserve met' : 'Reserve not yet met'}
                  </span>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="number"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  placeholder={`${minNextBid}`}
                  className="flex-1 px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  disabled={submittingBid || Boolean(countdown?.ended) || listing.auctionStatus !== 'live'}
                  className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                >
                  {submittingBid ? 'Checking...' : 'Place bid'}
                </button>
              </div>
              {canSettle && (
                <button
                  type="button"
                  onClick={handleSettleAuction}
                  disabled={settlingAuction}
                  className="w-full py-2 text-xs font-semibold rounded-lg border border-amber-700/40 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-50"
                >
                  {settlingAuction ? 'Settling auction...' : 'End & settle auction now'}
                </button>
              )}
              {bidError && <p className="text-xs text-red-700 dark:text-red-400">{bidError}</p>}
              {bidStatus && <p className="text-xs text-emerald-800 dark:text-emerald-400">{bidStatus}</p>}
            </form>
          )}

          {/* Direct Purchase & Courier Quote */}
          <div className="space-y-4 pt-4 border-t border-stone-100 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2 text-xs text-stone-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-stone-500" /> Delivery to
              </span>
              <select
                value={destCity}
                onChange={(e) => setDestCity(e.target.value)}
                className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 text-xs"
              >
                {PAKISTANI_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {quotes.length > 0 && (
              <div className="text-xs text-stone-600 dark:text-zinc-400 flex items-center justify-between">
                <span>{activeQuote.courier} ({activeQuote.etaDays})</span>
                <span className="font-mono font-medium text-stone-900 dark:text-zinc-100 tabular-nums">
                  {activeQuote.feePkr === 0 ? 'Free meetup' : formatPkr(activeQuote.feePkr)}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const nextPrice = listing.isAuction
                    ? isWinner && listing.currentBidPkr
                      ? listing.currentBidPkr
                      : listing.buyNowPricePkr || listing.pricePkr
                    : listing.pricePkr;
                  setCheckoutUnitPrice(nextPrice);
                  setCheckoutOpen((v) => !v);
                  setOfferOpen(false);
                }}
                className="w-full py-3 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white transition-colors"
              >
                {listing.isAuction
                  ? isWinner
                    ? `Complete winning order — ${formatPkr(listing.currentBidPkr || listing.pricePkr)}`
                    : listing.buyNowPricePkr
                    ? `Buy now — ${formatPkr(listing.buyNowPricePkr)}`
                    : 'Request handover / checkout'
                  : listing.listingType === 'service'
                  ? 'Book service order'
                  : 'Buy now / order with protection'}
              </button>

              {listing.negotiable && !listing.isAuction && user?.uid !== listing.sellerId && (
                <button
                  type="button"
                  onClick={() => {
                    setOfferOpen((v) => !v);
                    setCheckoutOpen(false);
                  }}
                  className="w-full py-2.5 text-xs font-semibold rounded-lg border border-emerald-800/40 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors"
                >
                  Make an offer
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onMessageSeller(listing)}
                  className="py-2.5 px-3 text-xs font-semibold rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Message seller
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(listing)}
                  className="py-2.5 px-3 text-xs font-semibold rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5"
                >
                  <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-emerald-700 text-emerald-700' : ''}`} />
                  {wishlisted ? 'Saved' : 'Save item'}
                </button>
              </div>
            </div>

            {offerOpen && (
              <form onSubmit={handleOfferSubmit} className="mt-3 pt-4 border-t border-stone-200 dark:border-zinc-800 space-y-2.5 text-xs">
                <p className="text-stone-600 dark:text-zinc-400">
                  Listed price: <span className="font-mono font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">{formatPkr(listing.pricePkr)}</span>
                </p>
                <input
                  type="number"
                  required
                  min={1}
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                  placeholder="Your offer in PKR"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono tabular-nums"
                />
                <input
                  type="text"
                  value={offerMessage}
                  onChange={(e) => setOfferMessage(e.target.value)}
                  placeholder="Optional note (e.g., ready to inspect in Gulberg today)"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <button
                  type="submit"
                  disabled={offerSubmitting}
                  className="w-full py-2 text-xs font-semibold rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
                >
                  {offerSubmitting ? 'Sending offer...' : 'Send offer to seller'}
                </button>
                {offerStatus && <p className="text-emerald-800 dark:text-emerald-400">{offerStatus}</p>}
              </form>
            )}

            {checkoutOpen && (
              <form onSubmit={handleCheckout} className="mt-4 pt-4 border-t border-stone-200 dark:border-zinc-800 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-stone-500 dark:text-zinc-400 mb-1">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, listing.stock)}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-500 dark:text-zinc-400 mb-1">Courier</label>
                    <select
                      value={selectedCourierIdx}
                      onChange={(e) => setSelectedCourierIdx(Number(e.target.value))}
                      className="w-full px-2 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                    >
                      {quotes.map((q, idx) => (
                        <option key={q.code} value={idx}>
                          {q.courier} ({formatPkr(q.feePkr)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-stone-500 dark:text-zinc-400 mb-1">Payment method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  >
                    <option value="lahore_cod">Lahore Local Cash / Meetup Verification (Free)</option>
                    <option value="jazzcash">JazzCash (Provider Credentials Pending)</option>
                    <option value="easypaisa">Easypaisa (Provider Credentials Pending)</option>
                    <option value="bank_transfer">Bank Transfer (Licensed Escrow Required)</option>
                    <option value="card">Approved Card Payment (Provider Pending)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-stone-500 dark:text-zinc-400 mb-1">Delivery / Meetup Address</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, block, or safe Lahore meetup hub"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>

                <div className="space-y-1 pt-2 border-t border-stone-100 dark:border-zinc-800 font-mono tabular-nums">
                  <div className="flex justify-between text-stone-500 dark:text-zinc-400">
                    <span>Subtotal</span>
                    <span>{formatPkr(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-stone-500 dark:text-zinc-400">
                    <span>Shipping</span>
                    <span>{formatPkr(activeQuote.feePkr)}</span>
                  </div>
                  <div className="flex justify-between text-stone-500 dark:text-zinc-400">
                    <span>Platform fee ({paymentMethod === 'lahore_cod' ? '0%' : `${settings.topupFeePercent}%`})</span>
                    <span>{formatPkr(serviceFeePkr)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-stone-900 dark:text-zinc-100 pt-1">
                    <span>Total</span>
                    <span>{formatPkr(grandTotal)}</span>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-stone-500 dark:text-zinc-400">
                  Note: Online payment escrow custody requires an authorized payment partner account. No card/bank funds are held directly by BazarPk in preview mode.
                </p>

                <button
                  type="submit"
                  disabled={checkoutLoading}
                  className="w-full py-2.5 text-xs font-semibold rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
                >
                  {checkoutLoading ? 'Creating order...' : 'Confirm order'}
                </button>
              </form>
            )}

            {checkoutMsg && <p className="text-xs text-emerald-800 dark:text-emerald-400">{checkoutMsg}</p>}
          </div>

          {/* Seller Info & Safety */}
          <div className="pt-4 border-t border-stone-100 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100">{listing.sellerName}</p>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  {listing.city}{listing.sellerVerified ? ' · Identity verified seller' : ' · Standard seller'}
                </p>
              </div>
              {listing.sellerVerified && <ShieldCheck className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0" />}
            </div>

            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-zinc-400 hover:text-red-700 dark:hover:text-red-400"
            >
              <Flag className="w-3.5 h-3.5" /> Report this listing
            </button>

            {reportOpen && (
              <form onSubmit={handleReportSubmit} className="space-y-2 pt-2 text-xs">
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option>Suspected scam or fake item</option>
                  <option>Prohibited product under Pakistani law</option>
                  <option>Misleading price or condition</option>
                  <option>Seller asked to pay outside BazarPk</option>
                </select>
                <input
                  type="text"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Optional details for moderation team"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 font-semibold rounded-lg bg-red-700 text-white hover:bg-red-800"
                >
                  Submit report
                </button>
                {reportMsg && <p className="text-emerald-800 dark:text-emerald-400">{reportMsg}</p>}
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
