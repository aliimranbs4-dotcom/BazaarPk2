import { ArrowRight, Search } from 'lucide-react';
import { AppView, Listing, PAKISTANI_CITIES } from '../types/marketplace';
import { HERO_IMAGE } from '../data/seedData';
import { ListingCard } from './ListingCard';
import { MediaFrame } from './MediaFrame';

interface HomeViewProps {
  listings: Listing[];
  nowMs: number;
  searchQuery: string;
  selectedCity: string;
  wishlistIds: Set<string>;
  isPreviewData: boolean;
  onSearchChange: (q: string) => void;
  onCityChange: (city: string) => void;
  onSearchSubmit: () => void;
  onNavigate: (view: AppView) => void;
  onSelectCategory: (cat: string, type?: 'product' | 'service') => void;
  onOpenListing: (listing: Listing) => void;
  onToggleWishlist: (listing: Listing) => void;
}

export function HomeView({
  listings,
  nowMs,
  searchQuery,
  selectedCity,
  wishlistIds,
  isPreviewData,
  onSearchChange,
  onCityChange,
  onSearchSubmit,
  onNavigate,
  onSelectCategory,
  onOpenListing,
  onToggleWishlist,
}: HomeViewProps) {
  const products = listings.filter((l) => l.listingType === 'product' && !l.isAuction).slice(0, 3);
  const auctions = listings.filter((l) => l.isAuction).slice(0, 3);
  const services = listings.filter((l) => l.listingType === 'service').slice(0, 3);

  const quickCategories = [
    'Mobile Phones',
    'Computers & Laptops',
    'Cars & Vehicles',
    'Watches',
    'Shoes',
    'Property & Real Estate',
  ];

  return (
    <div className="space-y-16 lg:space-y-24 pb-20">
      {/* Section 1: Storefront Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 lg:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-2 lg:py-8">
            <p className="text-xs font-medium text-emerald-800 dark:text-emerald-400 tracking-wide mb-4">
              Launching first in Lahore · Expanding across Pakistan
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] leading-[1.08] font-semibold tracking-tight text-stone-900 dark:text-zinc-100 max-w-xl">
              Buy, sell, and auction with verified local trust.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-stone-600 dark:text-zinc-400 max-w-lg">
              Pakistan’s marketplace for legal products, vetted services, and server-validated live auctions — protected by moderated internal chat and transparent courier tracking.
            </p>

            {/* Primary Search & City Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit();
              }}
              className="mt-8 flex flex-col sm:flex-row gap-2 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-2 shadow-sm"
            >
              <div className="flex items-center gap-2 flex-1 px-3 min-h-[44px]">
                <Search className="w-4 h-4 text-stone-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search phones, laptops, cars, watches, or services..."
                  className="w-full bg-transparent text-sm text-stone-900 dark:text-zinc-100 placeholder:text-stone-400 focus:outline-none"
                />
              </div>
              <select
                value={selectedCity}
                onChange={(e) => onCityChange(e.target.value)}
                aria-label="Filter by city"
                className="px-3 py-2.5 text-sm bg-stone-50 dark:bg-zinc-800 text-stone-800 dark:text-zinc-200 rounded-lg border border-stone-200 dark:border-zinc-700 focus:outline-none min-h-[44px]"
              >
                <option value="All Pakistan">All Pakistan</option>
                {PAKISTANI_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white whitespace-nowrap shrink-0 transition-colors min-h-[44px]"
              >
                Search
              </button>
            </form>

            {/* Quick Category Text Links */}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500 dark:text-zinc-400">
              <span>Popular:</span>
              {quickCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(cat, 'product')}
                  className="hover:text-emerald-800 dark:hover:text-emerald-400 underline-offset-4 hover:underline transition-colors"
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900">
              <MediaFrame
                src={HERO_IMAGE}
                alt="BazarPk Lahore flagship marketplace showroom"
                aspectClass="aspect-[16/10] lg:h-full lg:aspect-auto"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column marketplace pillars row below hero split */}
        <div className="mt-10 pt-8 border-t border-stone-200 dark:border-zinc-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="font-mono text-lg font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">20+</p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">A-to-Z product &amp; service categories</p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">1%–2%</p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">Configurable wallet top-up service fee</p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">PKR</p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">Local Lahore COD &amp; courier quotes</p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">6 Roles</p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">Audited admin &amp; moderation access</p>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Marketplace Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-zinc-100">
              Featured listings in Lahore
            </h2>
            <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
              {isPreviewData
                ? 'Sample launch catalog preview — sign in as administrator to publish directly to your database.'
                : 'Verified sellers offering inspection-ready handovers and courier shipping.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            View all products <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {products.map((item) => (
            <ListingCard
              key={item.id}
              listing={item}
              nowMs={nowMs}
              wishlisted={wishlistIds.has(item.id)}
              onOpen={onOpenListing}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Live Reserve Auctions */}
      <section className="bg-stone-100/80 dark:bg-zinc-900/50 border-y border-stone-200 dark:border-zinc-800 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-zinc-100">
                Live auctions
              </h2>
              <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
                Every bid is checked on the server to block lower amounts, expired entries, and self-bidding.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('auctions')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              Open auction hall <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {auctions.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                nowMs={nowMs}
                wishlisted={wishlistIds.has(item.id)}
                onOpen={onOpenListing}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Services Marketplace & Trust Story */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-zinc-100">
              Services marketplace
            </h2>
            <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
              Hire vetted engineers, solar installers, and Lahore automotive inspectors through protected orders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            Explore services <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {services.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => onOpenListing(srv)}
              className="text-left p-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl hover:border-emerald-700/60 dark:hover:border-emerald-500/60 transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs text-stone-500 dark:text-zinc-400 mb-2">
                  {srv.category} · {srv.city}
                </p>
                <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 leading-snug">
                  {srv.title}
                </h3>
                <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400 line-clamp-2">
                  {srv.description}
                </p>
              </div>
              <div className="pt-4 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-stone-900 dark:text-zinc-100 tabular-nums">
                  From PKR {srv.pricePkr.toLocaleString('en-PK')}
                </span>
                <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                  Book service
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Clean Trust & Onboarding Callout */}
        <div className="mt-16 pt-12 border-t border-stone-200 dark:border-zinc-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-zinc-100">
              Built for honest commerce across Pakistan.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-zinc-400 max-w-2xl">
              Personal CNIC details stay strictly isolated and encrypted — never shown publicly. Internal chat automatically flags off-platform contact sharing, and digital payment custody is strictly reserved for licensed JazzCash, Easypaisa, banking, and escrow partners once merchant approvals are active.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate('seller')}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white transition-colors"
            >
              Open seller dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('policies')}
              className="px-5 py-2.5 text-sm font-medium rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-900 transition-colors"
            >
              Safety &amp; policies
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
