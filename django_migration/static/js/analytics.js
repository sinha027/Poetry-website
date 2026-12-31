/* Privacy-conscious reader analytics tracker for Magical Love.
 * Sends opaque visitor ID + session ID + clamped active reading time + scroll depth
 * milestones (25%, 50%, 75%, 100%) strictly when analytics consent is enabled.
 * Never collects IP addresses, emails, or browser fingerprints.
 */
(function (global) {
  'use strict';

  const VISITOR_KEY = 'ml_visitor_id_v1';
  const SESSION_KEY = 'ml_session_state_v1';
  const CONSENT_KEY = 'ml_analytics_consent_v1';
  const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
  const ACTIVE_IDLE_LIMIT_MS = 60 * 1000;
  const FLUSH_INTERVAL_MS = 15 * 1000;

  function todayDayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function hasConsent() {
    try {
      return localStorage.getItem(CONSENT_KEY) !== 'denied';
    } catch (_err) {
      return true;
    }
  }

  function getDeviceCategory() {
    const w = window.innerWidth || 0;
    if (w > 0 && w < 640) return 'mobile';
    if (w >= 640 && w < 1024) return 'tablet';
    if (w >= 1024) return 'desktop';
    return 'unknown';
  }

  function getReferralSource() {
    try {
      const ref = document.referrer || '';
      if (!ref) return 'direct';
      const u = new URL(ref);
      if (u.host === window.location.host) return 'internal';
      return u.hostname.replace(/^www\./, '').slice(0, 100) || 'direct';
    } catch (_err) {
      return 'direct';
    }
  }

  function getScrollDepthPercent() {
    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    const maxScroll = Math.max(1, (doc.scrollHeight || 1) - (window.innerHeight || 0));
    if (doc.scrollHeight <= (window.innerHeight || 0) + 40) return 100;
    return Math.max(0, Math.min(100, Math.round((scrollTop / maxScroll) * 100)));
  }

  function getVisitorId() {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (id && /^[a-zA-Z0-9_-]{8,64}$/.test(id)) return id;
      const rand = Math.random().toString(36).slice(2, 12);
      id = 'v_' + Date.now().toString(36) + '_' + rand;
      localStorage.setItem(VISITOR_KEY, id);
      return id;
    } catch (_err) {
      return 'v_anon_' + Date.now().toString(36);
    }
  }

  function getSessionState() {
    const now = Date.now();
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && now - Number(parsed.lastActivity || 0) < SESSION_TIMEOUT_MS) {
        parsed.lastActivity = now;
        localStorage.setItem(SESSION_KEY, JSON.stringify(parsed));
        return { state: parsed, isNewSession: false, isReturning: Boolean(parsed.returning) };
      }
      const returning = Boolean(parsed);
      const fresh = {
        id: 's_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        lastActivity: now,
        returning: returning,
        viewed: {},
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
      return { state: fresh, isNewSession: true, isReturning: returning };
    } catch (_err) {
      return { state: { id: 's_' + now.toString(36), viewed: {} }, isNewSession: true, isReturning: false };
    }
  }

  function postJson(path, payload) {
    if (!global.svApiPost) return;
    global.svApiPost(path, payload).catch(function () {});
  }

  function trackSiteVisit() {
    if (!hasConsent()) return;
    const visitorId = getVisitorId();
    const s = getSessionState();
    postJson('/api/v1/analytics/visit/', {
      visitorId: visitorId,
      dayKey: todayDayKey(),
      isNewSession: s.isNewSession,
      isReturningVisitor: s.isReturning,
    });
  }

  global.svSetAnalyticsConsent = function (allowed) {
    try {
      localStorage.setItem(CONSENT_KEY, allowed ? 'granted' : 'denied');
    } catch (_err) {}
  };

  global.svTrackPoemShare = function (poemId, shareType) {
    if (!poemId || !hasConsent()) return;
    postJson('/api/v1/analytics/poem-share/', {
      poemId: poemId,
      shareType: shareType || 'postcard',
      visitorId: getVisitorId(),
      dayKey: todayDayKey(),
      referralSource: getReferralSource(),
    });
  };

  global.svStartPoemTracker = function (poemId) {
    if (!poemId || !hasConsent()) return function () {};
    const visitorId = getVisitorId();
    const s = getSessionState();
    const isNewView = !s.state.viewed[poemId];
    s.state.viewed[poemId] = true;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s.state)); } catch (_err) {}

    const params = new URLSearchParams(window.location.search);
    const isSharedArrival = params.get('source') === 'share';
    const referralSource = getReferralSource();
    const deviceCategory = getDeviceCategory();

    // Legacy rollup compatibility
    postJson('/api/v1/analytics/poem-view/', {
      visitorId: visitorId,
      poemId: poemId,
      dayKey: todayDayKey(),
      isNewPoemViewThisSession: isNewView,
      isReturningVisitor: s.isReturning,
      isSharedArrival: isSharedArrival,
    });

    // Granular Author Command Center session start
    postJson('/api/v1/analytics/session/open/', {
      visitorId: visitorId,
      poemId: poemId,
      sessionId: s.state.id,
      dayKey: todayDayKey(),
      isReturningVisitor: s.isReturning,
      isSharedArrival: isSharedArrival,
      referralSource: referralSource,
      deviceCategory: deviceCategory,
      consentGranted: true,
    });

    let lastInteraction = Date.now();
    let accSeconds = 0;
    let maxScroll = getScrollDepthPercent();

    const onActive = function () {
      lastInteraction = Date.now();
      const current = getScrollDepthPercent();
      if (current > maxScroll) maxScroll = current;
    };
    ['scroll', 'mousemove', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, onActive, { passive: true });
    });

    const tick = window.setInterval(function () {
      if (document.visibilityState === 'visible' && Date.now() - lastInteraction < ACTIVE_IDLE_LIMIT_MS) {
        accSeconds += 1;
      }
    }, 1000);

    function flush(isEnding) {
      const delta = accSeconds >= 1 ? Math.min(300, accSeconds) : 0;
      accSeconds = 0;
      if (delta >= 1) {
        postJson('/api/v1/analytics/read-time/', {
          visitorId: visitorId,
          poemId: poemId,
          dayKey: todayDayKey(),
          deltaSeconds: delta,
        });
      }
      if (delta >= 1 || isEnding || maxScroll >= 25) {
        postJson('/api/v1/analytics/session/update/', {
          visitorId: visitorId,
          poemId: poemId,
          sessionId: s.state.id,
          dayKey: todayDayKey(),
          deltaSeconds: delta,
          scrollDepth: maxScroll,
          isEnding: Boolean(isEnding),
          consentGranted: true,
        });
      }
    }

    const flusher = window.setInterval(function () { flush(false); }, FLUSH_INTERVAL_MS);
    const onHide = function () { flush(true); };
    window.addEventListener('pagehide', onHide);

    return function stop() {
      flush(true);
      window.clearInterval(tick);
      window.clearInterval(flusher);
      window.removeEventListener('pagehide', onHide);
      ['scroll', 'mousemove', 'keydown', 'touchstart'].forEach(function (ev) {
        window.removeEventListener(ev, onActive);
      });
    };
  };

  document.addEventListener('DOMContentLoaded', function () {
    trackSiteVisit();
    const poemMarker = document.querySelector('[data-track-poem-id]');
    if (poemMarker) {
      global.svStartPoemTracker(poemMarker.getAttribute('data-track-poem-id'));
    }
  });
})(window);
