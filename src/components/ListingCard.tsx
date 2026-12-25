import { Heart } from 'lucide-react';
import { Listing } from '../types/marketplace';
import { formatCountdown, formatPkr } from '../lib/format';
import { MediaFrame } from './MediaFrame';

interface ListingCardProps {
  listing: Listing;
  nowMs: number;
  wishlisted?: boolean;
  onOpen: (listing: Listing) => void;
  onToggleWishlist?: (listing: Listing) => void;
}

export function ListingCard({
  listing,
  nowMs,
  wishlisted = false,
  onOpen,
  onToggleWishlist,
}: ListingCardProps) {
  const countdown = listing.isAuction ? formatCountdown(listing.auctionEndsAt, nowMs) : null;
  const priceDisplay = listing.isAuction
    ? listing.currentBidPkr && listing.currentBidPkr > 0
      ? listing.currentBidPkr
      : listing.startingBidPkr || listing.pricePkr
    : listing.pricePkr;

  return (
    <article
      className="group bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm"
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => onOpen(listing)}
          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <MediaFrame
            src={listing.imageUrls[0]}
            alt={listing.title}
            category={listing.category}
            aspectClass="aspect-[4/3]"
          />
        </button>

        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(listing);
            }}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-stone-200/80 dark:border-zinc-700/80 flex items-center justify-center text-stone-700 dark:text-zinc-200 hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors"
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-emerald-700 text-emerald-700 dark:fill-emerald-400 dark:text-emerald-400' : ''}`} />
          </button>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2">
        <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-zinc-400 truncate">
          <span className="truncate">{listing.category}</span>
          <span aria-hidden="true">·</span>
          <span>{listing.city}</span>
          {listing.sellerVerified && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-800 dark:text-emerald-400 font-medium">Verified</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpen(listing)}
          className="text-left text-[15px] leading-snug font-semibold text-stone-900 dark:text-zinc-100 hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors line-clamp-2 min-h-[2.6rem]"
        >
          {listing.title}
        </button>

        <div className="mt-auto pt-3 border-t border-stone-100 dark:border-zinc-800/80 flex items-baseline justify-between gap-2">
          <div>
            <p className="font-mono text-sm font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">
              {formatPkr(priceDisplay)}
            </p>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              {listing.isAuction
                ? `${listing.bidCount} bid${listing.bidCount === 1 ? '' : 's'}`
                : listing.condition === 'service'
                ? 'Service starting price'
                : listing.condition.charAt(0).toUpperCase() + listing.condition.slice(1)}
            </p>
          </div>

          {listing.isAuction && countdown ? (
            <span className="font-mono text-xs text-emerald-800 dark:text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
              {countdown.label}
            </span>
          ) : (
            <span className="text-xs text-stone-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
              {listing.negotiable ? 'Negotiable' : 'Fixed price'}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
