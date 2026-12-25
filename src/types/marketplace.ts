export type UserRole = 'buyer' | 'seller';
export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected';
export type AdminRole =
  | 'super_admin'
  | 'admin'
  | 'finance_manager'
  | 'support_manager'
  | 'moderator'
  | 'verification_officer';

export type ListingCondition = 'new' | 'used' | 'refurbished' | 'service';
export type ListingType = 'product' | 'service';
export type AuctionStatus = 'none' | 'live' | 'ended' | 'sold';
export type AccountStatus = 'active' | 'suspended';
export type ListingStatus = 'draft' | 'pending_review' | 'active' | 'sold' | 'paused' | 'rejected' | 'removed';
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'countered' | 'withdrawn';

export type PaymentMethod = 'jazzcash' | 'easypaisa' | 'bank_transfer' | 'card' | 'lahore_cod';
export type EscrowStatus =
  | 'awaiting_payment'
  | 'in_escrow_pending'
  | 'cod_scheduled'
  | 'dispatched'
  | 'delivered'
  | 'released'
  | 'disputed'
  | 'refunded'
  | 'cancelled';

export interface UserPublic {
  uid: string;
  displayName: string;
  city: string;
  area?: string;
  bio?: string;
  photoUrl?: string;
  role: UserRole;
  kycStatus: KycStatus;
  ratingAvg: number;
  reviewCount: number;
  totalSales: number;
  accountStatus?: AccountStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  phone?: string;
  fullLegalName?: string;
  cnicLast4?: string;
  cnicHash?: string;
  address?: string;
  kycStatus: KycStatus;
  kycNote?: string;
  walletBalancePkr: number;
  pendingReleasePkr: number;
  twoFactorEnabled: boolean;
  updatedAt?: unknown;
}

export interface AdminMember {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  assignedAt?: unknown;
}

export interface Listing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  listingType: ListingType;
  title: string;
  description: string;
  category: string;
  subcategory?: string;
  condition: ListingCondition;
  pricePkr: number;
  negotiable: boolean;
  city: string;
  area?: string;
  deliveryOptions: string[];
  stock: number;
  imageUrls: string[];
  specs?: Record<string, string>;
  isAuction: boolean;
  auctionStatus: AuctionStatus;
  startingBidPkr?: number;
  reservePricePkr?: number;
  buyNowPricePkr?: number;
  currentBidPkr?: number;
  highestBidderId?: string;
  highestBidderName?: string;
  bidCount: number;
  auctionEndsAt?: string;
  status: ListingStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Bid {
  id: string;
  listingId: string;
  bidderId: string;
  bidderName: string;
  amountPkr: number;
  createdAt?: unknown;
}

export interface Order {
  id: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
  listingImage?: string;
  quantity: number;
  itemPricePkr: number;
  shippingFeePkr: number;
  serviceFeePkr: number;
  totalPkr: number;
  paymentMethod: PaymentMethod;
  courier?: string;
  trackingNumber?: string;
  receiptUrl?: string;
  escrowStatus: EscrowStatus;
  shippingAddress: string;
  city: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'topup' | 'withdrawal' | 'sale_release' | 'commission' | 'refund';
  amountPkr: number;
  feePercent: number;
  feePkr: number;
  netPkr: number;
  method: string;
  reference: string;
  status: 'pending' | 'completed' | 'rejected';
  createdAt?: unknown;
}

export interface ChatThread {
  id: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
  lastMessage: string;
  lastMessageAt?: unknown;
  blockedBy?: string;
  createdAt?: unknown;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  imageUrl?: string;
  moderationStatus: 'clean' | 'flagged' | 'blocked';
  moderationReason?: string;
  readBySeller: boolean;
  readByBuyer: boolean;
  createdAt?: unknown;
}

export interface ModerationIncident {
  id: string;
  threadId: string;
  userId: string;
  userName: string;
  reason: string;
  snippet: string;
  actionTaken: 'warned' | 'blocked' | 'restricted';
  appealStatus: 'none' | 'pending' | 'approved' | 'denied';
  appealNote?: string;
  createdAt?: unknown;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: 'news' | 'update' | 'eid_offer' | 'discount' | 'maintenance' | 'security';
  imageUrl?: string;
  ctaLabel?: string;
  ctaView?: string;
  expiresAt?: string;
  active: boolean;
  authorId: string;
  createdAt?: unknown;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType: 'listing' | 'seller' | 'chat' | 'order';
  targetId: string;
  targetLabel: string;
  reason: string;
  details?: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  createdAt?: unknown;
}

