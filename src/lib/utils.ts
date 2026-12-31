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

export const AUTHOR_IMAGE_URL_MAX_LENGTH = 1000;
export const AUTHOR_IMAGE_DATA_MAX_LENGTH = 250000;
export const AUTHOR_DATA_IMAGE_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const AUTHOR_WEB_IMAGE_PATTERN = /^(https?:\/\/|\/)/i;
const ALLOWED_PORTRAIT_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PORTRAIT_FILE_BYTES = 15 * 1024 * 1024;

export function isDataImageUrl(value: string): boolean {
  return value.startsWith('data:image/');
}

export function isSafeAuthorImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.length <= AUTHOR_IMAGE_URL_MAX_LENGTH && AUTHOR_WEB_IMAGE_PATTERN.test(trimmed)) {
    return true;
  }
  if (
    trimmed.length <= AUTHOR_IMAGE_DATA_MAX_LENGTH &&
    AUTHOR_DATA_IMAGE_PATTERN.test(trimmed)
  ) {
    return true;
  }
  return false;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image file.'));
    img.src = src;
  });
}

function renderCompressedJpeg(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  quality: number
): string {
  const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }
  // Fill with warm paper background so transparent PNGs convert cleanly to JPEG.
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressPortraitImage(
  file: File
): Promise<{ dataUrl: string; approxKb: number }> {
  if (!ALLOWED_PORTRAIT_MIME_TYPES.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  if (file.size > MAX_PORTRAIT_FILE_BYTES) {
    throw new Error('Image file is too large. Please select a photo under 15 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('Selected file does not contain valid image dimensions.');
    }

    const attempts: Array<[number, number, number]> = [
      [640, 854, 0.82],
      [640, 854, 0.72],
      [560, 746, 0.68],
      [480, 640, 0.62],
      [420, 560, 0.55],
    ];

    for (const [maxW, maxH, quality] of attempts) {
      const dataUrl = renderCompressedJpeg(img, maxW, maxH, quality);
      if (dataUrl.length <= AUTHOR_IMAGE_DATA_MAX_LENGTH && AUTHOR_DATA_IMAGE_PATTERN.test(dataUrl)) {
        const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
        return { dataUrl, approxKb: Math.max(1, Math.round(approxBytes / 1024)) };
      }
    }

    throw new Error('Unable to compress this image small enough. Please try a simpler photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

