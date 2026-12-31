/* Core Vanilla JS interactivity for The Silent Verse — Magical Love (Django Edition).
 * Handles CSRF-safe fetch, theme toggle, reading progress bar, account dropdown,
 * toasts, WelcomeSplash lovebird + Web Audio, likes/bookmarks/follows/comments/reports.
 */
(function (global) {
  'use strict';

  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[2]) : '';
  }

  async function apiRequest(method, url, body) {
    const headers = { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    const csrf = getCookie('csrftoken');
    if (csrf && method !== 'GET') headers['X-CSRFToken'] = csrf;
    const res = await fetch(url, {
      method: method,
      credentials: 'same-origin',
      headers: headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || data.detail || 'Request failed (' + res.status + ')');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  global.svApiPost = function (url, body) { return apiRequest('POST', url, body); };
  global.svApiPatch = function (url, body) { return apiRequest('PATCH', url, body); };

  global.svToast = function (message, type) {
    const wrap = document.getElementById('sv-toast-container');
    if (!wrap) return;
    const el = document.createElement('div');
    const isErr = type === 'error';
    el.className = 'animate-toast-in pointer-events-auto px-5 py-3 rounded-full text-xs font-medium shadow-lg border backdrop-blur-md ' +
      (isErr
        ? 'bg-[#8C3B2B] text-[#FAF7F2] border-[#8C3B2B]'
        : 'bg-[#1F1B18] text-[#FAF7F2] border-[#B49A68]/40 dark:bg-[#EFEAE2] dark:text-[#161412]');
    el.textContent = message;
    wrap.appendChild(el);
    window.setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      window.setTimeout(function () { el.remove(); }, 260);
    }, 3200);
  };

  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    document.cookie = 'sv_theme=' + (isDark ? 'dark' : 'light') + '; path=/; max-age=31536000; SameSite=Lax';
    document.querySelectorAll('[data-theme-label]').forEach((el) => {
      el.textContent = isDark ? 'Daylight' : 'Evening';
    });
  }

  function initProgressBar() {
    const bar = document.getElementById('sv-reading-progress');
    if (!bar) return;
    let ticking = false;
    function update() {
      const scrollable = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const ratio = scrollable <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / scrollable));
      bar.style.transform = 'scaleX(' + ratio + ')';
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  function initAccountMenu() {
    const btn = document.getElementById('sv-account-btn');
    const menu = document.getElementById('sv-account-menu');
    if (!btn || !menu) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      const open = menu.classList.toggle('hidden') === false;
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', function () {
      menu.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    });
    menu.addEventListener('click', function (e) { e.stopPropagation(); });
  }

  function initWelcomeSplash() {
    const splash = document.getElementById('sv-welcome-splash');
    if (!splash) return;
    try {
      if (sessionStorage.getItem('sv_splash_seen') === '1') {
        splash.remove();
        return;
      }
      sessionStorage.setItem('sv_splash_seen', '1');
    } catch (_err) {}

    const audio = global.createWelcomeAudio ? global.createWelcomeAudio() : null;
    const soundBtn = document.getElementById('sv-splash-sound');
    const skipBtn = document.getElementById('sv-splash-skip');

    function dismiss() {
      if (audio) audio.stop();
      splash.style.opacity = '0';
      splash.style.transition = 'opacity 0.5s ease';
      window.setTimeout(function () { splash.remove(); }, 520);
    }

    if (soundBtn && audio) {
      soundBtn.addEventListener('click', function () { audio.play(); });
    }
    if (skipBtn) skipBtn.addEventListener('click', dismiss);

    window.setTimeout(dismiss, 3800);
  }

  function initEngagementButtons() {
    document.addEventListener('click', async function (e) {
      const likeBtn = e.target.closest('[data-action="like"]');
      if (likeBtn) {
        const poemId = likeBtn.getAttribute('data-poem-id');
        try {
          const data = await global.svApiPost('/api/v1/poems/' + encodeURIComponent(poemId) + '/like/', {});
          likeBtn.classList.toggle('text-[#8C3B2B]', data.liked);
          const countEl = likeBtn.querySelector('[data-count]');
          if (countEl) countEl.textContent = String(data.likeCount);
          const icon = likeBtn.querySelector('svg');
          if (icon) icon.classList.toggle('fill-current', data.liked);
        } catch (err) {
          if (err.status === 401 || err.status === 403) {
            global.svToast('Sign in to appreciate poems.');
            window.location.href = '/auth/?next=' + encodeURIComponent(window.location.pathname);
          } else {
            global.svToast(err.message, 'error');
          }
        }
        return;
      }

      const bmBtn = e.target.closest('[data-action="bookmark"]');
      if (bmBtn) {
        const poemId = bmBtn.getAttribute('data-poem-id');
        try {
          const data = await global.svApiPost('/api/v1/poems/' + encodeURIComponent(poemId) + '/bookmark/', {});
          bmBtn.classList.toggle('text-[#8C3B2B]', data.bookmarked);
          const icon = bmBtn.querySelector('svg');
          if (icon) icon.classList.toggle('fill-current', data.bookmarked);
          global.svToast(data.bookmarked ? 'Saved to your library.' : 'Removed from saved poems.');
        } catch (err) {
          if (err.status === 401 || err.status === 403) {
            global.svToast('Sign in to save poems.');
            window.location.href = '/auth/?next=' + encodeURIComponent(window.location.pathname);
          } else {
            global.svToast(err.message, 'error');
          }
        }
        return;
      }

      const followBtn = e.target.closest('[data-action="follow"]');
      if (followBtn) {
        const authorUid = followBtn.getAttribute('data-author-uid');
        try {
          const data = await global.svApiPost('/api/v1/authors/' + encodeURIComponent(authorUid) + '/follow/', {});
          followBtn.textContent = data.following ? 'Following' : 'Follow';
          const countEl = document.querySelector('[data-follower-count="' + authorUid + '"]');
          if (countEl) countEl.textContent = String(data.followerCount);
        } catch (err) {
          if (err.status === 401 || err.status === 403) {
            global.svToast('Sign in to follow authors.');
            window.location.href = '/auth/?next=' + encodeURIComponent(window.location.pathname);
          } else {
            global.svToast(err.message, 'error');
          }
        }
        return;
      }

      const postcardBtn = e.target.closest('[data-action="postcard"]');
      if (postcardBtn && global.svOpenPostcard) {
        try {
          const payload = JSON.parse(postcardBtn.getAttribute('data-poem-json'));
          global.svOpenPostcard(payload);
          if (global.svTrackPoemShare && payload && payload.poemId) {
            global.svTrackPoemShare(payload.poemId, 'postcard');
          }
        } catch (_err) {
          global.svToast('Unable to open postcard studio.', 'error');
        }
        return;
      }

      const reportBtn = e.target.closest('[data-action="report"]');
      if (reportBtn) {
        const modal = document.getElementById('sv-report-modal');
        if (!modal) return;
        document.getElementById('sv-report-type').value = reportBtn.getAttribute('data-content-type') || reportBtn.getAttribute('data-target-type') || 'poem';
        document.getElementById('sv-report-id').value = reportBtn.getAttribute('data-content-id') || reportBtn.getAttribute('data-target-id') || '';
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        return;
      }

      const themeBtn = e.target.closest('[data-action="toggle-theme"]');
      if (themeBtn) {
        toggleTheme();
        return;
      }

      const copyBtn = e.target.closest('[data-action="copy-link"]');
      if (copyBtn) {
        const url = copyBtn.getAttribute('data-url') || window.location.href;
        const trackedEl = document.querySelector('[data-track-poem-id]');
        const trackedId = copyBtn.getAttribute('data-poem-id') || (trackedEl ? trackedEl.getAttribute('data-track-poem-id') : '');
        navigator.clipboard.writeText(url).then(function () {
          global.svToast('Read-only poem link copied.');
          if (global.svTrackPoemShare && trackedId) {
            global.svTrackPoemShare(trackedId, 'copy_link');
          }
        }).catch(function () {
          global.svToast('Could not copy link.', 'error');
        });
      }
    });
  }

  function initReportModal() {
    const modal = document.getElementById('sv-report-modal');
    const close = document.getElementById('sv-report-close');
    const form = document.getElementById('sv-report-form');
    if (!modal || !form) return;
    if (close) close.addEventListener('click', function () { modal.classList.add('hidden'); modal.classList.remove('flex'); });
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        await global.svApiPost('/api/v1/reports/', {
          contentType: document.getElementById('sv-report-type').value,
          contentId: document.getElementById('sv-report-id').value,
          reason: document.getElementById('sv-report-reason').value,
        });
        form.reset();
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        global.svToast('Report submitted for editorial review.');
      } catch (err) {
        global.svToast(err.status === 401 || err.status === 403 ? 'Please sign in to submit a report.' : err.message, 'error');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (global.lucide && global.lucide.createIcons) {
      global.lucide.createIcons();
    }
    initProgressBar();
    initAccountMenu();
    initWelcomeSplash();
    initEngagementButtons();
    initReportModal();
  });
})(window);
