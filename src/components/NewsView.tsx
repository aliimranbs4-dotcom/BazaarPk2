import { Announcement, AppView } from '../types/marketplace';
import { formatDateTime, statusLabel } from '../lib/format';
import { MediaFrame } from './MediaFrame';

interface NewsViewProps {
  announcements: Announcement[];
  onNavigate: (view: AppView) => void;
}

export function NewsView({ announcements, onNavigate }: NewsViewProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="border-b border-stone-200 dark:border-zinc-800 pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-zinc-100">
          News &amp; Announcements
        </h1>
        <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1.5">
          Official platform updates, Eid offers, discounts, maintenance schedules, and security advisories.
        </p>
      </div>

      {announcements.length === 0 ? (
        <p className="py-16 text-center text-sm text-stone-500 dark:text-zinc-400 border border-dashed border-stone-300 dark:border-zinc-800 rounded-xl">
          No announcements published right now.
        </p>
      ) : (
        <div className="space-y-8">
          {announcements.map((ann) => (
            <article
              key={ann.id}
              className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              {ann.imageUrl && (
                <div className="md:col-span-5">
                  <MediaFrame
                    src={ann.imageUrl}
                    alt={ann.title}
                    category={statusLabel(ann.category)}
                    aspectClass="aspect-[16/10] md:h-full md:aspect-auto"
                  />
                </div>
              )}
              <div className={`${ann.imageUrl ? 'md:col-span-7' : 'md:col-span-12'} p-6 sm:p-8 flex flex-col justify-between gap-4`}>
                <div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-400 font-medium mb-2">
                    {statusLabel(ann.category)} · {formatDateTime(ann.createdAt)}
                    {ann.expiresAt ? ` · Valid until ${ann.expiresAt}` : ''}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-zinc-100">
                    {ann.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-zinc-300">
                    {ann.body}
                  </p>
                </div>
                {ann.ctaLabel && (
                  <div>
                    <button
                      type="button"
                      onClick={() => onNavigate((ann.ctaView as AppView) || 'marketplace')}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
                    >
                      {ann.ctaLabel}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
