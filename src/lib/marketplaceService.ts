import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import {
  AccountStatus,
  AdminMember,
  AdminRole,
  Announcement,
  AuditLogItem,
  Bid,
  CategoryItem,
  ChatMessage,
  ChatThread,
  DisputeItem,
  EscrowStatus,
  Listing,
  ListingStatus,
  ModerationIncident,
  NotificationItem,
  OfferItem,
  OfferStatus,
  Order,
  PaymentMethod,
  PlatformSettings,
  ReportItem,
  ReviewItem,
  UserBidRecord,
  WalletTransaction,
  WishlistItem,
} from '../types/marketplace';
import { makeSafeId } from './format';
import { SEED_ANNOUNCEMENTS, SEED_LISTINGS } from '../data/seedData';
import { realtime } from './realtime';

// Public Catalog Queries (always bounded with limit)
export async function fetchListings(maxCount = 50): Promise<Listing[]> {
  try {
    const q = query(
      collection(db, 'listings'),
      where('status', 'in', ['active', 'sold', 'paused']),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Listing);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'listings');
  }
}

export async function fetchAnnouncements(maxCount = 20): Promise<Announcement[]> {
  try {
    const q = query(
      collection(db, 'announcements'),
      where('active', 'in', [true, false]),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Announcement);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'announcements');
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  const defaults: PlatformSettings = {
    topupFeePercent: 1.5,
    commissionPercent: 3,
    launchCity: 'Lahore',
    activeCities: ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan'],
    maintenanceMode: false,
  };
  try {
    const snap = await getDoc(doc(db, 'settings', 'platform'));
    if (!snap.exists()) return defaults;
    return snap.data() as PlatformSettings;
  } catch {
    return defaults;
  }
}

