import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { extractFirstLines, getPermanentPoemUrl } from '../lib/utils';

type TemplateId =
  | 'minimal-ivory'
  | 'vintage-parchment'
  | 'black-gold'
  | 'romantic-floral'
  | 'minimal-monochrome'
  | 'modern-editorial'
  | 'sunset-inspired'
  | 'handwritten-journal';

interface TemplateConfig {
  id: TemplateId;
  name: string;
  bg: string;
  bgEnd?: string;
  ink: string;
  muted: string;
  accent: string;
  border: string;
  ruled?: boolean;
  floral?: boolean;
}

const TEMPLATES: TemplateConfig[] = [
  {
    id: 'minimal-ivory',
    name: 'Minimal Ivory Paper',
    bg: '#FAF7F2',
    ink: '#1F1B18',
    muted: '#7A6F64',
    accent: '#8C3B2B',
    border: '#DFD6C7',
  },
  {
    id: 'vintage-parchment',
    name: 'Vintage Parchment',
    bg: '#EEE5D3',
    bgEnd: '#E3D6BE',
    ink: '#2D261E',
    muted: '#6D6152',
    accent: '#9A7C49',
    border: '#CBB99B',
  },
  {
    id: 'black-gold',
    name: 'Black and Gold',
    bg: '#161513',
    bgEnd: '#201E1A',
    ink: '#F5EFE4',
    muted: '#B7AEA0',
    accent: '#D4B67B',
    border: '#5E4F33',
  },
  {
    id: 'romantic-floral',
    name: 'Romantic Floral',
    bg: '#F7EFEA',
    bgEnd: '#EFE2DA',
    ink: '#312625',
    muted: '#7B6664',
    accent: '#B07D77',
    border: '#DCC5BE',
    floral: true,
  },
  {
    id: 'minimal-monochrome',
    name: 'Minimal Monochrome',
    bg: '#FFFFFF',
    ink: '#121212',
    muted: '#6B6B6B',
    accent: '#121212',
    border: '#D9D9D9',
  },
  {
    id: 'modern-editorial',
    name: 'Modern Editorial',
    bg: '#F3F1EC',
    ink: '#1E1D1B',
    muted: '#5D5A54',
    accent: '#8C7242',
    border: '#242321',
  },
  {
    id: 'sunset-inspired',
    name: 'Sunset-Inspired',
    bg: '#F6E5D4',
    bgEnd: '#E5BFB0',
    ink: '#2E211E',
    muted: '#6E4E47',
    accent: '#A45F4A',
    border: '#CFA291',
  },
  {
    id: 'handwritten-journal',
    name: 'Vintage Handwritten Journal',
    bg: '#F5EFE1',
    ink: '#2B2620',
    muted: '#756C5E',
    accent: '#9C8356',
    border: '#D2C5AE',
    ruled: true,
  },
];

