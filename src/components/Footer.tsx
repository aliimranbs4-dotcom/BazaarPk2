import { AppView, POLICY_PAGES } from '../types/marketplace';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onOpenPolicy: (policyId: string) => void;
}

export function Footer({ onNavigate, onOpenPolicy }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
        <div className="space-y-3">
          <p className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
            BazarPk
          </p>
          <p className="text-xs leading-relaxed text-stone-500 dark:text-zinc-400 max-w-xs">
            Pakistan’s trusted marketplace for products, services, and live auctions — launching first in Lahore with expansion nationwide.
          </p>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-stone-900 dark:text-zinc-100">Platform</p>
          <ul className="space-y-2 text-xs text-stone-600 dark:text-zinc-400">
            <li><button type="button" onClick={() => onNavigate('marketplace')} className="hover:text-emerald-800 dark:hover:text-emerald-400">Product Marketplace</button></li>
            <li><button type="button" onClick={() => onNavigate('auctions')} className="hover:text-emerald-800 dark:hover:text-emerald-400">Live Auctions</button></li>
            <li><button type="button" onClick={() => onNavigate('services')} className="hover:text-emerald-800 dark:hover:text-emerald-400">Services Marketplace</button></li>
            <li><button type="button" onClick={() => onNavigate('seller')} className="hover:text-emerald-800 dark:hover:text-emerald-400">Seller Dashboard</button></li>
            <li><button type="button" onClick={() => onNavigate('buyer')} className="hover:text-emerald-800 dark:hover:text-emerald-400">Buyer Dashboard</button></li>
            <li><button type="button" onClick={() => onNavigate('news')} className="hover:text-emerald-800 dark:hover:text-emerald-400">News &amp; Announcements</button></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-stone-900 dark:text-zinc-100">Policies &amp; Protection</p>
          <ul className="space-y-2 text-xs text-stone-600 dark:text-zinc-400">
            {POLICY_PAGES.slice(0, 7).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onOpenPolicy(p.id)} className="hover:text-emerald-800 dark:hover:text-emerald-400">
                  {p.title}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-stone-900 dark:text-zinc-100">Rules &amp; Compliance</p>
          <ul className="space-y-2 text-xs text-stone-600 dark:text-zinc-400">
            {POLICY_PAGES.slice(7).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onOpenPolicy(p.id)} className="hover:text-emerald-800 dark:hover:text-emerald-400">
                  {p.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-stone-100 dark:border-zinc-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500 dark:text-zinc-400">
          <span>© 2026 BazarPk Marketplace · Gulberg III, Lahore, Pakistan</span>
          <span>All prices in PKR · Responsive web &amp; mobile experience</span>
        </div>
      </div>
    </footer>
  );
}