// Explicit Admin One-Time Launch Catalog Seed (10 docs total)
export async function seedLaunchCatalog(adminUid: string): Promise<void> {
  const batch = writeBatch(db);
  for (const item of SEED_LISTINGS) {
    const ref = doc(db, 'listings', item.id);
    batch.set(ref, {
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const ann of SEED_ANNOUNCEMENTS) {
    const ref = doc(db, 'announcements', ann.id);
    batch.set(ref, {
      ...ann,
      authorId: adminUid,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    realtime.emit({ type: 'announcement:updated' });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'listings');
  }
}

// Listings CRUD
export async function createListing(
  input: Omit<Listing, 'id' | 'bidCount' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeSafeId(input.isAuction ? 'auc' : input.listingType === 'service' ? 'srv' : 'lst');
  const payload: Listing = {
    ...input,
    id,
    bidCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'listings', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `listings/${id}`);
  }
}

export async function updateListingFields(listingId: string, patch: Partial<Listing>): Promise<void> {
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listings/${listingId}`);
  }
}

export async function fetchSellerListings(sellerId: string, maxCount = 60): Promise<Listing[]> {
  try {
    const q = query(
      collection(db, 'listings'),
      where('sellerId', '==', sellerId),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Listing);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'listings');
  }
}

export async function deleteListingById(listingId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'listings', listingId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
  }
}

export async function fetchCategories(maxCount = 60): Promise<CategoryItem[]> {
  try {
    const q = query(
      collection(db, 'categories'),
      where('active', 'in', [true, false]),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CategoryItem)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return [];
  }
}

export async function adminSaveCategory(cat: Omit<CategoryItem, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', cat.id), {
      ...cat,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

// Atomic Server-Validated Auction Bid
export async function placeAuctionBid(params: {
  listing: Listing;
  bidderId: string;
  bidderName: string;
  amountPkr: number;
}): Promise<Bid> {
  const { listing, bidderId, bidderName, amountPkr } = params;
  // Step 1: Server-side validation check
  const resp = await fetch('/api/auctions/validate-bid', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      listingId: listing.id,
      sellerId: listing.sellerId,
      bidderId,
      amountPkr,
      currentBidPkr: listing.currentBidPkr || 0,
      startingBidPkr: listing.startingBidPkr || listing.pricePkr || 0,
      auctionEndsAt: listing.auctionEndsAt || '',
      auctionStatus: listing.auctionStatus,
    }),
  });
  const check = (await resp.json()) as { valid?: boolean; error?: string };
  if (!resp.ok || !check.valid) {
    throw new Error(check.error || 'Bid rejected by server validation.');
  }

  // Step 2: Atomic Firestore transaction (verified independently by firestore.rules)
  const bidId = makeSafeId('bid');
  const listingRef = doc(db, 'listings', listing.id);
  const bidRef = doc(db, 'listings', listing.id, 'bids', bidId);

  try {
    let nextBidCount = 1;
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(listingRef);
      if (!snap.exists()) throw new Error('Listing no longer exists.');
      const cur = snap.data() as Listing;
      if (cur.auctionStatus !== 'live' || !cur.isAuction) {
        throw new Error('This auction is no longer live.');
      }
      if (cur.sellerId === bidderId) {
        throw new Error('You cannot bid on your own listing.');
      }
      const floor = (cur.currentBidPkr || 0) > 0 ? (cur.currentBidPkr || 0) + 1 : cur.startingBidPkr || 0;
      if (amountPkr < floor) {
        throw new Error(`Bid must exceed PKR ${(cur.currentBidPkr || 0).toLocaleString('en-PK')}.`);
      }
      nextBidCount = (cur.bidCount || 0) + 1;
      tx.set(bidRef, {
        id: bidId,
        listingId: listing.id,
        bidderId,
        bidderName: bidderName.slice(0, 80),
        amountPkr,
        createdAt: serverTimestamp(),
      });
      tx.update(listingRef, {
        currentBidPkr: amountPkr,
        highestBidderId: bidderId,
        highestBidderName: bidderName.slice(0, 80),
        bidCount: nextBidCount,
        updatedAt: serverTimestamp(),
      });
    });

    // Real-time broadcast to other auction viewers
    realtime.emit({
      type: 'auction:bid',
      listingId: listing.id,
      amountPkr,
      bidderName,
      bidCount: nextBidCount,
    });

    // Record owner-scoped bid history index for Buyer "My Bids"
    try {
      const userBidPayload: UserBidRecord = {
        id: bidId,
        listingId: listing.id,
        listingTitle: listing.title.slice(0, 140),
        listingImage: listing.imageUrls[0] || '',
        bidderId,
        amountPkr,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'user_bids', bidderId, 'items', bidId), userBidPayload);
    } catch {
      // Non-critical secondary index
    }

    // Notify seller (non-blocking)
    void createNotification(listing.sellerId, {
      title: 'New bid received',
      body: `${bidderName} bid PKR ${amountPkr.toLocaleString('en-PK')} on ${listing.title.slice(0, 60)}.`,
      type: 'bid',
      linkView: 'auctions',
    });

    return {
      id: bidId,
      listingId: listing.id,
      bidderId,
      bidderName,
      amountPkr,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `listings/${listing.id}/bids/${bidId}`);
  }
}

export async function fetchListingBids(listingId: string): Promise<Bid[]> {
  try {
    const q = query(
      collection(db, 'listings', listingId, 'bids'),
      where('listingId', '==', listingId),
      orderBy('amountPkr', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Bid);
  } catch {
    // Fallback without composite index requirement if index is still building
    try {
      const q = query(
        collection(db, 'listings', listingId, 'bids'),
        where('listingId', '==', listingId),
        limit(25)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as Bid)
        .sort((a, b) => b.amountPkr - a.amountPkr);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `listings/${listingId}/bids`);
    }
  }
}

export async function fetchUserBids(userId: string): Promise<UserBidRecord[]> {
  try {
    const q = query(collection(db, 'user_bids', userId, 'items'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserBidRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `user_bids/${userId}/items`);
  }
}

export async function settleAuction(listing: Listing): Promise<'sold' | 'ended'> {
  const hasWinner =
    Boolean(listing.highestBidderId) &&
    (listing.currentBidPkr || 0) > 0 &&
    (!listing.reservePricePkr || (listing.currentBidPkr || 0) >= listing.reservePricePkr);

  const nextAuctionStatus: 'sold' | 'ended' = hasWinner ? 'sold' : 'ended';
  const nextListingStatus: ListingStatus = hasWinner ? 'sold' : 'paused';

  try {
    await updateDoc(doc(db, 'listings', listing.id), {
      auctionStatus: nextAuctionStatus,
      status: nextListingStatus,
      updatedAt: serverTimestamp(),
    });
    if (hasWinner && listing.highestBidderId) {
      void createNotification(listing.highestBidderId, {
        title: 'You won an auction!',
        body: `Your bid of PKR ${(listing.currentBidPkr || 0).toLocaleString('en-PK')} won "${listing.title.slice(0, 50)}". Open the listing to arrange delivery.`,
        type: 'bid',
        linkView: 'buyer',
      });
    }
    void createNotification(listing.sellerId, {
      title: hasWinner ? 'Auction settled with winner' : 'Auction ended without reserve',
      body: hasWinner
        ? `${listing.highestBidderName || 'Highest bidder'} won "${listing.title.slice(0, 50)}" at PKR ${(listing.currentBidPkr || 0).toLocaleString('en-PK')}.`
        : `"${listing.title.slice(0, 50)}" ended without meeting the reserve price.`,
      type: 'bid',
      linkView: 'seller',
    });
    return nextAuctionStatus;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
  }
}

// Offers & Price Negotiations
export async function createOffer(params: {
  listing: Listing;
  buyerId: string;
  buyerName: string;
  offerAmountPkr: number;
  message?: string;
}): Promise<OfferItem> {
  const id = makeSafeId('ofr');
  const offer: OfferItem = {
    id,
    listingId: params.listing.id,
    listingTitle: params.listing.title.slice(0, 140),
    listingImage: params.listing.imageUrls[0] || '',
    buyerId: params.buyerId,
    buyerName: params.buyerName.slice(0, 80),
    sellerId: params.listing.sellerId,
    sellerName: params.listing.sellerName.slice(0, 80),
    listedPricePkr: params.listing.pricePkr,
    offerAmountPkr: Math.round(params.offerAmountPkr),
    counterAmountPkr: 0,
    message: (params.message || '').slice(0, 400),
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'offers', id), offer);
    void createNotification(params.listing.sellerId, {
      title: 'New price offer received',
      body: `${params.buyerName} offered PKR ${Math.round(params.offerAmountPkr).toLocaleString('en-PK')} on ${params.listing.title.slice(0, 50)}.`,
      type: 'offer',
      linkView: 'seller',
    });
    return offer;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `offers/${id}`);
  }
}

export async function fetchOffers(uid: string, role: 'buyer' | 'seller'): Promise<OfferItem[]> {
  try {
    const field = role === 'buyer' ? 'buyerId' : 'sellerId';
    const q = query(collection(db, 'offers'), where(field, '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OfferItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'offers');
  }
}

export async function respondToOffer(params: {
  offer: OfferItem;
  actorRole: 'buyer' | 'seller';
  status: OfferStatus;
  counterAmountPkr?: number;
  message?: string;
}): Promise<void> {
  const { offer, actorRole, status, counterAmountPkr, message } = params;
  const patch: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (typeof message === 'string') {
    patch.message = message.slice(0, 400);
  }
  if (actorRole === 'seller' && typeof counterAmountPkr === 'number' && counterAmountPkr > 0) {
    patch.counterAmountPkr = Math.round(counterAmountPkr);
  }
  try {
    await updateDoc(doc(db, 'offers', offer.id), patch);
    const recipientId = actorRole === 'seller' ? offer.buyerId : offer.sellerId;
    const summary =
      status === 'countered'
        ? `Counter-offer of PKR ${Math.round(counterAmountPkr || 0).toLocaleString('en-PK')} on ${offer.listingTitle.slice(0, 40)}.`
        : `Offer on ${offer.listingTitle.slice(0, 40)} marked ${status}.`;
    void createNotification(recipientId, {
      title: status === 'countered' ? 'Counter-offer received' : `Offer ${status}`,
      body: summary,
      type: 'offer',
      linkView: actorRole === 'seller' ? 'buyer' : 'seller',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.id}`);
  }
}

