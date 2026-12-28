export const BRAND_NAME = 'StayDesk';
export const BRAND_TAGLINE = 'Smart PG & Co-Living OS';
export const BRAND_SHORT = 'SD';
export const DEFAULT_CURRENCY = '₹';
export const DEFAULT_TIMEZONE = import.meta.env.VITE_PG_TIMEZONE || 'Asia/Kolkata';

export const formatCurrency = (amount, currency = DEFAULT_CURRENCY) => {
  const value = Number(amount);
  const safe = Number.isFinite(value) ? value : 0;
  return `${currency}${safe.toLocaleString('en-IN', {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  })}`;
};

export const formatDate = (value, options = {}) => {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    timeZone: DEFAULT_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  });
};

export const formatTime = (value, options = {}) => {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    timeZone: DEFAULT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  });
};

export const formatRelativeTime = (value) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(date);
};

export const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const AVATAR_TONES = [
  'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300',
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300',
  'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-stone-200 text-stone-800 dark:bg-stone-600/30 dark:text-stone-200',
  'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
];

export const getAvatarTone = (seed = '') => {
  let hash = 0;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
};