export interface DisputeItem {
  id: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  reason: string;
  details?: string;
  status: 'open' | 'investigating' | 'refunded' | 'released';
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReviewItem {
  id: string;
  orderId?: string;
  listingId: string;
  sellerId: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface WishlistItem {
  listingId: string;
  userId: string;
  title: string;
  pricePkr: number;
  imageUrl?: string;
  category: string;
  city: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'order' | 'bid' | 'offer' | 'chat' | 'kyc' | 'wallet' | 'announcement' | 'security';
  linkView?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface PlatformSettings {
  topupFeePercent: number;
  commissionPercent: number;
  launchCity: string;
  activeCities: string[];
  maintenanceMode: boolean;
  updatedAt?: unknown;
}

export interface OfferItem {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage?: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  listedPricePkr: number;
  offerAmountPkr: number;
  counterAmountPkr?: number;
  message?: string;
  status: OfferStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategoryItem {
  id: string;
  name: string;
  listingType: ListingType;
  subcategories: string[];
  sortOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface UserBidRecord {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage?: string;
  bidderId: string;
  amountPkr: number;
  createdAt?: unknown;
}

export type AppView =
  | 'home'
  | 'marketplace'
  | 'auctions'
  | 'services'
  | 'product'
  | 'messages'
  | 'buyer'
  | 'seller'
  | 'news'
  | 'guide'
  | 'admin'
  | 'policies';

export const PRODUCT_CATEGORIES: string[] = [
  'Mobile Phones',
  'Computers & Laptops',
  'Electronics',
  'Cars & Vehicles',
  'Motorcycles',
  'Property & Real Estate',
  'Clothes & Fashion',
  'Shoes',
  'Watches',
  'Furniture',
  'Home Appliances',
  'Gaming Products',
  'Sports Equipment',
  'Industrial Equipment',
  'Agriculture Equipment',
  'Collectibles',
  'Beauty Products',
  'Accessories',
  'Business Equipment',
  'Other Legal Products',
];

export const SERVICE_CATEGORIES: string[] = [
  'Software & Web Engineering',
  'AC & Appliance Repair',
  'Solar Installation',
  'Architecture & Interior Design',
  'Photography & Video',
  'Auto Inspection (Lahore)',
  'Logistics & Moving',
  'Tutoring & Test Prep',
  'Legal & Tax Filing',
  'Graphic & Brand Design',
];

export const PAKISTANI_CITIES: string[] = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
];

export const LAHORE_AREAS: string[] = [
  'Gulberg II / III',
  'DHA Phase 5 / 6',
  'Model Town',
  'Johar Town',
  'Bahria Town',
  'Cavalry Ground',
  'Wapda Town',
  'Mall Road',
  'Hafeez Centre',
  'Garden Town',
];

export const POLICY_PAGES: { id: string; title: string; summary: string; sections: { heading: string; text: string }[] }[] = [
  {
    id: 'about',
    title: 'About Us',
    summary: 'BazarPk is a Lahore-first Pakistani commerce platform uniting verified products, professional services, and live auctions.',
    sections: [
      { heading: 'Our Mission', text: 'We build transparent, fraud-resistant digital trade for Pakistan—starting in Lahore with plans to expand systematically across Karachi, Islamabad, Rawalpindi, Faisalabad, Multan, and beyond.' },
      { heading: 'Built for Local Trust', text: 'Every order supports clear tracking, verified seller profiles, internal moderated chat, and structured dispute resolution aligned with Pakistani consumer protection principles.' },
    ],
  },
  {
    id: 'contact',
    title: 'Contact Us',
    summary: 'Reach our Lahore headquarters, verification desk, or trust and safety team.',
    sections: [
      { heading: 'Lahore Operations Office', text: 'Main Boulevard, Gulberg III, Lahore, Punjab, Pakistan. Support hours: Monday – Saturday, 9:00 AM – 8:00 PM PKT.' },
      { heading: 'Official Channels', text: 'Use the in-platform Report & Support workflow inside your Buyer or Seller Dashboard so every ticket receives a tracked reference ID.' },
    ],
  },
  {
    id: 'terms',
    title: 'Terms and Conditions',
    summary: 'Rules governing account registration, listings, transactions, and platform use in Pakistan.',
    sections: [
      { heading: 'Eligibility', text: 'Users must be legally capable of forming binding contracts under the Contract Act, 1872 of Pakistan and provide accurate identity information when requesting Seller KYC verification.' },
      { heading: 'Platform Integrity', text: 'Users agree not to bypass platform safeguards, impersonate others, manipulate auction bids, or list prohibited items.' },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy Policy',
    summary: 'How BazarPk protects personal details, isolates KYC documents, and limits data collection.',
    sections: [
      { heading: 'Data Minimization & Isolation', text: 'Public seller profiles display only city, display name, and aggregate ratings. Personal email, phone numbers, addresses, and masked CNIC metadata are isolated inside restricted owner/admin-only storage.' },
      { heading: 'Zero Public Exposure of CNIC', text: 'BazarPk never publishes CNIC numbers or identity documents. Authorized verification happens only through licensed providers with encrypted, access-controlled records.' },
    ],
  },
  {
    id: 'buyer-protection',
    title: 'Buyer Protection Policy',
    summary: 'Clear safeguards for online courier purchases and local Lahore handovers.',
    sections: [
      { heading: 'Protected Online Flow', text: 'Eligible courier orders follow a structured confirmation cycle: payment confirmation via an authorized provider, dispatch with courier tracking and receipt upload, buyer delivery inspection, and dispute hold if anything is wrong.' },
      { heading: 'Important Custody Notice', text: 'Online escrow settlement is routed exclusively through licensed payment/escrow partners once merchant credentials and regulatory approvals are active. BazarPk does not hold unauthorized customer deposits.' },
    ],
  },
  {
    id: 'seller-policy',
    title: 'Seller Policy',
    summary: 'Listing accuracy, dispatch timelines, fee transparency, and wallet withdrawal guidelines.',
    sections: [
      { heading: 'Accurate Listings', text: 'Sellers must disclose exact condition (New, Used, Refurbished), real photos uploaded through the platform, and transparent pricing in PKR.' },
      { heading: 'Dispatch & Receipts', text: 'Courier orders require valid tracking numbers and clear shipment receipts uploaded through the Seller Dashboard before delivery confirmation.' },
    ],
  },
  {
    id: 'refund-policy',
    title: 'Refund Policy',
    summary: 'Eligibility, inspection windows, and dispute-based refunds.',
    sections: [
      { heading: 'When Refunds Apply', text: 'Buyers may open a dispute before confirming delivery if an item is materially misrepresented, damaged in transit, counterfeit, or not delivered.' },
      { heading: 'Review Process', text: 'Disputes halt automatic fund release while Support Managers review uploaded courier receipts, chat logs, and buyer evidence.' },
    ],
  },
  {
    id: 'auction-rules',
    title: 'Auction Rules',
    summary: 'Binding bid rules, anti-shill protections, and winner settlement.',
    sections: [
      { heading: 'Server-Validated Bids', text: 'All bids must exceed the current highest bid (minimum increment PKR 100) and are checked on the server to reject lower, expired, or invalid bids.' },
      { heading: 'No Self-Bidding', text: 'Sellers are strictly blocked from bidding on their own listings. Violations result in immediate listing removal and moderation review.' },
    ],
  },
  {
    id: 'payment-policy',
    title: 'Payment Policy',
    summary: 'Supported Pakistani methods, configurable wallet top-up fees (1%–2%), and receipts.',
    sections: [
      { heading: 'Payment Methods', text: 'BazarPk supports configuration for JazzCash, Easypaisa, Bank Transfer, Approved Card Payments, and Lahore Local Cash on Delivery (COD). Live digital processing requires approved merchant credentials.' },
      { heading: 'Transparent Fee Disclosure', text: 'All service fees (1%–2% configurable on eligible wallet top-ups) and marketplace commissions are shown upfront before confirmation, with downloadable receipts.' },
    ],
  },
  {
    id: 'shipping-policy',
    title: 'Shipping Policy',
    summary: 'Courier options, fee estimation, failed deliveries, and Lahore local meetups.',
    sections: [
      { heading: 'Courier Partners', text: 'Calculated quotes support TCS Express, Leopards Courier, Trax Logistics, and Lahore Verified Local Rider/Meetup options. Live API tracking attaches once partner API keys are configured.' },
      { heading: 'Lahore Safety Instructions', text: 'For in-person cash transactions in Lahore, meet inside well-lit public commercial hubs, verify serial numbers/PTA status before paying, and confirm completion inside the order screen.' },
    ],
  },
  {
    id: 'prohibited',
    title: 'Prohibited Products Policy',
    summary: 'Items banned under Pakistani law and BazarPk safety standards.',
    sections: [
      { heading: 'Strictly Prohibited', text: 'Weapons, narcotics, stolen or non-lawful property, counterfeit currency/documents, hazardous chemicals, wildlife contraband, and any item illegal under the laws of Pakistan.' },
    ],
  },
  {
    id: 'dispute-resolution',
    title: 'Dispute Resolution',
    summary: 'Step-by-step mediation process when buyers and sellers disagree.',
    sections: [
      { heading: 'Step 1 — Evidence Freeze', text: 'Opening a dispute immediately marks the order as Disputed and stops automatic completion or payout.' },
      { heading: 'Step 2 — Staff Mediation', text: 'A Support Manager or Administrator reviews tracking receipts, internal chat records, and listing specs, issuing a documented ruling logged in the immutable audit trail.' },
    ],
  },
  {
    id: 'community',
    title: 'Community Guidelines',
    summary: 'Respectful communication, chat moderation standards, and fair appeal rights.',
    sections: [
      { heading: 'Off-Platform Protection', text: 'Do not share phone numbers, WhatsApp links, IBANs, or external URLs in platform chat. Automated moderation warns or restricts flagged content to protect both parties from scams.' },
      { heading: 'Appeal Mechanism', text: 'Uncertain detections are never punished automatically. Users may submit an appeal directly from any moderation incident for human review.' },
    ],
  },
];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Administrator',
  admin: 'Administrator',
  finance_manager: 'Finance Manager',
  support_manager: 'Support Manager',
  moderator: 'Moderator',
  verification_officer: 'Verification Officer',
};