// Orders & Escrow Lifecycle
export async function createOrder(params: {
  buyerId: string;
  buyerName: string;
  listing: Listing;
  quantity: number;
  shippingFeePkr: number;
  serviceFeePkr: number;
  paymentMethod: PaymentMethod;
  courier: string;
  shippingAddress: string;
  city: string;
  notes?: string;
  overrideUnitPricePkr?: number;
}): Promise<Order> {
  const id = makeSafeId('ord');
  const qty = Math.max(1, Math.min(1000, Math.round(params.quantity || 1)));
  const unitPrice = Math.max(
    0,
    Math.round(
      typeof params.overrideUnitPricePkr === 'number' && params.overrideUnitPricePkr > 0
        ? params.overrideUnitPricePkr
        : params.listing.pricePkr
    )
  );
  const itemPricePkr = unitPrice * qty;
  const shippingFeePkr = Math.max(0, Math.round(params.shippingFeePkr || 0));
  const serviceFeePkr = Math.max(0, Math.round(params.serviceFeePkr || 0));
  const totalPkr = itemPricePkr + shippingFeePkr + serviceFeePkr;
  const initialStatus: EscrowStatus =
    params.paymentMethod === 'lahore_cod' ? 'cod_scheduled' : 'in_escrow_pending';
  const rawImg = params.listing.imageUrls[0] || '';
  const safeImg =
    rawImg.startsWith('https://') ||
    rawImg.startsWith('/uploads/') ||
    rawImg.startsWith('/src/assets/images/')
      ? rawImg.slice(0, 500)
      : '';

  // Ensure referenced listing exists in Firestore before submitting order
  const listingSnap = await getDoc(doc(db, 'listings', params.listing.id));
  if (!listingSnap.exists()) {
    throw new Error(
      'This listing is not published in the live database yet. Ask an administrator to publish the launch catalog first.'
    );
  }

  const order: Order = {
    id,
    buyerId: params.buyerId,
    buyerName: (params.buyerName || 'Buyer').trim().slice(0, 80) || 'Buyer',
    sellerId: params.listing.sellerId,
    sellerName: (params.listing.sellerName || 'Seller').trim().slice(0, 80) || 'Seller',
    listingId: params.listing.id,
    listingTitle: (params.listing.title || 'Marketplace Item').trim().slice(0, 140),
    listingImage: safeImg,
    quantity: qty,
    itemPricePkr,
    shippingFeePkr,
    serviceFeePkr,
    totalPkr,
    paymentMethod: params.paymentMethod,
    courier: (params.courier || '').slice(0, 60),
    trackingNumber: '',
    receiptUrl: '',
    escrowStatus: initialStatus,
    shippingAddress: params.shippingAddress.trim().slice(0, 300),
    city: (params.city || 'Lahore').trim().slice(0, 60) || 'Lahore',
    notes: (params.notes || '').slice(0, 400),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', id), order);
    void createNotification(params.listing.sellerId, {
      title: 'New order received',
      body: `${order.buyerName} ordered ${order.listingTitle.slice(0, 50)}.`,
      type: 'order',
      linkView: 'seller',
    });
    return order;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
  }
}