type FontChoice = 'Lora' | 'Cormorant Garamond' | 'Playfair Display' | 'DM Sans';
type AspectChoice = '4:5' | '1:1' | '9:16';

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const result: string[] = [];
  const rawLines = text.split('\n');
  for (const rawLine of rawLines) {
    if (rawLine.trim() === '') {
      result.push('');
      continue;
    }
    const words = rawLine.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        result.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

export function PostcardModal() {
  const { postcardPoem, closePostcard, trackShare, bookSettings, showToast } = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [templateId, setTemplateId] = useState<TemplateId>('minimal-ivory');
  const [fontChoice, setFontChoice] = useState<FontChoice>('Lora');
  const [aspect, setAspect] = useState<AspectChoice>('4:5');
  const [mode, setMode] = useState<'excerpt' | 'full' | 'custom'>('excerpt');
  const [customText, setCustomText] = useState('');
  const [showCategory, setShowCategory] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!postcardPoem) return;
    setCustomText(postcardPoem.excerpt || extractFirstLines(postcardPoem.content, 4));
    setMode('excerpt');
    setCopied(false);
  }, [postcardPoem]);

  const activeText = !postcardPoem
    ? ''
    : mode === 'full'
      ? postcardPoem.content
      : mode === 'custom'
        ? customText
        : postcardPoem.excerpt || extractFirstLines(postcardPoem.content, 4);

  const template = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const permanentUrl = postcardPoem ? getPermanentPoemUrl(postcardPoem.slug) : '';
  const displayUrl = permanentUrl.replace(/^https?:\/\//, '');

  // Render crisp high-resolution HTML5 Canvas postcard
  useEffect(() => {
    if (!postcardPoem || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 1080;
    const height = aspect === '1:1' ? 1080 : aspect === '9:16' ? 1920 : 1350;
    canvas.width = width;
    canvas.height = height;

    // Background fill / gentle editorial wash
    if (template.bgEnd) {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, template.bg);
      grad.addColorStop(1, template.bgEnd);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = template.bg;
    }
    ctx.fillRect(0, 0, width, height);

    // Subtle paper grain dots
    ctx.fillStyle = template.id === 'black-gold' ? 'rgba(255,255,255,0.03)' : 'rgba(36,35,33,0.03)';
    for (let y = 24; y < height; y += 36) {
      for (let x = 24; x < width; x += 36) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Journal ruled lines
    if (template.ruled) {
      ctx.strokeStyle = 'rgba(156, 131, 86, 0.22)';
      ctx.lineWidth = 1.5;
      for (let y = 220; y < height - 220; y += 54) {
        ctx.beginPath();
        ctx.moveTo(110, y);
        ctx.lineTo(width - 110, y);
        ctx.stroke();
      }
    }

    // Romantic floral corner botanical arcs
    if (template.floral) {
      ctx.save();
      ctx.strokeStyle = template.accent;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(110, 110, 75, 0, Math.PI * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(width - 110, height - 110, 75, Math.PI, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // Outer & inner editorial frames
    ctx.strokeStyle = template.border;
    ctx.lineWidth = template.id === 'modern-editorial' ? 4 : 2;
    ctx.strokeRect(56, 56, width - 112, height - 112);

    ctx.strokeStyle = template.accent;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.strokeRect(72, 72, width - 144, height - 144);
    ctx.globalAlpha = 1;

    // Kaavi bookplate L-brackets for Minimal Ivory Paper
    if (template.id === 'minimal-ivory') {
      const m = 88;
      const len = 24;
      ctx.strokeStyle = template.accent;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m, m + len);
      ctx.lineTo(m, m);
      ctx.lineTo(m + len, m);
      ctx.moveTo(width - m - len, m);
      ctx.lineTo(width - m, m);
      ctx.lineTo(width - m, m + len);
      ctx.moveTo(m, height - m - len);
      ctx.lineTo(m, height - m);
      ctx.lineTo(m + len, height - m);
      ctx.moveTo(width - m - len, height - m);
      ctx.lineTo(width - m, height - m);
      ctx.lineTo(width - m, height - m - len);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Header: Brand & Category
    ctx.fillStyle = template.accent;
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    const headerText = showCategory
      ? `MAGICAL LOVE  ·  ${postcardPoem.category.toUpperCase()}`
      : 'MAGICAL LOVE  ·  THE COLLECTION OF POEMS';
    ctx.fillText(headerText, width / 2, 150);

    // Decorative rule
    ctx.fillStyle = template.accent;
    ctx.fillRect(width / 2 - 48, 178, 96, 2);

    // Poem Title
    ctx.fillStyle = template.ink;
    ctx.font = `600 54px "${fontChoice === 'DM Sans' ? 'Playfair Display' : fontChoice}", Georgia, serif`;
    const titleLines = wrapCanvasLines(ctx, postcardPoem.title, width - 240);
    let cursorY = 264;
    for (const tl of titleLines.slice(0, 2)) {
      ctx.fillText(tl, width / 2, cursorY);
      cursorY += 66;
    }

    // Body Poem Lines (adaptive font sizing for long vs short selections)
    const rawLineCount = activeText.split('\n').length;
    const bodyFontSize =
      rawLineCount > 18 ? 30 : rawLineCount > 12 ? 36 : rawLineCount > 7 ? 42 : 48;
    const lineHeight = Math.round(bodyFontSize * 1.58);
    const isItalic = template.id === 'handwritten-journal' || fontChoice === 'Cormorant Garamond';
    ctx.font = `${isItalic ? 'italic ' : ''}400 ${bodyFontSize}px "${fontChoice}", Georgia, serif`;
    ctx.fillStyle = template.ink;

    const wrapped = wrapCanvasLines(ctx, activeText, width - 260);
    const maxBodyLines = Math.floor((height - 620) / lineHeight);
    const displayLines = wrapped.slice(0, Math.max(4, maxBodyLines));

    const totalBodyHeight = displayLines.length * lineHeight;
    const availableTop = cursorY + 30;
    const availableBottom = height - 270;
    let bodyY = availableTop + Math.max(0, (availableBottom - availableTop - totalBodyHeight) / 2) + bodyFontSize;

    for (const line of displayLines) {
      if (line === '') {
        bodyY += Math.round(lineHeight * 0.65);
      } else {
        ctx.fillText(line, width / 2, bodyY);
        bodyY += lineHeight;
      }
    }

    // Author Attribution & Permanent Source URL
    const authorSig = postcardPoem.isDemo ? bookSettings.authorName : postcardPoem.authorPenName;
    ctx.fillStyle = template.accent;
    ctx.fillRect(width / 2 - 36, height - 226, 72, 2);

    ctx.fillStyle = template.ink;
    ctx.font = 'italic 500 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(`— ${authorSig}`, width / 2, height - 172);

    ctx.fillStyle = template.muted;
    ctx.font = '400 20px "DM Sans", sans-serif';
    const trimmedUrl = displayUrl.length > 68 ? `${displayUrl.slice(0, 65)}...` : displayUrl;
    ctx.fillText(trimmedUrl, width / 2, height - 118);
  }, [postcardPoem, template, fontChoice, aspect, activeText, showCategory, displayUrl, bookSettings.authorName]);

  if (!postcardPoem) return null;

  const downloadImage = (format: 'png' | 'jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = canvas.toDataURL(mime, 0.94);
    const link = document.createElement('a');
    link.download = `${postcardPoem.slug}-postcard.${format === 'jpeg' ? 'jpg' : 'png'}`;
    link.href = dataUrl;
    link.click();
    trackShare(postcardPoem);
    showToast(`Postcard downloaded as ${format.toUpperCase()}.`);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(permanentUrl);
      setCopied(true);
      trackShare(postcardPoem);
      showToast('Direct poem URL copied.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed. Please copy the link manually.', 'error');
    }
  };

  const authorSig = postcardPoem.isDemo ? bookSettings.authorName : postcardPoem.authorPenName;
  const shareText = `"${postcardPoem.title}" — ${authorSig}\n\n${activeText.slice(0, 220)}\n\nRead in Magical Love (no sign-in needed): ${permanentUrl}`;

  const tryNativePostcardShare = async (): Promise<boolean> => {
    const canvas = canvasRef.current;
    if (!navigator.share) return false;
    try {
      if (canvas && navigator.canShare) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const file = new File([blob], `${postcardPoem.slug}-postcard.png`, {
            type: 'image/png',
          });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${postcardPoem.title} — Magical Love`,
              text: shareText,
              url: permanentUrl,
              files: [file],
            });
            return true;
          }
        }
      }
      await navigator.share({
        title: `${postcardPoem.title} — Magical Love`,
        text: shareText,
        url: permanentUrl,
      });
      return true;
    } catch {
      return false;
    }
  };

  const handleNativeShare = async () => {
    trackShare(postcardPoem);
    const shared = await tryNativePostcardShare();
    if (!shared) await copyLink();
  };

  const handleInstagramShare = async () => {
    trackShare(postcardPoem);
    const shared = await tryNativePostcardShare();
    if (shared) return;
    downloadImage('png');
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('Postcard PNG downloaded & link caption copied for Instagram Story/Status.');
    } catch {
      showToast('Postcard PNG downloaded for Instagram.');
    }
  };

  const handleWhatsAppShare = async () => {
    trackShare(postcardPoem);
    const shared = await tryNativePostcardShare();
    if (shared) return;
    downloadImage('png');
    try {
      await navigator.clipboard.writeText(permanentUrl);
    } catch {
      // ignore clipboard errors
    }
    showToast('Postcard PNG saved — attach it with the link to your WhatsApp Status or chat.');
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(permanentUrl)}&text=${encodeURIComponent(`"${postcardPoem.title}" — ${authorSig}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(permanentUrl)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="postcard-studio-title"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs overflow-y-auto p-4 sm:p-6 flex items-start sm:items-center justify-center"
    >
      <div className="w-full max-w-[1060px] bg-[#FCF9F4] dark:bg-[#1B1815] border border-[#DFD6C7] dark:border-[#2E2924] my-auto">
        <div className="px-6 py-4 border-b border-[#E5DDD0] dark:border-[#2B2622] flex items-center justify-between">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#8C3B2B] dark:text-[#C9735B]">
              Poetry Postcard Studio
            </p>
            <h2
              id="postcard-studio-title"
              className="font-editorial text-2xl text-[#1F1B18] dark:text-[#F4EFE7]"
            >
              {postcardPoem.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closePostcard}
            aria-label="Close postcard studio"
            className="p-2 text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live Rendered High-Resolution Preview */}
          <div className="lg:col-span-6 p-6 sm:p-8 bg-[#F2ECE1]/70 dark:bg-[#13110F] flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#E5DDD0] dark:border-[#2B2622]">
            <canvas
              ref={canvasRef}
              className="max-h-[520px] w-auto max-w-full shadow-xl border border-[#DFD6C7]/70 dark:border-[#2E2924]"
            />
          </div>

          {/* Right: Customization & Share Controls */}
          <div className="lg:col-span-6 p-6 sm:p-8 space-y-6 max-h-[78vh] overflow-y-auto">
            {/* Template Picker (All 8 Required Templates) */}
            <div>
              <p className="text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2.5">
                1. Postcard Template
              </p>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplateId(t.id)}
                    className={`px-3 py-2 text-left text-xs border flex items-center gap-2.5 transition-colors cursor-pointer ${
                      templateId === t.id
                        ? 'border-[#1F1B18] dark:border-[#EFEAE2] bg-[#F2ECE1] dark:bg-[#24201C] font-medium'
                        : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#8C3B2B] dark:hover:border-[#C9735B]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 shrink-0 border border-black/15"
                      style={{ backgroundColor: t.bg }}
                    />
                    <span className="truncate">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Verse Selection */}
            <div>
              <p className="text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2.5">
                2. Poem Selection
              </p>
              <div className="flex items-center gap-2 mb-3">
                {(
                  [
                    { id: 'excerpt', label: 'Featured Excerpt' },
                    { id: 'full', label: 'Complete Poem' },
                    { id: 'custom', label: 'Custom Lines' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                      mode === opt.id
                        ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412] dark:border-[#EFEAE2]'
                        : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {mode === 'custom' && (
                <textarea
                  rows={4}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-verse bg-transparent border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#8C3B2B] dark:focus:border-[#C9735B]"
                />
              )}
            </div>

            {/* Typography & Aspect */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
                  Typography
                </label>
                <select
                  value={fontChoice}
                  onChange={(e) => setFontChoice(e.target.value as FontChoice)}
                  className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924]"
                >
                  <option value="Lora">Lora Literary Serif</option>
                  <option value="Cormorant Garamond">Cormorant Garamond</option>
                  <option value="Playfair Display">Playfair Display</option>
                  <option value="DM Sans">Clean Editorial Sans</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
                  Format Ratio
                </label>
                <select
                  value={aspect}
                  onChange={(e) => setAspect(e.target.value as AspectChoice)}
                  className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924]"
                >
                  <option value="4:5">4:5 Portrait (Instagram)</option>
                  <option value="9:16">9:16 Vertical Story</option>
                  <option value="1:1">1:1 Square Postcard</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#7A6F64] dark:text-[#9C9185] cursor-pointer">
              <input
                type="checkbox"
                checked={showCategory}
                onChange={(e) => setShowCategory(e.target.checked)}
                className="accent-[#8C3B2B]"
              />
              Display emotion category in postcard header
            </label>

            {/* Download & Direct Share Actions */}
            <div className="pt-4 border-t border-[#E5DDD0] dark:border-[#2B2622] space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => downloadImage('png')}
                  className="px-4 py-2.5 text-xs font-medium bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={() => downloadImage('jpeg')}
                  className="px-4 py-2.5 text-xs font-medium border border-[#1F1B18] dark:border-[#EFEAE2] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download JPG
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="px-3 py-2 text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Native Share
                </button>
                <button
                  type="button"
                  onClick={handleInstagramShare}
                  className="px-3 py-2 text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer"
                >
                  Instagram Story
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={handleWhatsAppShare}
                  className="px-3 py-2 text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] text-center transition-colors"
                >
                  WhatsApp Status
                </a>
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackShare(postcardPoem)}
                  className="px-3 py-2 text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] text-center transition-colors"
                >
                  Telegram
                </a>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackShare(postcardPoem)}
                  className="px-3 py-2 text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] text-center transition-colors"
                >
                  Facebook
                </a>
                <button
                  type="button"
                  onClick={copyLink}
                  className="px-3 py-2 text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>

              <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] break-all">
                Direct book link embedded on postcard: {permanentUrl} · Anyone opening this link can
                read immediately without signing in.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
