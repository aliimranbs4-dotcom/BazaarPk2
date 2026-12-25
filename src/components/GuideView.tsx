import { useState } from 'react';
import { AppView } from '../types/marketplace';

interface GuideViewProps {
  onNavigate: (view: AppView) => void;
}

const STEPS: { title: string; summary: string; ctaLabel: string; ctaView: AppView }[] = [
  {
    title: '01. Create & Verify Your Account',
    summary: 'Sign in with Google and complete Seller KYC from the Seller Dashboard using your legal name, mobile number, and 13-digit CNIC (stored masked and hashed — never shown publicly).',
    ctaLabel: 'Open Seller KYC',
    ctaView: 'seller',
  },
  {
    title: '02. Buy Products or Book Services',
    summary: 'Search by category, price, or city starting in Lahore. Inspect verified seller history, calculate TCS/Leopards/Trax courier fees, or arrange a safe local Lahore cash handover.',
    ctaLabel: 'Browse Marketplace',
    ctaView: 'marketplace',
  },
  {
    title: '03. Message Safely Inside BazarPk',
    summary: 'Use official platform chat to ask questions or negotiate. Automated moderation blocks phone numbers, WhatsApp links, and external payment URLs to protect both sides from fraud.',
    ctaLabel: 'Open Inbox',
    ctaView: 'messages',
  },
  {
    title: '04. Create or Bid on Live Auctions',
    summary: 'Sellers set a starting bid, reserve price, optional Buy Now price, and timer. Every bid is checked on the server to reject lower amounts, expired entries, and self-bidding.',
    ctaLabel: 'Visit Auctions',
    ctaView: 'auctions',
  },
  {
    title: '05. Payments, Wallet & Receipts',
    summary: 'View configurable 1%–2% wallet top-up fees upfront before confirming. Online JazzCash, Easypaisa, Card, and escrow settlements activate once merchant credentials are connected.',
    ctaLabel: 'View Seller Wallet',
    ctaView: 'seller',
  },
  {
    title: '06. Track Orders, Refunds & Disputes',
    summary: 'Confirm delivery once you inspect your order, download receipts, or open a dispute to pause release so Support Managers can review courier receipts and chat records.',
    ctaLabel: 'Open Buyer Dashboard',
    ctaView: 'buyer',
  },
];

const FAQS = [
  {
    q: 'Is my CNIC number ever visible to buyers or sellers?',
    a: 'No. CNIC numbers are never published publicly. Only a SHA-256 hash and the last 4 digits are saved in isolated owner/admin-only storage.',
  },
  {
    q: 'Why was my chat message blocked or warned?',
    a: 'To protect you from off-platform scams, BazarPk restricts phone numbers, WhatsApp/Telegram links, email addresses, and external payment requests. If flagged unfairly, submit an appeal from your Messages page.',
  },
  {
    q: 'Are online escrow funds held directly by BazarPk right now?',
    a: 'No. Digital payment processing and licensed escrow custody require approved payment-provider credentials (JazzCash, Easypaisa, bank/card partners). In preview mode, you can use order tracking and Lahore local meetup confirmation flows.',
  },
  {
    q: 'Can I bid on my own auction listing?',
    a: 'No. Both our server validation endpoint and database security rules block sellers from bidding on their own listings.',
  },
];

export function GuideView({ onNavigate }: GuideViewProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="border-b border-stone-200 dark:border-zinc-800 pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-zinc-100">
          How BazarPk Works
        </h1>
        <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1.5">
          Step-by-step guidance for buying, selling, auctioning, verifying identity, and resolving disputes in Pakistan.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {STEPS.map((s) => (
          <div
            key={s.title}
            className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-col justify-between gap-4"
          >
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">{s.title}</h2>
              <p className="text-sm text-stone-600 dark:text-zinc-400 leading-relaxed mt-2">{s.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(s.ctaView)}
              className="self-start text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
            >
              {s.ctaLabel} →
            </button>
          </div>
        ))}
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-zinc-100">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-stone-200 dark:divide-zinc-800 border-y border-stone-200 dark:border-zinc-800">
          {FAQS.map((f, idx) => (
            <div key={f.q} className="py-4">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full text-left flex items-center justify-between gap-4 text-sm font-semibold text-stone-900 dark:text-zinc-100"
              >
                <span>{f.q}</span>
                <span className="font-mono text-stone-400">{openFaq === idx ? '−' : '+'}</span>
              </button>
              {openFaq === idx && (
                <p className="mt-2.5 text-sm leading-relaxed text-stone-600 dark:text-zinc-400">
                  {f.a}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