export async function fetchUserOrders(uid: string, role: 'buyer' | 'seller'): Promise<Order[]> {
  try {
    const field = role === 'buyer' ? 'buyerId' : 'sellerId';
    const q = query(collection(db, 'orders'), where(field, '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatus(
  orderId: string,
  patch: Partial<Pick<Order, 'escrowStatus' | 'courier' | 'trackingNumber' | 'receiptUrl' | 'notes'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// Wallet Transactions
export async function submitWalletRequest(params: {
  userId: string;
  type: 'topup' | 'withdrawal';
  amountPkr: number;
  feePercent: number;
  method: string;
  reference: string;
}): Promise<WalletTransaction> {
  const id = makeSafeId('wtx');
  const amountPkr = Math.round(Number(params.amountPkr));
  if (!Number.isFinite(amountPkr) || amountPkr < 100 || amountPkr > 50_000_000) {
    throw new Error('Wallet amount must be between PKR 100 and PKR 50,000,000.');
  }
  const safeFeePercent =
    params.type === 'topup' && Number.isFinite(params.feePercent)
      ? Math.min(10, Math.max(0, Number(params.feePercent)))
      : 0;
  const feePkr =
    params.type === 'topup'
      ? Math.min(10_000_000, Math.max(0, Math.round((amountPkr * safeFeePercent) / 100)))
      : 0;
  const netPkr = Math.min(50_000_000, Math.max(0, amountPkr - feePkr));
  const method = (params.method || 'JazzCash').trim().slice(0, 40) || 'JazzCash';
  const rawRef = (params.reference || '').trim().slice(0, 120);
  const reference = rawRef.length >= 2 ? rawRef : `${method}-${id.slice(-8)}`.slice(0, 120);

  const tx: WalletTransaction = {
    id,
    userId: params.userId,
    type: params.type,
    amountPkr,
    feePercent: safeFeePercent,
    feePkr,
    netPkr,
    method: method.length >= 2 ? method : 'JazzCash',
    reference,
    status: 'pending',
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'wallet_transactions', id), tx);
    return tx;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `wallet_transactions/${id}`);
  }
}

export async function fetchWalletTransactions(userId: string): Promise<WalletTransaction[]> {
  try {
    const q = query(
      collection(db, 'wallet_transactions'),
      where('userId', '==', userId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WalletTransaction);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'wallet_transactions');
  }
}

// Chat Threads & Moderated Messages
export async function openOrCreateThread(params: {
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
}): Promise<ChatThread> {
  const cleanId = `thr-${params.listingId.slice(0, 24)}-${params.buyerId.slice(0, 16)}`.replace(/[^a-zA-Z0-9_-]/g, '');
  const ref = doc(db, 'threads', cleanId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return snap.data() as ChatThread;
    const created: ChatThread = {
      id: cleanId,
      buyerId: params.buyerId,
      buyerName: params.buyerName.slice(0, 80),
      sellerId: params.sellerId,
      sellerName: params.sellerName.slice(0, 80),
      listingId: params.listingId,
      listingTitle: params.listingTitle.slice(0, 140),
      lastMessage: 'Conversation started',
      lastMessageAt: serverTimestamp(),
      blockedBy: '',
      createdAt: serverTimestamp(),
    };
    await setDoc(ref, created);
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `threads/${cleanId}`);
  }
}

