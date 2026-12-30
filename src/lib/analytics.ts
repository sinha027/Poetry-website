import {
  flushAnalyticsReadTime,
  recordAnalyticsPoemView,
  recordAnalyticsShare,
  recordAnalyticsSiteVisit,
} from '../services/firestoreService';

const VISITOR_ID_KEY = 'ml_vid_v1';
const VISIT_COUNT_KEY = 'ml_visit_count_v1';
const SESSION_KEY = 'ml_session_v1';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const ACTIVE_IDLE_LIMIT_MS = 60 * 1000;
const FLUSH_INTERVAL_MS = 20 * 1000;
const MAX_DELTA_SECONDS = 300;

interface StoredSession {
  id: string;
  startedAt: number;
  lastActiveAt: number;
  siteVisitRecorded: boolean;
  viewedPoemIds: string[];
  isReturningVisitor: boolean;
}

function safeStorageGet(storage: Storage | null, key: string): string | null {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(storage: Storage | null, key: string, value: string): void {
  try {
    if (storage) storage.setItem(key, value);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function generateOpaqueId(prefix: string): string {
  try {
    const bytes = new Uint8Array(9);
    crypto.getRandomValues(bytes);
    const token = Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
      .join('')
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 14);
    return `${prefix}_${token || Date.now().toString(36)}`;
  } catch {
    const fallback = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    return `${prefix}_${fallback.replace(/[^a-z0-9]/g, '').slice(0, 14)}`;
  }
}

/**
 * Returns an opaque, privacy-conscious visitor identifier stored locally.
 * Contains zero PII (no name, email, IP address, or browser fingerprint).
 */
export function getOrCreateVisitorId(): string {
  const existing = safeStorageGet(typeof window !== 'undefined' ? window.localStorage : null, VISITOR_ID_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return existing;
  }
  const fresh = generateOpaqueId('vis');
  safeStorageSet(typeof window !== 'undefined' ? window.localStorage : null, VISITOR_ID_KEY, fresh);
  return fresh;
}

function readLocalVisitCount(): number {
  const raw = safeStorageGet(typeof window !== 'undefined' ? window.localStorage : null, VISIT_COUNT_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function readOrCreateSession(): { session: StoredSession; isNewSession: boolean } {
  const now = Date.now();
  const raw = safeStorageGet(typeof window !== 'undefined' ? window.sessionStorage : null, SESSION_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (
        parsed &&
        typeof parsed.id === 'string' &&
        typeof parsed.lastActiveAt === 'number' &&
        now - parsed.lastActiveAt < SESSION_TIMEOUT_MS
      ) {
        const session: StoredSession = {
          id: parsed.id,
          startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : now,
          lastActiveAt: now,
          siteVisitRecorded: Boolean(parsed.siteVisitRecorded),
          viewedPoemIds: Array.isArray(parsed.viewedPoemIds)
            ? parsed.viewedPoemIds.filter((v): v is string => typeof v === 'string')
            : [],
          isReturningVisitor: Boolean(parsed.isReturningVisitor),
        };
        safeStorageSet(
          typeof window !== 'undefined' ? window.sessionStorage : null,
          SESSION_KEY,
          JSON.stringify(session)
        );
        return { session, isNewSession: false };
      }
    } catch {
      // Malformed session entry — fall through to fresh session
    }
  }

  const prevCount = readLocalVisitCount();
  const nextCount = prevCount + 1;
  safeStorageSet(
    typeof window !== 'undefined' ? window.localStorage : null,
    VISIT_COUNT_KEY,
    String(nextCount)
  );

  const fresh: StoredSession = {
    id: generateOpaqueId('ses'),
    startedAt: now,
    lastActiveAt: now,
    siteVisitRecorded: false,
    viewedPoemIds: [],
    isReturningVisitor: prevCount >= 1,
  };
  safeStorageSet(
    typeof window !== 'undefined' ? window.sessionStorage : null,
    SESSION_KEY,
    JSON.stringify(fresh)
  );
  return { session: fresh, isNewSession: true };
}

function saveSession(session: StoredSession): void {
  safeStorageSet(
    typeof window !== 'undefined' ? window.sessionStorage : null,
    SESSION_KEY,
    JSON.stringify(session)
  );
}

export function getTodayDayKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isSharedArrival(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const src = (params.get('source') || '').toLowerCase();
    if (src === 'share' || src === 'postcard' || params.get('shared') === '1') {
      return true;
    }
    return window.location.pathname.startsWith('/poem/');
  } catch {
    return false;
  }
}

export function formatDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const remSecs = secs % 60;
  if (mins < 60) {
    return remSecs > 0 ? `${mins}m ${String(remSecs).padStart(2, '0')}s` : `${mins}m`;
  }
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${String(remMins).padStart(2, '0')}m`;
}

export function formatShortVisitorId(visitorId: string): string {
  const suffix = visitorId.slice(-4).toUpperCase();
  return `Visitor #${suffix}`;
}

let sessionSiteVisitPromise: Promise<void> | null = null;

/**
 * Records a website visit once per active reader session (30-min idle window).
 * Author/admin studio visits should be skipped by the caller so traffic reflects real readers.
 */
export function recordSiteVisitOncePerSession(options: {
  isAuthenticatedReader: boolean;
}): void {
  if (typeof window === 'undefined') return;
  const visitorId = getOrCreateVisitorId();
  const { session, isNewSession } = readOrCreateSession();
  if (session.siteVisitRecorded) return;
  if (sessionSiteVisitPromise) return;

  session.siteVisitRecorded = true;
  saveSession(session);

  sessionSiteVisitPromise = recordAnalyticsSiteVisit({
    visitorId,
    dayKey: getTodayDayKey(),
    isNewSession,
    isReturningVisitor: session.isReturningVisitor,
    isAuthenticatedReader: options.isAuthenticatedReader,
  })
    .catch(() => {
      // Non-blocking analytics failure must never interrupt reading
    })
    .finally(() => {
      sessionSiteVisitPromise = null;
    });
}

/**
 * Records a poem view for both guest and authenticated readers using strictly
 * additive analytics collections. Never touches legacy poem content or requires login.
 */
export function trackPoemViewEvent(options: {
  poemId: string;
  isDemo?: boolean;
  status?: string;
  isAuthenticatedReader: boolean;
}): void {
  if (typeof window === 'undefined') return;
  if (options.isDemo || options.status === 'draft' || options.status === 'unpublished') return;
  if (!options.poemId) return;

  const visitorId = getOrCreateVisitorId();
  const { session } = readOrCreateSession();
  const alreadyViewed = session.viewedPoemIds.includes(options.poemId);
  if (!alreadyViewed) {
    session.viewedPoemIds = [...session.viewedPoemIds, options.poemId].slice(-100);
    saveSession(session);
  }

  recordAnalyticsPoemView({
    visitorId,
    poemId: options.poemId,
    dayKey: getTodayDayKey(),
    isNewPoemViewThisSession: !alreadyViewed,
    isReturningVisitor: session.isReturningVisitor,
    isSharedArrival: isSharedArrival(),
    isAuthenticatedReader: options.isAuthenticatedReader,
  }).catch(() => {
    // Non-blocking analytics write
  });
}

export function trackShareEvent(): void {
  if (typeof window === 'undefined') return;
  recordAnalyticsShare(getTodayDayKey()).catch(() => {
    // Non-blocking share analytics write
  });
}

/**
 * Starts counting active reading seconds for a visible poem.
 * Only accrues seconds when the tab is visible and the reader interacted within the last 60s.
 * Flushes deltas (clamped to 1..300s) every 20s and on visibility change / pagehide / cleanup.
 */
export function startPoemReadingTracker(options: {
  poemId: string;
  isAuthenticatedReader: boolean;
  isDemo?: boolean;
  status?: string;
}): () => void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !options.poemId ||
    options.isDemo ||
    (options.status && options.status !== 'published')
  ) {
    return () => {};
  }

  const visitorId = getOrCreateVisitorId();
  let lastInteractionAt = Date.now();
  let pendingSeconds = 0;
  let lastTickAt = Date.now();
  let stopped = false;

  const markActivity = () => {
    lastInteractionAt = Date.now();
  };

  const accumulateTick = () => {
    const now = Date.now();
    const elapsedSec = Math.floor((now - lastTickAt) / 1000);
    if (elapsedSec <= 0) return;
    lastTickAt = now;

    const isVisible = document.visibilityState === 'visible';
    const isRecentlyActive = now - lastInteractionAt <= ACTIVE_IDLE_LIMIT_MS;
    if (isVisible && isRecentlyActive) {
      pendingSeconds += Math.min(elapsedSec, 5);
    }
  };

  const flush = () => {
    accumulateTick();
    if (pendingSeconds < 2) return;
    const toSend = Math.min(MAX_DELTA_SECONDS, Math.floor(pendingSeconds));
    if (toSend <= 0) return;
    pendingSeconds -= toSend;

    flushAnalyticsReadTime({
      visitorId,
      poemId: options.poemId,
      dayKey: getTodayDayKey(),
      deltaSeconds: toSend,
      isAuthenticatedReader: options.isAuthenticatedReader,
    }).catch(() => {
      // Non-blocking reading-time flush
    });
  };

  const tickTimer = window.setInterval(accumulateTick, 1000);
  const flushTimer = window.setInterval(flush, FLUSH_INTERVAL_MS);

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      flush();
    } else {
      lastTickAt = Date.now();
      markActivity();
    }
  };

  const onPageHide = () => {
    flush();
  };

  const activityEvents: (keyof WindowEventMap)[] = [
    'scroll',
    'mousemove',
    'keydown',
    'touchstart',
    'pointerdown',
  ];
  activityEvents.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(tickTimer);
    window.clearInterval(flushTimer);
    activityEvents.forEach((ev) => window.removeEventListener(ev, markActivity));
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    flush();
  };
}
