import { POLICY_PAGES } from '../types/marketplace';

interface PoliciesViewProps {
  selectedPolicyId: string;
  onSelectPolicy: (id: string) => void;
}

export function PoliciesView({ selectedPolicyId, onSelectPolicy }: PoliciesViewProps) {
  const active = POLICY_PAGES.find((p) => p.id === selectedPolicyId) || POLICY_PAGES[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-4 space-y-1 lg:sticky lg:top-24">
          <p className="px-3 pb-2 mb-2 border-b border-stone-200 dark:border-zinc-800 text-xs font-semibold text-stone-600 dark:text-zinc-400">
            Company &amp; Legal Policies
          </p>
          {POLICY_PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPolicy(p.id)}
              className={`w-full text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                active.id === p.id
                  ? 'bg-emerald-800 text-white'
                  : 'text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
              }`}
            >
              {p.title}
            </button>
          ))}
        </aside>

        <article className="lg:col-span-9 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-8 sm:p-10 space-y-6">
          <div className="border-b border-stone-200 dark:border-zinc-800 pb-6">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-zinc-100">
              {active.title}
            </h1>
            <p className="text-sm text-stone-600 dark:text-zinc-400 mt-2">{active.summary}</p>
          </div>

          <div className="space-y-6 max-w-2xl">
            {active.sections.map((sec) => (
              <section key={sec.heading} className="space-y-2">
                <h2 className="text-lg font-semibold text-stone-900 dark:text-zinc-100">
                  {sec.heading}
                </h2>
                <p className="text-sm leading-relaxed text-stone-600 dark:text-zinc-300">
                  {sec.text}
                </p>
              </section>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