export async function fetchUserThreads(uid: string): Promise<ChatThread[]> {
  try {
    const [asBuyer, asSeller] = await Promise.all([
      getDocs(query(collection(db, 'threads'), where('buyerId', '==', uid), limit(30))),
      getDocs(query(collection(db, 'threads'), where('sellerId', '==', uid), limit(30))),
    ]);
    const map = new Map<string, ChatThread>();
    for (const d of asBuyer.docs) map.set(d.id, d.data() as ChatThread);
    for (const d of asSeller.docs) map.set(d.id, d.data() as ChatThread);
    return Array.from(map.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'threads');
  }
}

export async function sendModeratedMessage(params: {
  thread: ChatThread;
  senderId: string;
  senderName: string;
  text: string;
  imageUrl?: string;
}): Promise<{ message?: ChatMessage; moderation: { status: 'clean' | 'flagged' | 'blocked'; reason: string } }> {
  const { thread, senderId, senderName, text, imageUrl } = params;
  const modRes = await fetch('/api/moderate-message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text || 'Shared an image' }),
  });
  const modData = (await modRes.json()) as { status: 'clean' | 'flagged' | 'blocked'; reason: string };

  if (modData.status === 'blocked') {
    const incId = makeSafeId('inc');
    const incident: ModerationIncident = {
      id: incId,
      threadId: thread.id,
      userId: senderId,
      userName: senderName.slice(0, 80),
      reason: (modData.reason || 'Restricted content detected').slice(0, 240),
      snippet: text.slice(0, 240),
      actionTaken: 'blocked',
      appealStatus: 'none',
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'moderation_incidents', incId), incident);
    } catch {
      // Non-fatal logging fallback
    }
    return { moderation: modData };
  }

  const msgId = makeSafeId('msg');
  const isBuyer = senderId === thread.buyerId;
  const message: ChatMessage = {
    id: msgId,
    senderId,
    senderName: senderName.slice(0, 80),
    text: text.slice(0, 1500),
    imageUrl: imageUrl || '',
    moderationStatus: modData.status,
    moderationReason: (modData.reason || '').slice(0, 240),
    readByBuyer: isBuyer,
    readBySeller: !isBuyer,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'threads', thread.id, 'messages', msgId), message);
    await updateDoc(doc(db, 'threads', thread.id), {
      lastMessage: (text || 'Photo attachment').slice(0, 240),
      lastMessageAt: serverTimestamp(),
    });
    const recipientId = isBuyer ? thread.sellerId : thread.buyerId;
    realtime.emit({
      type: 'chat:message',
      threadId: thread.id,
      recipientId,
      message: { ...message, createdAt: new Date().toISOString() },
    });
    return { message, moderation: modData };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `threads/${thread.id}/messages/${msgId}`);
  }
}

