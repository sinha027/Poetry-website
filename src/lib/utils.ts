import type { Timestamp } from 'firebase/firestore';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const SLUG_PATTERN = /^[a-z0-9-]{2,160}$/;
export const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{2,40}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const BOOTSTRAP_ADMIN_EMAIL = 'viveksinha8961@gmail.com';

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 2) return cleaned;
  const suffix = Date.now().toString(36);
  return cleaned.length === 1 ? `${cleaned}-${suffix}` : `verse-${suffix}`;
}

export function sanitizeUsername(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 36);
  return cleaned.length >= 2 ? cleaned : `reader_${Math.random().toString(36).slice(2, 7)}`;
}

export function truncateString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function estimateReadingTime(content: string): string {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 130));
  return `${minutes} min read`;
}

export function formatEditorialDate(dateStr?: string | Timestamp | null): string {
  if (!dateStr) return 'Recently published';
  let date: Date;
  if (typeof dateStr === 'string') {
    date = new Date(dateStr);
  } else if (typeof dateStr === 'object' && 'toDate' in dateStr && typeof dateStr.toDate === 'function') {
    date = dateStr.toDate();
  } else {
    return 'Recently published';
  }
  if (Number.isNaN(date.getTime())) return 'Recently published';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function timestampToIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function getPermanentPoemUrl(slug: string): string {
  if (typeof window === 'undefined') return `/poem/${slug}`;
  return `${window.location.origin}/poem/${slug}`;
}

export function updateDocumentMeta(meta: {
  title: string;
  description: string;
  path?: string;
}) {
  if (typeof document === 'undefined') return;
  document.title = meta.title;

  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', meta.description);
  setMeta('meta[property="og:title"]', meta.title);
  setMeta('meta[property="og:description"]', meta.description);
  setMeta('meta[name="twitter:title"]', meta.title);
  setMeta('meta[name="twitter:description"]', meta.description);

  const canonicalUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${meta.path ?? window.location.pathname}`
      : '';
  let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;
}

export function getAuthorInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function extractFirstLines(content: string, lineCount = 4): string {
  const lines = content
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, idx, arr) => l.length > 0 || (idx > 0 && arr[idx - 1].length > 0));
  return lines.slice(0, lineCount).join('\n');
}
