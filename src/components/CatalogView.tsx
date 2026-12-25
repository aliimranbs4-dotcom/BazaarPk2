import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import {
  CategoryItem,
  Listing,
  PAKISTANI_CITIES,
  PRODUCT_CATEGORIES,
  SERVICE_CATEGORIES,
} from '../types/marketplace';
import { ListingCard } from './ListingCard';

interface CatalogViewProps {
  mode: 'marketplace' | 'auctions' | 'services';
  listings: Listing[];
  categories: CategoryItem[];
  nowMs: number;
  searchQuery: string;
  selectedCity: string;
  selectedCategory: string;
  wishlistIds: Set<string>;
  onSearchChange: (q: string) => void;
  onCityChange: (city: string) => void;
  onCategoryChange: (cat: string) => void;
  onOpenListing: (listing: Listing) => void;
  onToggleWishlist: (listing: Listing) => void;
}

export function CatalogView({
  mode,
  listings,
  categories: cmsCategories,
  nowMs,
  searchQuery,
  selectedCity,
  selectedCategory,
  wishlistIds,
  onSearchChange,
  onCityChange,
  onCategoryChange,
  onOpenListing,
  onToggleWishlist,
}: CatalogViewProps) {
  const [condition, setCondition] = useState<'all' | 'new' | 'used' | 'refurbished'>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState('All');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');

  const categoryItems = useMemo(() => {
    const type = mode === 'services' ? 'service' : 'product';
    const activeCms = cmsCategories.filter((c) => c.active && c.listingType === type);
    if (activeCms.length > 0) return activeCms;
    const list = type === 'service' ? SERVICE_CATEGORIES : PRODUCT_CATEGORIES;
    return list.map((name, i) => ({
      id: `def-${type}-${i}`,
      name,
      listingType: type as 'product' | 'service',
      subcategories: [] as string[],
      sortOrder: i,
      active: true,
    }));
  }, [cmsCategories, mode]);

  const subcategoryOptions = useMemo(() => {
    if (selectedCategory === 'All') return [];
    return categoryItems.find((c) => c.name === selectedCategory)?.subcategories || [];
  }, [categoryItems, selectedCategory]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const maxP = Number(maxPrice) > 0 ? Number(maxPrice) : Infinity;

    return listings
      .filter((item) => {
        if (['removed', 'paused', 'draft', 'pending_review', 'rejected'].includes(item.status)) return false;
        if (mode === 'auctions' && !item.isAuction) return false;
        if (mode === 'services' && item.listingType !== 'service') return false;
        if (mode === 'marketplace' && item.listingType === 'service') return false;
        if (selectedCity !== 'All Pakistan' && item.city !== selectedCity) return false;
        if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
        if (selectedSubcategory !== 'All' && item.subcategory !== selectedSubcategory) return false;
        if (mode !== 'services' && condition !== 'all' && item.condition !== condition) return false;
        const effectivePrice = item.isAuction ? item.currentBidPkr || item.startingBidPkr || item.pricePkr : item.pricePkr;
        if (effectivePrice > maxP) return false;
        if (q) {
          const hay = `${item.title} ${item.category} ${item.subcategory || ''} ${item.description} ${item.city} ${item.sellerName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = a.isAuction ? a.currentBidPkr || a.startingBidPkr || a.pricePkr : a.pricePkr;
        const pb = b.isAuction ? b.currentBidPkr || b.startingBidPkr || b.pricePkr : b.pricePkr;
        if (sortBy === 'price_asc') return pa - pb;
        if (sortBy === 'price_desc') return pb - pa;
        return 0;
      });
  }, [listings, mode, searchQuery, selectedCity, selectedCategory, selectedSubcategory, condition, maxPrice, sortBy]);

  const titleMap = {
    marketplace: 'Product Marketplace',
    auctions: 'Live Auctions',
    services: 'Services Marketplace',
  };

  const subtitleMap = {
    marketplace: 'Explore verified new, used, and refurbished listings across 20 A-to-Z categories.',
    auctions: 'Bid transparently with live countdowns and server-side validation.',
    services: 'Book engineering, repair, solar, inspection, and professional services in Pakistan.',
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-zinc-100">
            {titleMap[mode]}
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1.5">
            {subtitleMap[mode]}
          </p>
        </div>
        <p className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums shrink-0">
          {filtered.length} result{filtered.length === 1 ? '' : 's'}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
        <div className="md:col-span-4 flex items-center gap-2 px-3 py-2 border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-950">
          <Search className="w-4 h-4 text-stone-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search listings..."
            className="w-full bg-transparent text-sm text-stone-900 dark:text-zinc-100 focus:outline-none"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => {
            onCategoryChange(e.target.value);
            setSelectedSubcategory('All');
          }}
          className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-950 text-stone-800 dark:text-zinc-200"
        >
          <option value="All">All Categories</option>
          {categoryItems.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        {subcategoryOptions.length > 0 && (
          <select
            value={selectedSubcategory}
            onChange={(e) => setSelectedSubcategory(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-950 text-stone-800 dark:text-zinc-200"
          >
            <option value="All">All Subcategories</option>
            {subcategoryOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}

        <select
          value={selectedCity}
          onChange={(e) => onCityChange(e.target.value)}
          className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-950 text-stone-800 dark:text-zinc-200"
        >
          <option value="All Pakistan">All Pakistan</option>
          {PAKISTANI_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {mode !== 'services' && (
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value as typeof condition)}
            className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-950 text-stone-800 dark:text-zinc-200"
          >
            <option value="all">Any Condition</option>
            <option value="new">New</option>
            <option value="used">Used</option>
            <option value="refurbished">Refurbished</option>
          </select>
        )}

        <input
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="Max PKR"
          className="md:col-span-1 px-3 py-2 text-sm border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 font-mono tabular-nums"
        />

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="Sort listings"
          className={`${mode === 'services' ? 'md:col-span-3' : 'md:col-span-1'} px-3 py-2 text-sm border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-950 text-stone-800 dark:text-zinc-200`}
        >
          <option value="newest">Recent</option>
          <option value="price_asc">Low → High</option>
          <option value="price_desc">High → Low</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
          <SlidersHorizontal className="w-8 h-8 mx-auto text-stone-400 mb-3" />
          <h2 className="text-lg font-semibold text-stone-900 dark:text-zinc-100">
            No matching listings found
          </h2>
          <p className="text-sm text-stone-500 dark:text-zinc-400 mt-1 mb-5">
            Try clearing your filters or selecting All Pakistan.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onCategoryChange('All');
              setSelectedSubcategory('All');
              onCityChange('All Pakistan');
              setCondition('all');
              setMaxPrice('');
            }}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-900"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {filtered.map((item) => (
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
      )}
    </div>
  );
}
