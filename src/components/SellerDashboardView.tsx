import React, { useEffect, useMemo, useState } from 'react';
import { Download, Edit3, Plus, ShieldCheck, Store, Trash2, Wallet } from 'lucide-react';
import {
  CategoryItem,
  LAHORE_AREAS,
  Listing,
  ListingCondition,
  ListingStatus,
  ListingType,
  OfferItem,
  Order,
  PAKISTANI_CITIES,
  PRODUCT_CATEGORIES,
  PlatformSettings,
  SERVICE_CATEGORIES,
  WalletTransaction,
} from '../types/marketplace';
import {
  createListing,
  deleteListingById,
  fetchOffers,
  fetchSellerListings,
  fetchUserOrders,
  fetchWalletTransactions,
  respondToOffer,
  settleAuction,
  submitKycRequest,
  submitWalletRequest,
  updateListingFields,
  updateOrderStatus,
} from '../lib/marketplaceService';
import { useAuth } from '../context/AuthContext';
import { downloadTextReceipt, formatDateTime, formatPkr, statusLabel } from '../lib/format';
import { ImageUploader } from './ImageUploader';

interface SellerDashboardViewProps {
  listings: Listing[];
  categories: CategoryItem[];
  settings: PlatformSettings;
  onListingCreated: () => void;
}

type SellerTab = 'overview' | 'listings' | 'create' | 'offers' | 'orders' | 'wallet' | 'kyc';

