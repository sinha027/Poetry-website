/* Lightweight UI & Chart.js helpers for the Magical Love Author Command Center. */
(function (global) {
  'use strict';

  function isDark() {
    return document.documentElement.classList.contains('dark');
  }

  function palette() {
    return isDark()
      ? {
          ink: '#EAE3D8',
          muted: '#9C9185',
          grid: 'rgba(234,227,216,0.08)',
          crimson: '#C9735B',
          crimsonSoft: 'rgba(201,115,91,0.18)',
          gold: '#D4B67B',
          goldSoft: 'rgba(212,182,123,0.18)',
          sage: '#8FA89B',
          slate: '#7D92B0',
        }
      : {
          ink: '#1F1B18',
          muted: '#7A6F64',
          grid: 'rgba(31,27,24,0.07)',
          crimson: '#8C3B2B',
          crimsonSoft: 'rgba(140,59,43,0.14)',
          gold: '#B49A68',
          goldSoft: 'rgba(180,154,104,0.16)',
          sage: '#5F7A6B',
          slate: '#4F6585',
        };
  }

  global.mlRenderLineChart = function (canvasId, labels, datasets) {
    const el = document.getElementById(canvasId);
    if (!el || !global.Chart) return null;
    const p = palette();
    const colorMap = {
      crimson: [p.crimson, p.crimsonSoft],
      gold: [p.gold, p.goldSoft],
      sage: [p.sage, 'rgba(95,122,107,0.14)'],
      slate: [p.slate, 'rgba(79,101,133,0.14)'],
    };
    return new global.Chart(el, {
      type: 'line',
      data: {
        labels: labels || [],
        datasets: (datasets || []).map(function (ds) {
          const c = colorMap[ds.tone] || colorMap.crimson;
          return {
            label: ds.label,
            data: ds.data || [],
            borderColor: c[0],
            backgroundColor: c[1],
            borderWidth: 2,
            fill: Boolean(ds.fill),
            tension: 0.32,
            pointRadius: 2.5,
            pointHoverRadius: 5,
          };
        }),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: p.ink, boxWidth: 12, font: { family: 'DM Sans, sans-serif', size: 11 } } },
        },
        scales: {
          x: { ticks: { color: p.muted, maxRotation: 0, autoSkip: true }, grid: { color: 'transparent' } },
          y: { beginAtZero: true, ticks: { color: p.muted, precision: 0 }, grid: { color: p.grid } },
        },
      },
    });
  };

  global.mlRenderBarChart = function (canvasId, labels, values, label, tone) {
    const el = document.getElementById(canvasId);
    if (!el || !global.Chart) return null;
    const p = palette();
    const color = tone === 'gold' ? p.gold : tone === 'sage' ? p.sage : p.crimson;
    return new global.Chart(el, {
      type: 'bar',
      data: {
        labels: labels || [],
        datasets: [{ label: label || 'Count', data: values || [], backgroundColor: color, borderRadius: 8 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: p.muted }, grid: { color: 'transparent' } },
          y: { beginAtZero: true, ticks: { color: p.muted, precision: 0 }, grid: { color: p.grid } },
        },
      },
    });
  };

  global.mlRenderDoughnutChart = function (canvasId, labels, values) {
    const el = document.getElementById(canvasId);
    if (!el || !global.Chart) return null;
    const p = palette();
    return new global.Chart(el, {
      type: 'doughnut',
      data: {
        labels: labels || [],
        datasets: [{ data: values || [], backgroundColor: [p.crimson, p.gold, p.sage, p.slate], borderWidth: 0 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { color: p.ink, boxWidth: 10, font: { family: 'DM Sans, sans-serif', size: 11 } } },
        },
      },
    });
  };

  document.addEventListener('DOMContentLoaded', function () {
    const toggle = document.getElementById('cc-mobile-menu-btn');
    const drawer = document.getElementById('cc-sidebar');
    if (toggle && drawer) {
      toggle.addEventListener('click', function () {
        drawer.classList.toggle('hidden');
      });
    }

    document.querySelectorAll('form[data-confirm]').forEach(function (form) {
      form.addEventListener('submit', function (ev) {
        const msg = form.getAttribute('data-confirm') || 'Are you sure you want to continue?';
        if (!window.confirm(msg)) {
          ev.preventDefault();
        }
      });
    });

    if (global.lucide && global.lucide.createIcons) {
      global.lucide.createIcons();
    }
  });
})(window);
