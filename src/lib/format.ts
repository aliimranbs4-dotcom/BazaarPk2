export function formatPkr(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return 'PKR 0';
  return `PKR ${Math.round(num).toLocaleString('en-PK')}`;
}

export function formatShortDate(value: unknown): string {
  const date = toDate(value);
  if (!date) return 'Just now';
  return date.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: unknown): string {
  const date = toDate(value);
  if (!date) return 'Just now';
  return date.toLocaleString('en-PK', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const sec = Number((value as { seconds: number }).seconds);
    return Number.isFinite(sec) ? new Date(sec * 1000) : null;
  }
  return null;
}

export function formatCountdown(endsAtIso: string | undefined, nowMs: number): { label: string; ended: boolean } {
  if (!endsAtIso) return { label: '—', ended: true };
  const target = Date.parse(endsAtIso);
  if (!Number.isFinite(target)) return { label: '—', ended: true };
  const diff = target - nowMs;
  if (diff <= 0) return { label: 'Ended', ended: true };
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return { label: `${days}d ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`, ended: false };
  return {
    label: `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    ended: false,
  };
}

export function safeImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (
    url.startsWith('https://') ||
    url.startsWith('/uploads/') ||
    url.startsWith('/src/assets/images/')
  ) {
    return url;
  }
  return '';
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function statusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export function downloadTextReceipt(filename: string, title: string, lines: [string, string][]) {
  const body = [
    '========================================',
    '  BAZARPK OFFICIAL TRANSACTION RECEIPT',
    '========================================',
    title,
    `Generated: ${new Date().toLocaleString('en-PK')}`,
    '----------------------------------------',
    ...lines.map(([k, v]) => `${k.padEnd(22, ' ')}: ${v}`),
    '----------------------------------------',
    'Note: Digital payment custody and escrow',
    'settlement require licensed partner APIs.',
    'Keep this receipt for dispute reference.',
  ].join('\n');

  const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
