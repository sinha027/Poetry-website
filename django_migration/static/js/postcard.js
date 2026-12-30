/* HTML5 Canvas Poetry Postcard Studio — Vanilla JS port of `PostcardModal.tsx`.
 * Supports all 8 editorial templates, 4 typography choices, 3 aspect ratios,
 * excerpt/full/custom line modes, PNG/JPG download, native share, and social links.
 */
(function (global) {
  'use strict';

  const TEMPLATES = [
    { id: 'minimal-ivory', name: 'Minimal Ivory Paper', bg: '#FAF7F2', ink: '#1F1B18', muted: '#7A6F64', accent: '#8C3B2B', border: '#DFD6C7' },
    { id: 'vintage-parchment', name: 'Vintage Parchment', bg: '#EEE5D3', bgEnd: '#E3D6BE', ink: '#2D261E', muted: '#6D6152', accent: '#9A7C49', border: '#CBB99B' },
    { id: 'black-gold', name: 'Black and Gold', bg: '#161513', bgEnd: '#201E1A', ink: '#F5EFE4', muted: '#B7AEA0', accent: '#D4B67B', border: '#5E4F33' },
    { id: 'romantic-floral', name: 'Romantic Floral', bg: '#F7EFEA', bgEnd: '#EFE2DA', ink: '#312625', muted: '#7B6664', accent: '#B07D77', border: '#DCC5BE', floral: true },
    { id: 'minimal-monochrome', name: 'Minimal Monochrome', bg: '#FFFFFF', ink: '#121212', muted: '#6B6B6B', accent: '#121212', border: '#D9D9D9' },
    { id: 'modern-editorial', name: 'Modern Editorial', bg: '#F3F1EC', ink: '#1E1D1B', muted: '#5D5A54', accent: '#8C7242', border: '#242321' },
    { id: 'sunset-inspired', name: 'Sunset-Inspired', bg: '#F6E5D4', bgEnd: '#E5BFB0', ink: '#2E211E', muted: '#6E4E47', accent: '#A45F4A', border: '#CFA291' },
    { id: 'handwritten-journal', name: 'Vintage Handwritten Journal', bg: '#F5EFE1', ink: '#2B2620', muted: '#756C5E', accent: '#9C8356', border: '#D2C5AE', ruled: true },
  ];

  let activePoem = null;
  let templateId = 'minimal-ivory';
  let fontChoice = 'Lora';
  let aspect = '4:5';
  let mode = 'excerpt';
  let showCategory = true;
  let selectedLineIndices = [];

  function wrapLines(ctx, text, maxWidth) {
    const out = [];
    const lines = String(text || '').split('\n');
    for (const raw of lines) {
      if (!raw.trim()) { out.push(''); continue; }
      const words = raw.split(' ');
      let cur = '';
      for (const word of words) {
        const test = cur ? cur + ' ' + word : word;
        if (ctx.measureText(test).width > maxWidth && cur) {
          out.push(cur);
          cur = word;
        } else {
          cur = test;
        }
      }
      if (cur) out.push(cur);
    }
    return out;
  }

  function getActiveText() {
    if (!activePoem) return '';
    if (mode === 'full') return activePoem.content || '';
    if (mode === 'custom') {
      const rawLines = (activePoem.content || '').split(/\r?\n/);
      const chosen = new Set(selectedLineIndices);
      const out = [];
      let pendingBreak = false;
      rawLines.forEach((line, idx) => {
        if (!line.trim()) { if (out.length > 0) pendingBreak = true; return; }
        if (chosen.has(idx)) {
          if (pendingBreak) { out.push(''); pendingBreak = false; }
          out.push(line);
        }
      });
      return out.join('\n');
    }
    return activePoem.excerpt || (activePoem.content || '').split('\n').filter(Boolean).slice(0, 4).join('\n');
  }

  function renderCanvas() {
    const canvas = document.getElementById('sv-postcard-canvas');
    if (!canvas || !activePoem) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tpl = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
    const width = 1080;
    const height = aspect === '1:1' ? 1080 : aspect === '9:16' ? 1920 : 1350;
    canvas.width = width;
    canvas.height = height;

    if (tpl.bgEnd) {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, tpl.bg);
      grad.addColorStop(1, tpl.bgEnd);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = tpl.bg;
    }
    ctx.fillRect(0, 0, width, height);

    // Subtle paper dots
    ctx.fillStyle = tpl.id === 'black-gold' ? 'rgba(255,255,255,0.03)' : 'rgba(36,35,33,0.03)';
    for (let y = 24; y < height; y += 36) {
      for (let x = 24; x < width; x += 36) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    if (tpl.ruled) {
      ctx.strokeStyle = 'rgba(156, 131, 86, 0.22)';
      ctx.lineWidth = 1.5;
      for (let y = 220; y < height - 220; y += 54) {
        ctx.beginPath(); ctx.moveTo(110, y); ctx.lineTo(width - 110, y); ctx.stroke();
      }
    }

    if (tpl.floral) {
      ctx.save();
      ctx.strokeStyle = tpl.accent; ctx.globalAlpha = 0.35; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(110, 110, 75, 0, Math.PI * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(width - 110, height - 110, 75, Math.PI, Math.PI * 1.5); ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = tpl.border;
    ctx.lineWidth = tpl.id === 'modern-editorial' ? 4 : 2;
    ctx.strokeRect(56, 56, width - 112, height - 112);

    ctx.strokeStyle = tpl.accent; ctx.globalAlpha = 0.45; ctx.lineWidth = 1;
    ctx.strokeRect(72, 72, width - 144, height - 144);
    ctx.globalAlpha = 1;

    ctx.fillStyle = tpl.accent;
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    const header = showCategory
      ? 'MAGICAL LOVE  ·  ' + (activePoem.category || 'POEM').toUpperCase()
      : 'MAGICAL LOVE  ·  THE COLLECTION OF POEMS';
    ctx.fillText(header, width / 2, 150);
    ctx.fillRect(width / 2 - 48, 178, 96, 2);

    ctx.fillStyle = tpl.ink;
    ctx.font = '600 54px "' + (fontChoice === 'DM Sans' ? 'Cormorant Garamond' : fontChoice) + '", Georgia, serif';
    const titleLines = wrapLines(ctx, activePoem.title, width - 240);
    let cursorY = 264;
    for (const tl of titleLines.slice(0, 2)) {
      ctx.fillText(tl, width / 2, cursorY);
      cursorY += 66;
    }

    const activeText = getActiveText();
    const rawCount = activeText.split('\n').length;
    const bodySize = rawCount > 18 ? 30 : rawCount > 12 ? 36 : rawCount > 7 ? 42 : 48;
    const lineHeight = Math.round(bodySize * 1.58);
    const italic = tpl.id === 'handwritten-journal' || fontChoice === 'Cormorant Garamond';
    ctx.font = (italic ? 'italic ' : '') + '400 ' + bodySize + 'px "' + fontChoice + '", Georgia, serif';
    ctx.fillStyle = tpl.ink;

    const wrapped = wrapLines(ctx, activeText, width - 260);
    const maxBodyLines = Math.floor((height - 620) / lineHeight);
    const displayLines = wrapped.slice(0, Math.max(4, maxBodyLines));
    const totalH = displayLines.length * lineHeight;
    let bodyY = cursorY + 30 + Math.max(0, (height - 270 - (cursorY + 30) - totalH) / 2) + bodySize;
    for (const line of displayLines) {
      if (!line) { bodyY += Math.round(lineHeight * 0.65); }
      else { ctx.fillText(line, width / 2, bodyY); bodyY += lineHeight; }
    }

    ctx.fillStyle = tpl.accent;
    ctx.fillRect(width / 2 - 36, height - 226, 72, 2);
    ctx.fillStyle = tpl.ink;
    ctx.font = 'italic 500 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('— ' + (activePoem.authorPenName || 'Vivek Sinha'), width / 2, height - 172);

    const url = window.location.origin + '/poems/' + encodeURIComponent(activePoem.slug) + '/';
    ctx.fillStyle = tpl.muted;
    ctx.font = '400 20px "DM Sans", sans-serif';
    ctx.fillText(url.replace(/^https?:\/\//, '').slice(0, 68), width / 2, height - 118);

    // Update share URLs
    const shareUrl = url + '?source=share';
    const shareText = '"' + activePoem.title + '" — ' + activePoem.authorPenName + '\n\n' + activeText.slice(0, 220) + '\n\nRead in Magical Love: ' + shareUrl;
    const wa = document.getElementById('sv-postcard-wa');
    const tg = document.getElementById('sv-postcard-tg');
    const fb = document.getElementById('sv-postcard-fb');
    const urlLabel = document.getElementById('sv-postcard-url');
    if (wa) wa.href = 'https://wa.me/?text=' + encodeURIComponent(shareText);
    if (tg) tg.href = 'https://t.me/share/url?url=' + encodeURIComponent(shareUrl) + '&text=' + encodeURIComponent(activePoem.title);
    if (fb) fb.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shareUrl);
    if (urlLabel) urlLabel.textContent = url;
  }

  function renderLinePicker() {
    const box = document.getElementById('sv-postcard-lines-box');
    const list = document.getElementById('sv-postcard-lines-list');
    if (!box || !list || !activePoem) return;
    box.classList.toggle('hidden', mode !== 'custom');
    if (mode !== 'custom') return;
    list.innerHTML = '';
    const lines = (activePoem.content || '').split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (!line.trim()) {
        const sp = document.createElement('div');
        sp.className = 'h-2';
        list.appendChild(sp);
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = selectedLineIndices.includes(idx);
      btn.className = 'w-full px-3 py-1.5 rounded-xl text-left text-sm font-verse border transition-colors cursor-pointer ' +
        (active ? 'bg-[#F2ECE1] dark:bg-[#24201C] border-[#B49A68]' : 'border-transparent hover:bg-[#F2ECE1]/60');
      btn.textContent = line;
      btn.addEventListener('click', function () {
        if (selectedLineIndices.includes(idx)) {
          selectedLineIndices = selectedLineIndices.filter((i) => i !== idx);
        } else {
          selectedLineIndices = selectedLineIndices.concat([idx]).sort((a, b) => a - b);
        }
        renderLinePicker();
        renderCanvas();
      });
      list.appendChild(btn);
    });
  }

  async function trackShare() {
    if (!activePoem || !global.svApiPost) return;
    try {
      await global.svApiPost('/api/v1/poems/' + encodeURIComponent(activePoem.poemId) + '/share/', {});
      await global.svApiPost('/api/v1/analytics/share/', {});
    } catch (_err) {
      // Non-blocking
    }
  }

  function initPostcardModal() {
    const modal = document.getElementById('sv-postcard-modal');
    if (!modal) return;

    const tplGrid = document.getElementById('sv-postcard-templates');
    if (tplGrid) {
      tplGrid.innerHTML = '';
      TEMPLATES.forEach((tpl) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.tpl = tpl.id;
        btn.className = 'px-3 py-2 rounded-xl text-left text-xs border flex items-center gap-2 transition-all cursor-pointer border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68]';
        const dot = document.createElement('span');
        dot.className = 'w-4 h-4 rounded-full shrink-0 border border-black/15';
        dot.style.backgroundColor = tpl.bg;
        const label = document.createElement('span');
        label.className = 'truncate';
        label.textContent = tpl.name;
        btn.appendChild(dot);
        btn.appendChild(label);
        btn.addEventListener('click', function () {
          templateId = tpl.id;
          tplGrid.querySelectorAll('button').forEach((b) => {
            b.classList.toggle('border-[#8C3B2B]', b.dataset.tpl === templateId);
            b.classList.toggle('bg-[#F2ECE1]', b.dataset.tpl === templateId);
          });
          renderCanvas();
        });
        tplGrid.appendChild(btn);
      });
    }

    document.querySelectorAll('[data-postcard-mode]').forEach((btn) => {
      btn.addEventListener('click', function () {
        mode = btn.dataset.postcardMode;
        document.querySelectorAll('[data-postcard-mode]').forEach((b) => {
          const isAct = b.dataset.postcardMode === mode;
          b.classList.toggle('bg-[#1F1B18]', isAct);
          b.classList.toggle('text-[#FAF7F2]', isAct);
        });
        renderLinePicker();
        renderCanvas();
      });
    });

    const fontSel = document.getElementById('sv-postcard-font');
    if (fontSel) fontSel.addEventListener('change', function () { fontChoice = fontSel.value; renderCanvas(); });
    const aspectSel = document.getElementById('sv-postcard-aspect');
    if (aspectSel) aspectSel.addEventListener('change', function () { aspect = aspectSel.value; renderCanvas(); });
    const catCheck = document.getElementById('sv-postcard-show-cat');
    if (catCheck) catCheck.addEventListener('change', function () { showCategory = catCheck.checked; renderCanvas(); });

    const closeBtn = document.getElementById('sv-postcard-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { modal.classList.add('hidden'); modal.classList.remove('flex'); });

    const dlPng = document.getElementById('sv-postcard-dl-png');
    const dlJpg = document.getElementById('sv-postcard-dl-jpg');
    function download(fmt) {
      const canvas = document.getElementById('sv-postcard-canvas');
      if (!canvas || !activePoem) return;
      const link = document.createElement('a');
      link.download = activePoem.slug + '-postcard.' + (fmt === 'jpeg' ? 'jpg' : 'png');
      link.href = canvas.toDataURL(fmt === 'jpeg' ? 'image/jpeg' : 'image/png', 0.94);
      link.click();
      trackShare();
      if (global.svToast) global.svToast('Postcard downloaded as ' + fmt.toUpperCase() + '.');
    }
    if (dlPng) dlPng.addEventListener('click', function () { download('png'); });
    if (dlJpg) dlJpg.addEventListener('click', function () { download('jpeg'); });

    const copyBtn = document.getElementById('sv-postcard-copy');
    if (copyBtn) copyBtn.addEventListener('click', async function () {
      if (!activePoem) return;
      const shareUrl = window.location.origin + '/poems/' + encodeURIComponent(activePoem.slug) + '/?source=share';
      try {
        await navigator.clipboard.writeText(shareUrl);
        trackShare();
        if (global.svToast) global.svToast('Read-only share link copied.');
      } catch (_err) {
        if (global.svToast) global.svToast('Could not copy link.', 'error');
      }
    });
  }

  global.svOpenPostcard = function (poemData) {
    activePoem = poemData;
    mode = 'excerpt';
    const rawLines = (poemData.content || '').split(/\r?\n/);
    selectedLineIndices = [];
    rawLines.forEach((l, i) => { if (l.trim() && selectedLineIndices.length < 4) selectedLineIndices.push(i); });
    const titleEl = document.getElementById('sv-postcard-title');
    if (titleEl) titleEl.textContent = poemData.title || '';
    const modal = document.getElementById('sv-postcard-modal');
    if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    renderLinePicker();
    renderCanvas();
  };

  document.addEventListener('DOMContentLoaded', initPostcardModal);
})(window);
