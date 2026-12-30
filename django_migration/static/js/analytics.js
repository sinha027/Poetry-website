/* Privacy-conscious reader analytics tracker ported from `src/lib/analytics.ts`.
 * Sends opaque visitor ID + clamped active reading time (max 300s) to Django DRF.
 */
(function (global) {
  'use strict';

  const VISITOR_KEY = 'ml_visitor_id_v1';
  const SESSION_KEY = 'ml_session_state_v1';
  const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
  const ACTIVE_IDLE_LIMIT_MS = 60 * 1000;
  const FLUSH_INTERVAL_MS = 20 * 1000;

  function todayDayKey() {
    return new Date().toISOString().slice(0, 10);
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
      const fresh = { id: 's_' + now.toString(36), lastActivity: now, returning: returning, viewed: {} };
      localStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
      return { state: fresh, isNewSession: true, isReturning: returning };
    } catch (_err) {
      return { state: { viewed: {} }, isNewSession: true, isReturning: false };
    }
  }

  function postJson(path, payload) {
    if (!global.svApiPost) return;
    global.svApiPost(path, payload).catch(function () {});
  }

  function trackSiteVisit() {
    const visitorId = getVisitorId();
    const s = getSessionState();
    postJson('/api/v1/analytics/visit/', {
      visitorId: visitorId,
      dayKey: todayDayKey(),
      isNewSession: s.isNewSession,
      isReturningVisitor: s.isReturning,
    });
  }

  global.svStartPoemTracker = function (poemId) {
    if (!poemId) return function () {};
    const visitorId = getVisitorId();
    const s = getSessionState();
    const isNewView = !s.state.viewed[poemId];
    s.state.viewed[poemId] = true;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s.state)); } catch (_err) {}

    const params = new URLSearchParams(window.location.search);
    const isSharedArrival = params.get('source') === 'share';

    postJson('/api/v1/analytics/poem-view/', {
      visitorId: visitorId,
      poemId: poemId,
      dayKey: todayDayKey(),
      isNewPoemViewThisSession: isNewView,
      isReturningVisitor: s.isReturning,
      isSharedArrival: isSharedArrival,
    });

    let lastInteraction = Date.now();
    let accSeconds = 0;
    const onActive = function () { lastInteraction = Date.now(); };
    ['scroll', 'mousemove', 'keydown', 'touchstart'].forEach((ev) =>
      window.addEventListener(ev, onActive, { passive: true })
    );

    const tick = window.setInterval(function () {
      if (document.visibilityState === 'visible' && Date.now() - lastInteraction < ACTIVE_IDLE_LIMIT_MS) {
        accSeconds += 1;
      }
    }, 1000);

    function flush() {
      if (accSeconds < 1) return;
      const delta = Math.min(300, accSeconds);
      accSeconds = 0;
      postJson('/api/v1/analytics/read-time/', {
        visitorId: visitorId,
        poemId: poemId,
        dayKey: todayDayKey(),
        deltaSeconds: delta,
      });
    }

    const flusher = window.setInterval(flush, FLUSH_INTERVAL_MS);
    window.addEventListener('pagehide', flush);

    return function stop() {
      flush();
      window.clearInterval(tick);
      window.clearInterval(flusher);
      window.removeEventListener('pagehide', flush);
      ['scroll', 'mousemove', 'keydown', 'touchstart'].forEach((ev) =>
        window.removeEventListener(ev, onActive)
      );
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