export async function submitModerationAppeal(incidentId: string, appealNote: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'moderation_incidents', incidentId), {
      appealStatus: 'pending',
      appealNote: appealNote.slice(0, 400),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `moderation_incidents/${incidentId}`);
  }
}

export async function fetchMyIncidents(uid: string): Promise<ModerationIncident[]> {
  try {
    const q = query(collection(db, 'moderation_incidents'), where('userId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ModerationIncident);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'moderation_incidents');
  }
}

// Wishlist
export async function toggleWishlistItem(uid: string, listing: Listing, saved: boolean): Promise<void> {
  const ref = doc(db, 'wishlists', uid, 'items', listing.id);
  try {
    if (saved) {
      await deleteDoc(ref);
    } else {
      const item: WishlistItem = {
        listingId: listing.id,
        userId: uid,
        title: listing.title.slice(0, 140),
        pricePkr: listing.pricePkr,
        imageUrl: listing.imageUrls[0] || '',
        category: listing.category,
        city: listing.city,
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, item);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `wishlists/${uid}/items/${listing.id}`);
  }
}

export async function fetchWishlist(uid: string): Promise<WishlistItem[]> {
  try {
    const q = query(collection(db, 'wishlists', uid, 'items'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WishlistItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `wishlists/${uid}/items`);
  }
}

// Reviews, Reports, Disputes
export async function submitReview(params: {
  listingId: string;
  sellerId: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  comment: string;
  orderId?: string;
}): Promise<ReviewItem> {
  const id = makeSafeId('rev');
  const review: ReviewItem = {
    id,
    orderId: params.orderId || '',
    listingId: params.listingId,
    sellerId: params.sellerId,
    buyerId: params.buyerId,
    buyerName: params.buyerName.slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(params.rating))),
    comment: params.comment.slice(0, 600),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reviews', id), review);
    return review;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function fetchListingReviews(listingId: string): Promise<ReviewItem[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('listingId', '==', listingId),
      where('rating', '>=', 1),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ReviewItem);
  } catch {
    return [];
  }
}

export async function submitReport(params: {
  reporterId: string;
  targetType: 'listing' | 'seller' | 'chat' | 'order';
  targetId: string;
  targetLabel: string;
  reason: string;
  details?: string;
}): Promise<void> {
  const id = makeSafeId('rep');
  const report: ReportItem = {
    id,
    reporterId: params.reporterId,
    targetType: params.targetType,
    targetId: params.targetId,
    targetLabel: params.targetLabel.slice(0, 140),
    reason: params.reason.slice(0, 120),
    details: (params.details || '').slice(0, 1000),
    status: 'open',
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reports', id), report);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

export async function openOrderDispute(params: {
  order: Order;
  buyerId: string;
  reason: string;
  details: string;
}): Promise<void> {
  const id = makeSafeId('dsp');
  const dispute: DisputeItem = {
    id,
    orderId: params.order.id,
    buyerId: params.buyerId,
    sellerId: params.order.sellerId,
    reason: params.reason.slice(0, 140),
    details: params.details.slice(0, 1000),
    status: 'open',
    resolutionNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'disputes', id), dispute);
    await updateDoc(doc(db, 'orders', params.order.id), {
      escrowStatus: 'disputed',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `disputes/${id}`);
  }
}

// KYC Verification Submission (stores masked last 4 + SHA-256 hash only)
export async function submitKycRequest(params: {
  uid: string;
  fullLegalName: string;
  phone: string;
  cnicDigits: string;
  address: string;
}): Promise<void> {
  const cleanDigits = params.cnicDigits.replace(/\D/g, '');
  const last4 = cleanDigits.slice(-4);
  const enc = new TextEncoder().encode(cleanDigits + ':' + params.uid);
  const hashBuf = await crypto.subtle.digest('SHA-256', enc);
  const hashHex = Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  try {
    await updateDoc(doc(db, 'users_private', params.uid), {
      fullLegalName: params.fullLegalName.slice(0, 120),
      phone: params.phone.slice(0, 24),
      address: params.address.slice(0, 300),
      cnicLast4: last4,
      cnicHash: hashHex,
      kycStatus: 'pending',
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', params.uid), {
      kycStatus: 'pending',
      role: 'seller',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users_private/${params.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: { displayName?: string; city?: string; area?: string; bio?: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateTwoFactorPreference(uid: string, enabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users_private', uid), {
      twoFactorEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users_private/${uid}`);
  }
}

// Notifications
export async function createNotification(
  userId: string,
  payload: Omit<NotificationItem, 'id' | 'userId' | 'read' | 'createdAt'>
): Promise<void> {
  if (!auth.currentUser) return;
  const id = makeSafeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', userId, 'items', id), {
      id,
      userId,
      ...payload,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-critical helper
  }
}

export async function markNotificationRead(userId: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', userId, 'items', notifId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${userId}/items/${notifId}`);
  }
}

// Admin Functions + Immutable Audit Log
export async function writeAuditLog(params: {
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  const id = makeSafeId('log');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      id,
      actorId: params.actorId,
      actorEmail: params.actorEmail.slice(0, 160),
      actorRole: params.actorRole.slice(0, 40),
      action: params.action.slice(0, 80),
      targetType: params.targetType.slice(0, 40),
      targetId: params.targetId.slice(0, 128),
      summary: params.summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `audit_logs/${id}`);
  }
}

export async function adminFetchOverview() {
  async function runQuery<T>(pathName: string, q: ReturnType<typeof query>): Promise<T[]> {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as T);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, pathName);
    }
  }

  const [orders, listings, users, incidents, reports, disputes, walletTxs, announcements, logs, admins, offers, categories] =
    await Promise.all([
      runQuery<Order>('orders', query(collection(db, 'orders'), limit(80))),
      runQuery<Listing>('listings', query(collection(db, 'listings'), limit(80))),
      runQuery<import('../types/marketplace').UserPublic>(
        'users',
        query(collection(db, 'users'), where('role', 'in', ['buyer', 'seller']), limit(80))
      ),
      runQuery<ModerationIncident>('moderation_incidents', query(collection(db, 'moderation_incidents'), limit(60))),
      runQuery<ReportItem>('reports', query(collection(db, 'reports'), limit(60))),
      runQuery<DisputeItem>('disputes', query(collection(db, 'disputes'), limit(60))),
      runQuery<WalletTransaction>('wallet_transactions', query(collection(db, 'wallet_transactions'), limit(60))),
      runQuery<Announcement>(
        'announcements',
        query(collection(db, 'announcements'), where('active', 'in', [true, false]), limit(40))
      ),
      runQuery<AuditLogItem>('audit_logs', query(collection(db, 'audit_logs'), limit(80))),
      runQuery<AdminMember>('admins', query(collection(db, 'admins'), limit(30))),
      runQuery<OfferItem>('offers', query(collection(db, 'offers'), limit(60))),
      runQuery<CategoryItem>(
        'categories',
        query(collection(db, 'categories'), where('active', 'in', [true, false]), limit(60))
      ),
    ]);

  return {
    orders,
    listings,
    users,
    incidents,
    reports,
    disputes,
    walletTxs,
    announcements,
    logs,
    admins,
    offers,
    categories: categories.sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

export async function adminSaveAnnouncement(
  ann: Omit<Announcement, 'createdAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'announcements', ann.id), {
      ...ann,
      createdAt: serverTimestamp(),
    });
    realtime.emit({ type: 'announcement:updated' });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `announcements/${ann.id}`);
  }
}

export async function adminUpdateSettings(settings: Omit<PlatformSettings, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'platform'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/platform');
  }
}

export async function adminAssignRole(member: Omit<AdminMember, 'assignedAt'> & { role: AdminRole }): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', member.uid), {
      ...member,
      assignedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${member.uid}`);
  }
}

export async function adminUpdateKyc(targetUid: string, status: 'verified' | 'rejected', note: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      kycStatus: status,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users_private', targetUid), {
      kycStatus: status,
      kycNote: note.slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminSetAccountStatus(targetUid: string, accountStatus: AccountStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminModerateListing(
  listingId: string,
  status: ListingStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listings/${listingId}`);
  }
}