export function SellerDashboardView({
  listings,
  categories,
  settings,
  onListingCreated,
}: SellerDashboardViewProps) {
  const { user, profile, privateProfile, refreshProfile, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<SellerTab>('overview');
  const [myDbListings, setMyDbListings] = useState<Listing[]>([]);
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const [sellerOffers, setSellerOffers] = useState<OfferItem[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [notice, setNotice] = useState('');

  // Dynamic category lists
  const productCategoryItems = useMemo(() => {
    const active = categories.filter((c) => c.active && c.listingType === 'product');
    if (active.length > 0) return active;
    return PRODUCT_CATEGORIES.map((name, i) => ({
      id: `fallback-p-${i}`,
      name,
      listingType: 'product' as const,
      subcategories: [],
      sortOrder: i,
      active: true,
    }));
  }, [categories]);

  const serviceCategoryItems = useMemo(() => {
    const active = categories.filter((c) => c.active && c.listingType === 'service');
    if (active.length > 0) return active;
    return SERVICE_CATEGORIES.map((name, i) => ({
      id: `fallback-s-${i}`,
      name,
      listingType: 'service' as const,
      subcategories: [],
      sortOrder: i,
      active: true,
    }));
  }, [categories]);

  // Create / Edit Listing Form
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [listingType, setListingType] = useState<ListingType>('product');
  const [isAuction, setIsAuction] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [subcategory, setSubcategory] = useState('');
  const [condition, setCondition] = useState<ListingCondition>('new');
  const [pricePkr, setPricePkr] = useState('');
  const [startingBidPkr, setStartingBidPkr] = useState('');
  const [reservePricePkr, setReservePricePkr] = useState('');
  const [buyNowPricePkr, setBuyNowPricePkr] = useState('');
  const [auctionHours, setAuctionHours] = useState('72');
  const [negotiable, setNegotiable] = useState(true);
  const [city, setCity] = useState('Lahore');
  const [area, setArea] = useState(LAHORE_AREAS[0]);
  const [stock, setStock] = useState('1');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [specKey, setSpecKey] = useState('');
  const [specVal, setSpecVal] = useState('');
  const [specs, setSpecs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Counter-offer input per offerId
  const [counterInputs, setCounterInputs] = useState<Record<string, string>>({});

  // Order Dispatch
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});
  const [receiptInputs, setReceiptInputs] = useState<Record<string, string[]>>({});

  // Wallet Form
  const [walletType, setWalletType] = useState<'topup' | 'withdrawal'>('topup');
  const [walletAmount, setWalletAmount] = useState('');
  const [walletMethod, setWalletMethod] = useState('JazzCash');
  const [walletRef, setWalletRef] = useState('');

  // KYC Form
  const [fullLegalName, setFullLegalName] = useState('');
  const [phone, setPhone] = useState('');
  const [cnic, setCnic] = useState('');
  const [kycAddress, setKycAddress] = useState('');

  const activeCategoryPool = listingType === 'service' ? serviceCategoryItems : productCategoryItems;
  const selectedCategoryObj = activeCategoryPool.find((c) => c.name === category);
  const subcategoryOptions = selectedCategoryObj?.subcategories || [];

  const reloadSellerData = async () => {
    if (!user) return;
    const [ownListings, orders, offers, txs] = await Promise.all([
      fetchSellerListings(user.uid).catch(() => [] as Listing[]),
      fetchUserOrders(user.uid, 'seller').catch(() => [] as Order[]),
      fetchOffers(user.uid, 'seller').catch(() => [] as OfferItem[]),
      fetchWalletTransactions(user.uid).catch(() => [] as WalletTransaction[]),
    ]);
    setMyDbListings(ownListings);
    setSellerOrders(orders);
    setSellerOffers(offers);
    setWalletTxs(txs);
  };

  useEffect(() => {
    if (user) {
      void reloadSellerData();
    }
  }, [user]);

  useEffect(() => {
    if (editingListingId) return;
    const pool = listingType === 'service' ? serviceCategoryItems : productCategoryItems;
    if (!pool.some((c) => c.name === category)) {
      setCategory(pool[0]?.name || PRODUCT_CATEGORIES[0]);
      setSubcategory('');
    }
    if (listingType === 'service') {
      setCondition('service');
      setIsAuction(false);
    } else if (condition === 'service') {
      setCondition('new');
    }
  }, [listingType, editingListingId, productCategoryItems, serviceCategoryItems]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
        <Store className="w-10 h-10 mx-auto text-stone-400" />
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
          Seller Dashboard
        </h1>
        <p className="text-sm text-stone-600 dark:text-zinc-400">
          Sign in to list products, offer services, manage auctions, negotiate offers, complete KYC, and track payouts on BazarPk.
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

  // Merge own Firestore listings with any matching catalog items (avoids missing drafts)
  const myListings = useMemo(() => {
    const map = new Map<string, Listing>();
    for (const l of listings) {
      if (l.sellerId === user.uid) map.set(l.id, l);
    }
    for (const l of myDbListings) map.set(l.id, l);
    return Array.from(map.values());
  }, [listings, myDbListings, user.uid]);

  const completedSalesTotal = sellerOrders
    .filter((o) => o.escrowStatus === 'released' || o.escrowStatus === 'delivered')
    .reduce((acc, o) => acc + o.itemPricePkr, 0);
  const pendingOffersCount = sellerOffers.filter((o) => o.status === 'pending').length;

  const resetForm = () => {
    setEditingListingId(null);
    setListingType('product');
    setIsAuction(false);
    setTitle('');
    setDescription('');
    setCategory(productCategoryItems[0]?.name || PRODUCT_CATEGORIES[0]);
    setSubcategory('');
    setCondition('new');
    setPricePkr('');
    setStartingBidPkr('');
    setReservePricePkr('');
    setBuyNowPricePkr('');
    setAuctionHours('72');
    setNegotiable(true);
    setCity('Lahore');
    setArea(LAHORE_AREAS[0]);
    setStock('1');
    setImageUrls([]);
    setSpecs({});
  };

  const startEditListing = (l: Listing) => {
    setEditingListingId(l.id);
    setListingType(l.listingType);
    setIsAuction(l.isAuction);
    setTitle(l.title);
    setDescription(l.description);
    setCategory(l.category);
    setSubcategory(l.subcategory || '');
    setCondition(l.condition);
    setPricePkr(String(l.pricePkr || ''));
    setStartingBidPkr(String(l.startingBidPkr || ''));
    setReservePricePkr(String(l.reservePricePkr || ''));
    setBuyNowPricePkr(String(l.buyNowPricePkr || ''));
    setNegotiable(l.negotiable);
    setCity(l.city);
    setArea(l.area || LAHORE_AREAS[0]);
    setStock(String(l.stock || 1));
    setImageUrls(l.imageUrls || []);
    setSpecs(l.specs || {});
    setTab('create');
  };

  const handleSaveListing = async (targetStatus: ListingStatus) => {
    setNotice('');
    if (title.trim().length < 3 || description.trim().length < 10) {
      setNotice('Title (min 3 chars) and description (min 10 chars) are required.');
      return;
    }
    setSaving(true);
    try {
      const parsedPrice = Number(pricePkr) || Number(buyNowPricePkr) || Number(startingBidPkr) || 0;
      const endsIso = isAuction
        ? new Date(Date.now() + Math.max(1, Number(auctionHours || 48)) * 3600_000).toISOString()
        : '';

      if (editingListingId) {
        await updateListingFields(editingListingId, {
          title: title.trim(),
          description: description.trim(),
          category,
          subcategory: subcategory.trim(),
          condition,
          pricePkr: parsedPrice,
          negotiable,
          city,
          area: city === 'Lahore' ? area : '',
          stock: Math.max(0, Number(stock || 0)),
          imageUrls,
          specs,
          status: targetStatus,
          ...(isAuction ? { auctionEndsAt: endsIso } : {}),
        });
        setNotice(`Listing updated (${statusLabel(targetStatus)}).`);
      } else {
        await createListing({
          sellerId: user.uid,
          sellerName: profile?.displayName || user.displayName || 'Seller',
          sellerVerified: profile?.kycStatus === 'verified',
          listingType,
          title: title.trim(),
          description: description.trim(),
          category,
          subcategory: subcategory.trim(),
          condition,
          pricePkr: parsedPrice,
          negotiable,
          city,
          area: city === 'Lahore' ? area : '',
          deliveryOptions:
            city === 'Lahore'
              ? ['Lahore Meetup / COD', 'TCS Express', 'Leopards Courier']
              : ['TCS Express', 'Leopards Courier'],
          stock: Math.max(0, Number(stock || 1)),
          imageUrls,
          specs,
          isAuction,
          auctionStatus: isAuction ? 'live' : 'none',
          startingBidPkr: isAuction ? Number(startingBidPkr || parsedPrice) : 0,
          reservePricePkr: isAuction ? Number(reservePricePkr || 0) : 0,
          buyNowPricePkr: isAuction ? Number(buyNowPricePkr || 0) : 0,
          currentBidPkr: 0,
          highestBidderId: '',
          highestBidderName: '',
          auctionEndsAt: endsIso,
          status: targetStatus,
        });
        setNotice(
          targetStatus === 'draft'
            ? 'Listing saved as draft.'
            : targetStatus === 'pending_review'
            ? 'Listing submitted for admin approval.'
            : 'Listing published live on BazarPk!'
        );
      }

      resetForm();
      onListingCreated();
      void reloadSellerData();
      setTab('listings');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to save listing.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustStock = async (l: Listing, delta: number) => {
    const next = Math.max(0, (l.stock || 0) + delta);
    await updateListingFields(l.id, { stock: next });
    setNotice(`Stock updated to ${next} for "${l.title}".`);
    void reloadSellerData();
    onListingCreated();
  };

  const handleTogglePause = async (l: Listing) => {
    const nextStatus: ListingStatus = l.status === 'active' ? 'paused' : 'active';
    await updateListingFields(l.id, { status: nextStatus });
    setNotice(`Listing "${l.title}" marked ${nextStatus}.`);
    void reloadSellerData();
    onListingCreated();
  };

  const handleDeleteListing = async (l: Listing) => {
    await deleteListingById(l.id);
    setNotice(`Listing "${l.title}" removed.`);
    void reloadSellerData();
    onListingCreated();
  };

  const handleSettleAuction = async (l: Listing) => {
    const result = await settleAuction(l);
    setNotice(`Auction "${l.title}" settled (${result}).`);
    void reloadSellerData();
    onListingCreated();
  };

  const handleOfferDecision = async (offer: OfferItem, status: 'accepted' | 'rejected' | 'countered') => {
    const counterAmt = Number(counterInputs[offer.id] || 0);
    if (status === 'countered' && (!Number.isFinite(counterAmt) || counterAmt <= 0)) {
      setNotice('Enter a valid counter-offer amount in PKR.');
      return;
    }
    await respondToOffer({
      offer,
      actorRole: 'seller',
      status,
      counterAmountPkr: status === 'countered' ? counterAmt : undefined,
    });
    setNotice(`Offer ${offer.id} marked ${status}.`);
    void reloadSellerData();
  };

  const handleDispatchOrder = async (order: Order) => {
    const tracking = (trackingInputs[order.id] || '').trim();
    const receiptUrl = (receiptInputs[order.id] || [])[0] || '';
    if (!tracking) {
      setNotice('Enter a valid courier tracking number before marking dispatched.');
      return;
    }
    await updateOrderStatus(order.id, {
      trackingNumber: tracking,
      receiptUrl,
      escrowStatus: 'dispatched',
    });
    setNotice(`Order ${order.id} marked dispatched.`);
    void reloadSellerData();
  };

  const amtNum = Number(walletAmount) || 0;
  const previewFee = walletType === 'topup' ? Math.round((amtNum * settings.topupFeePercent) / 100) : 0;
  const previewNet = Math.max(0, amtNum - previewFee);

  const handleWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amtNum < 100 || amtNum > 50_000_000) {
      setNotice('Wallet request must be between PKR 100 and PKR 50,000,000.');
      return;
    }
    try {
      const tx = await submitWalletRequest({
        userId: user.uid,
        type: walletType,
        amountPkr: amtNum,
        feePercent: settings.topupFeePercent,
        method: walletMethod,
        reference: walletRef.trim() || `${walletMethod}-${Date.now().toString(36)}`,
      });
      setWalletAmount('');
      setWalletRef('');
      setNotice(
        `Wallet ${walletType} request (${tx.id}) logged for Finance review. Digital settlement awaits provider approval.`
      );
      void reloadSellerData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to submit wallet request.');
    }
  };

  const handleKycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cnic.replace(/\D/g, '');
    if (digits.length !== 13) {
      setNotice('Enter a valid 13-digit Pakistani CNIC number.');
      return;
    }
    await submitKycRequest({
      uid: user.uid,
      fullLegalName: fullLegalName.trim(),
      phone: phone.trim(),
      cnicDigits: digits,
      address: kycAddress.trim(),
    });
    setCnic('');
    await refreshProfile();
    setNotice('KYC verification request submitted. Only a masked last-4 reference and hash are stored.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
            Seller Dashboard
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
            Verification status: <strong className="text-stone-900 dark:text-zinc-100">{statusLabel(profile?.kycStatus || 'unverified')}</strong> · Commission rate: <span className="font-mono">{settings.commissionPercent}%</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg">
          {([
            ['overview', 'Overview'],
            ['listings', `My Listings (${myListings.length})`],
            ['create', editingListingId ? 'Edit Listing' : 'New Listing'],
            ['offers', `Offers (${pendingOffersCount})`],
            ['orders', `Orders (${sellerOrders.length})`],
            ['wallet', 'Wallet'],
            ['kyc', 'KYC'],
          ] as [SellerTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (key === 'create' && tab !== 'create') resetForm();
                setTab(key);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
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

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-900 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
              <p className="text-xs text-stone-500 dark:text-zinc-400">Your listings</p>
              <p className="font-mono text-2xl font-semibold text-stone-900 dark:text-zinc-100 tabular-nums mt-1">
                {myListings.length}
              </p>
            </div>
            <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
              <p className="text-xs text-stone-500 dark:text-zinc-400">Pending offers</p>
              <p className="font-mono text-2xl font-semibold text-stone-900 dark:text-zinc-100 tabular-nums mt-1">
                {pendingOffersCount}
              </p>
            </div>
            <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
              <p className="text-xs text-stone-500 dark:text-zinc-400">Completed sales</p>
              <p className="font-mono text-2xl font-semibold text-stone-900 dark:text-zinc-100 tabular-nums mt-1">
                {formatPkr(completedSalesTotal)}
              </p>
            </div>
            <div className="p-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl">
              <p className="text-xs text-stone-500 dark:text-zinc-400">Wallet balance</p>
              <p className="font-mono text-2xl font-semibold text-stone-900 dark:text-zinc-100 tabular-nums mt-1">
                {formatPkr(privateProfile?.walletBalancePkr || 0)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setTab('create');
              }}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add product, service, or auction
            </button>
            <button
              type="button"
              onClick={() => setTab('listings')}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-stone-300 dark:border-zinc-700"
            >
              Manage inventory &amp; auctions
            </button>
            <button
              type="button"
              onClick={() => setTab('offers')}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-stone-300 dark:border-zinc-700"
            >
              Review incoming offers ({pendingOffersCount})
            </button>
          </div>
        </div>
      )}

      {tab === 'listings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Manage listings &amp; auctions
            </h2>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setTab('create');
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> New listing
            </button>
          </div>

          {myListings.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl text-sm text-stone-500 dark:text-zinc-400">
              You have not published any products, services, or auctions yet.
            </div>
          ) : (
            <div className="overflow-x-auto border border-stone-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-stone-200 dark:border-zinc-800 text-xs text-stone-500 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Title</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Price / Bid</th>
                    <th className="px-4 py-3 font-medium text-center">Stock</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                  {myListings.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-medium text-stone-900 dark:text-zinc-100 max-w-[240px] truncate">
                        {l.title}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600 dark:text-zinc-400">
                        {l.isAuction ? 'Auction' : l.listingType === 'service' ? 'Service' : 'Product'}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600 dark:text-zinc-400">
                        {statusLabel(l.status)}
                        {l.isAuction ? ` · ${statusLabel(l.auctionStatus)}` : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatPkr(l.isAuction ? l.currentBidPkr || l.startingBidPkr : l.pricePkr)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5 font-mono text-xs tabular-nums">
                          <button
                            type="button"
                            onClick={() => void handleAdjustStock(l, -1)}
                            className="w-6 h-6 rounded border border-stone-300 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800"
                            aria-label="Decrease stock"
                          >
                            -
                          </button>
                          <span className="min-w-[24px] text-center">{l.stock}</span>
                          <button
                            type="button"
                            onClick={() => void handleAdjustStock(l, 1)}
                            className="w-6 h-6 rounded border border-stone-300 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800"
                            aria-label="Increase stock"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditListing(l)}
                            className="px-2.5 py-1 text-xs rounded border border-stone-300 dark:border-zinc-700 inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          {l.isAuction && l.auctionStatus === 'live' && (
                            <button
                              type="button"
                              onClick={() => void handleSettleAuction(l)}
                              className="px-2.5 py-1 text-xs font-semibold rounded border border-amber-700/40 text-amber-800 dark:text-amber-300"
                            >
                              Settle
                            </button>
                          )}
                          {(l.status === 'active' || l.status === 'paused') && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePause(l)}
                              className="px-2.5 py-1 text-xs rounded border border-stone-300 dark:border-zinc-700"
                            >
                              {l.status === 'active' ? 'Pause' : 'Activate'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteListing(l)}
                            aria-label="Delete listing"
                            className="p-1.5 rounded border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'create' && (
        <div className="max-w-3xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-zinc-100">
              {editingListingId ? 'Edit listing' : 'Publish a new listing'}
            </h2>
            {editingListingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100"
              >
                Cancel edit
              </button>
            )}
          </div>

          {!editingListingId && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setListingType('product');
                  setIsAuction(false);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                  listingType === 'product' && !isAuction
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                }`}
              >
                Product Sale
              </button>
              <button
                type="button"
                onClick={() => {
                  setListingType('product');
                  setIsAuction(true);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                  isAuction
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                }`}
              >
                Live Auction
              </button>
              <button
                type="button"
                onClick={() => {
                  setListingType('service');
                  setIsAuction(false);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                  listingType === 'service'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                }`}
              >
                Service Listing
              </button>
            </div>
          )}

          <ImageUploader
            purpose="listing"
            urls={imageUrls}
            maxFiles={4}
            label="Product / service photos"
            onChange={setImageUrls}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Dell XPS 15 OLED 32GB (Lahore)"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setSubcategory('');
                }}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              >
                {activeCategoryPool.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Subcategory (optional)
              </label>
              {subcategoryOptions.length > 0 ? (
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option value="">Select subcategory</option>
                  {subcategoryOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  placeholder="e.g., Flagship PTA, Solar Inverter"
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              )}
            </div>

            {listingType === 'product' && (
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Condition</label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ListingCondition)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option value="new">New</option>
                  <option value="used">Used</option>
                  <option value="refurbished">Refurbished</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">City</label>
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
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Lahore Area</label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  {LAHORE_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!isAuction ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Price (PKR)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pricePkr}
                    onChange={(e) => setPricePkr(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Starting bid (PKR)</label>
                  <input
                    type="number"
                    min={100}
                    value={startingBidPkr}
                    onChange={(e) => setStartingBidPkr(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Minimum reserve (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={reservePricePkr}
                    onChange={(e) => setReservePricePkr(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Optional Buy Now (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={buyNowPricePkr}
                    onChange={(e) => setBuyNowPricePkr(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Duration (hours)</label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={auctionHours}
                    onChange={(e) => setAuctionHours(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">Description</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include condition, warranty, PTA status, inspection hub, and accessories..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-2 text-xs text-stone-700 dark:text-zinc-300">
              <input
                type="checkbox"
                id="negotiable-chk"
                checked={negotiable}
                onChange={(e) => setNegotiable(e.target.checked)}
              />
              <label htmlFor="negotiable-chk">Price is open to negotiation (enables Make an Offer)</label>
            </div>
          </div>

          {/* Specs builder */}
          <div className="space-y-2 border-t border-stone-100 dark:border-zinc-800 pt-4">
            <p className="text-xs font-medium text-stone-600 dark:text-zinc-400">Specifications (optional)</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={specKey}
                onChange={(e) => setSpecKey(e.target.value)}
                placeholder="Key (e.g., Storage)"
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
              <input
                type="text"
                value={specVal}
                onChange={(e) => setSpecVal(e.target.value)}
                placeholder="Value (e.g., 256 GB)"
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
              <button
                type="button"
                onClick={() => {
                  if (specKey.trim() && specVal.trim()) {
                    setSpecs((p) => ({ ...p, [specKey.trim()]: specVal.trim() }));
                    setSpecKey('');
                    setSpecVal('');
                  }
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Add
              </button>
            </div>
            {Object.entries(specs).length > 0 && (
              <div className="flex flex-wrap gap-3 text-xs text-stone-600 dark:text-zinc-400 pt-1">
                {Object.entries(specs).map(([k, v]) => (
                  <span key={k} className="inline-flex items-center gap-1">
                    <strong className="text-stone-900 dark:text-zinc-100">{k}:</strong> {v}
                    <button
                      type="button"
                      onClick={() =>
                        setSpecs((prev) => {
                          const next = { ...prev };
                          delete next[k];
                          return next;
                        })
                      }
                      className="text-red-600 ml-0.5"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveListing('active')}
              className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingListingId ? 'Save & keep live' : 'Publish live'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveListing('pending_review')}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
            >
              Submit for review
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveListing('draft')}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
            >
              Save draft
            </button>
          </div>
        </div>
      )}

      {tab === 'offers' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
            Incoming buyer offers
          </h2>
          {sellerOffers.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-zinc-400 py-12 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
              No price offers received yet.
            </p>
          ) : (
            sellerOffers.map((offer) => (
              <div
                key={offer.id}
                className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                      {offer.id} · {statusLabel(offer.status)} · {formatDateTime(offer.createdAt)}
                    </p>
                    <p className="text-base font-semibold text-stone-900 dark:text-zinc-100">{offer.listingTitle}</p>
                    <p className="text-xs text-stone-600 dark:text-zinc-400 font-mono tabular-nums">
                      Buyer: {offer.buyerName} · Listed: {formatPkr(offer.listedPricePkr)} · Offer: {formatPkr(offer.offerAmountPkr)}
                      {offer.counterAmountPkr ? ` · Counter: ${formatPkr(offer.counterAmountPkr)}` : ''}
                    </p>
                    {offer.message && (
                      <p className="text-xs text-stone-500 dark:text-zinc-400 italic mt-1">&ldquo;{offer.message}&rdquo;</p>
                    )}
                  </div>
                </div>

                {offer.status === 'pending' && (
                  <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOfferDecision(offer, 'accepted')}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOfferDecision(offer, 'rejected')}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400"
                    >
                      Reject
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={counterInputs[offer.id] || ''}
                      onChange={(e) => setCounterInputs((p) => ({ ...p, [offer.id]: e.target.value }))}
                      placeholder="Counter PKR"
                      className="w-36 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => void handleOfferDecision(offer, 'countered')}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-300 dark:border-zinc-700"
                    >
                      Send counter
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {sellerOrders.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-zinc-400 py-12 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
              No incoming buyer orders yet.
            </p>
          ) : (
            sellerOrders.map((o) => (
              <div
                key={o.id}
                className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                      {o.id} · {statusLabel(o.escrowStatus)} · {formatDateTime(o.createdAt)}
                    </p>
                    <p className="text-base font-semibold text-stone-900 dark:text-zinc-100">{o.listingTitle}</p>
                    <p className="text-xs text-stone-600 dark:text-zinc-400">
                      Buyer: {o.buyerName} · {o.shippingAddress}, {o.city}
                    </p>
                  </div>
                  <p className="font-mono text-lg font-semibold tabular-nums">{formatPkr(o.totalPkr)}</p>
                </div>

                {!['dispatched', 'released', 'refunded', 'cancelled'].includes(o.escrowStatus) && (
                  <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 space-y-3">
                    <ImageUploader
                      purpose="receipt"
                      urls={receiptInputs[o.id] || []}
                      maxFiles={1}
                      label="Upload courier receipt"
                      onChange={(urls) => setReceiptInputs((p) => ({ ...p, [o.id]: urls }))}
                    />
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={trackingInputs[o.id] || ''}
                        onChange={(e) => setTrackingInputs((p) => ({ ...p, [o.id]: e.target.value }))}
                        placeholder="Enter TCS / Leopards / Trax tracking ID"
                        className="flex-1 min-w-[220px] px-3 py-2 text-xs font-mono rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => void handleDispatchOrder(o)}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
                      >
                        Mark dispatched
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wallet' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleWalletSubmit} className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-800 dark:text-emerald-400" />
              <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
                Seller wallet request
              </h2>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWalletType('topup')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${
                  walletType === 'topup' ? 'bg-emerald-800 text-white border-emerald-800' : 'border-stone-300 dark:border-zinc-700'
                }`}
              >
                Top up
              </button>
              <button
                type="button"
                onClick={() => setWalletType('withdrawal')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${
                  walletType === 'withdrawal' ? 'bg-emerald-800 text-white border-emerald-800' : 'border-stone-300 dark:border-zinc-700'
                }`}
              >
                Withdraw
              </button>
            </div>

            <div>
              <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Amount (PKR)</label>
              <input
                type="number"
                min={100}
                max={50000000}
                required
                value={walletAmount}
                onChange={(e) => setWalletAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>

            <div>
              <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Method</label>
              <select
                value={walletMethod}
                onChange={(e) => setWalletMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              >
                <option>JazzCash</option>
                <option>Easypaisa</option>
                <option>Bank Transfer</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Reference / Account note</label>
              <input
                type="text"
                maxLength={120}
                value={walletRef}
                onChange={(e) => setWalletRef(e.target.value)}
                placeholder="Transaction ID or bank label"
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>

            <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 space-y-1 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-stone-500 dark:text-zinc-400">
                <span>Service fee ({walletType === 'topup' ? `${settings.topupFeePercent}%` : '0%'})</span>
                <span>{formatPkr(previewFee)}</span>
              </div>
              <div className="flex justify-between font-semibold text-stone-900 dark:text-zinc-100">
                <span>Estimated net amount</span>
                <span>{formatPkr(previewNet)}</span>
              </div>
            </div>

            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              Requests are logged for Finance Manager approval. Live payment settlement requires approved merchant API credentials.
            </p>

            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
            >
              Submit {walletType} request
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
              Transaction history
            </h3>
            {walletTxs.length === 0 ? (
              <p className="text-sm text-stone-500 dark:text-zinc-400 py-12 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
                No wallet transactions yet.
              </p>
            ) : (
              <div className="divide-y divide-stone-200 dark:divide-zinc-800 border border-stone-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900">
                {walletTxs.map((tx) => (
                  <div key={tx.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        {statusLabel(tx.type)} · {tx.method}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-zinc-400 font-mono">
                        {tx.id} · {statusLabel(tx.status)} · Fee {formatPkr(tx.feePkr)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold tabular-nums">
                        {formatPkr(tx.netPkr)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextReceipt(`BazarPk-${tx.id}.txt`, `Wallet Receipt — ${tx.id}`, [
                            ['Type', statusLabel(tx.type)],
                            ['Method', tx.method],
                            ['Gross Amount', formatPkr(tx.amountPkr)],
                            ['Fee', `${formatPkr(tx.feePkr)} (${tx.feePercent}%)`],
                            ['Net Amount', formatPkr(tx.netPkr)],
                            ['Status', statusLabel(tx.status)],
                            ['Reference', tx.reference],
                          ])
                        }
                        aria-label="Download receipt"
                        className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'kyc' && (
        <form onSubmit={handleKycSubmit} className="max-w-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-800 dark:text-emerald-400" />
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-zinc-100">
              Identity &amp; KYC Verification
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-stone-600 dark:text-zinc-400">
            Status: <strong>{statusLabel(profile?.kycStatus || 'unverified')}</strong>. CNIC numbers are never displayed publicly and are stored strictly as a SHA-256 hash plus masked last 4 digits inside owner/admin-only storage. Automated verification activates once an authorized KYC API provider is connected.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Full legal name</label>
              <input
                type="text"
                required
                value={fullLegalName}
                onChange={(e) => setFullLegalName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Mobile number (+92)</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03xx-xxxxxxx"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">CNIC (13 digits)</label>
              <input
                type="text"
                required
                value={cnic}
                onChange={(e) => setCnic(e.target.value)}
                placeholder="35202-0000000-0"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-stone-500 dark:text-zinc-400 mb-1">Business / Residential Address</label>
              <input
                type="text"
                required
                value={kycAddress}
                onChange={(e) => setKycAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
          >
            Submit for verification
          </button>
        </form>
      )}
    </div>
  );
}
