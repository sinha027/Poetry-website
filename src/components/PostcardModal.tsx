import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Download, Lock, Share2, X } from 'lucide-react';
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
  const [selectedLineIndices, setSelectedLineIndices] = useState<number[]>([]);
  const [showCategory, setShowCategory] = useState(true);
  const [copied, setCopied] = useState(false);

  const poemLines = useMemo(() => {
    if (!postcardPoem) return [] as Array<{ text: string; index: number; isBreak: boolean }>;
    return postcardPoem.content.split(/\r?\n/).map((raw, index) => ({
      text: raw,
      index,
      isBreak: raw.trim() === '',
    }));
  }, [postcardPoem]);

  const selectableIndices = useMemo(
    () => poemLines.filter((l) => !l.isBreak).map((l) => l.index),
    [poemLines]
  );

  useEffect(() => {
    if (!postcardPoem) return;
    const rawLines = postcardPoem.content.split(/\r?\n/);
    const nonEmpty = rawLines
      .map((line, index) => ({ line: line.trim(), index }))
      .filter((l) => l.line.length > 0);
    const excerptSet = new Set(
      (postcardPoem.excerpt || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
    );
    const matched = nonEmpty
      .filter((l) => excerptSet.has(l.line))
      .map((l) => l.index);
    setSelectedLineIndices(
      matched.length > 0 ? matched : nonEmpty.slice(0, 4).map((l) => l.index)
    );
    setMode('excerpt');
    setCopied(false);
  }, [postcardPoem]);

  const selectedPoemText = useMemo(() => {
    if (selectedLineIndices.length === 0) return '';
    const selectedSet = new Set(selectedLineIndices);
    const out: string[] = [];
    let pendingBreak = false;
    for (const line of poemLines) {
      if (line.isBreak) {
        if (out.length > 0) pendingBreak = true;
        continue;
      }
      if (selectedSet.has(line.index)) {
        if (pendingBreak) {
          out.push('');
          pendingBreak = false;
        }
        out.push(line.text);
      }
    }
    return out.join('\n');
  }, [poemLines, selectedLineIndices]);

  const toggleLine = (lineIndex: number) => {
    setSelectedLineIndices((prev) => {
      if (prev.includes(lineIndex)) {
        return prev.filter((i) => i !== lineIndex);
      }
      return [...prev, lineIndex].sort((a, b) => a - b);
    });
  };

  const activeText = !postcardPoem
    ? ''
    : mode === 'full'
      ? postcardPoem.content
      : mode === 'custom'
        ? selectedPoemText
        : postcardPoem.excerpt || extractFirstLines(postcardPoem.content, 4);

  const hasCustomEmpty = mode === 'custom' && selectedLineIndices.length === 0;

  const template = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const permanentUrl = postcardPoem ? getPermanentPoemUrl(postcardPoem.slug) : '';
  const shareUrl = permanentUrl
    ? `${permanentUrl}${permanentUrl.includes('?') ? '&' : '?'}source=share`
    : '';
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

  if (!postcardPoem) {
    return <AnimatePresence />;
  }

  const downloadImage = (format: 'png' | 'jpeg') => {
    if (hasCustomEmpty) {
      showToast('Select at least one line from the poem first.', 'error');
      return;
    }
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
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      trackShare(postcardPoem);
      showToast('Read-only share link copied.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed. Please copy the link manually.', 'error');
    }
  };

  const authorSig = postcardPoem.isDemo ? bookSettings.authorName : postcardPoem.authorPenName;
  const shareText = `"${postcardPoem.title}" — ${authorSig}\n\n${activeText.slice(0, 220)}\n\nRead in Magical Love (no sign-in needed): ${shareUrl}`;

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
              url: shareUrl,
              files: [file],
            });
            return true;
          }
        }
      }
      await navigator.share({
        title: `${postcardPoem.title} — Magical Love`,
        text: shareText,
        url: shareUrl,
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
    if (hasCustomEmpty) {
      showToast('Select at least one line from the poem first.', 'error');
      return;
    }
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
    if (hasCustomEmpty) {
      showToast('Select at least one line from the poem first.', 'error');
      return;
    }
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
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(`"${postcardPoem.title}" — ${authorSig}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  return (
    <AnimatePresence>
      <motion.div
        key={postcardPoem.poemId}
        role="dialog"
        aria-modal="true"
        aria-labelledby="postcard-studio-title"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 flex items-start sm:items-center justify-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.965 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[1060px] rounded-[22px] sm:rounded-[28px] bg-[#FCF9F4] dark:bg-[#191613] border border-[#B49A68]/45 dark:border-[#C9AF7C]/30 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.45)] my-auto overflow-hidden"
        >
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E5DDD0] dark:border-[#2B2622] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] tracking-[0.24em] uppercase text-[#8C3B2B] dark:text-[#C9AF7C]">
              Poetry Postcard Studio
            </p>
            <h2
              id="postcard-studio-title"
              className="font-editorial text-xl sm:text-2xl text-[#1F1B18] dark:text-[#F4EFE7] truncate"
            >
              {postcardPoem.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closePostcard}
            aria-label="Close postcard studio"
            className="p-2 shrink-0 rounded-full text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live Rendered High-Resolution Preview */}
          <div className="lg:col-span-6 p-4 sm:p-8 bg-[#F2ECE1]/70 dark:bg-[#13110F] flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#E5DDD0] dark:border-[#2B2622]">
            <canvas
              ref={canvasRef}
              className="max-h-[300px] sm:max-h-[520px] w-auto max-w-full rounded-2xl shadow-xl border border-[#DFD6C7]/70 dark:border-[#2E2924]"
            />
          </div>

          {/* Right: Customization & Share Controls */}
          <div className="lg:col-span-6 p-4 sm:p-8 space-y-5 sm:space-y-6 lg:max-h-[78vh] lg:overflow-y-auto">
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
                    className={`px-3 py-2.5 rounded-xl text-left text-xs border flex items-center gap-2.5 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                      templateId === t.id
                        ? 'border-[#1F1B18] dark:border-[#EFEAE2] bg-[#F2ECE1] dark:bg-[#24201C] font-medium shadow-[0_6px_16px_-10px_rgba(31,27,24,0.22)]'
                        : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] dark:hover:border-[#C9AF7C]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/15"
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
              <div className="flex flex-wrap items-center gap-2 mb-3">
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
                    className={`btn-luxury px-4 py-1.5 rounded-full text-xs border cursor-pointer ${
                      mode === opt.id
                        ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412] dark:border-[#EFEAE2]'
                        : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#B49A68]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {mode === 'custom' && (
                <div className="rounded-2xl border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FAF7F2]/60 dark:bg-[#161412]/70 overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-[#E5DDD0] dark:border-[#2B2622] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[#7A6F64] dark:text-[#9C9185]">
                      <Lock className="w-3 h-3 text-[#8C3B2B] dark:text-[#C9735B]" />
                      Select lines from the original poem · Read-only
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#8A7E72] dark:text-[#968A7E] tabular-nums">
                        {selectedLineIndices.length}/{selectableIndices.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedLineIndices(selectableIndices.slice(0, 4))}
                        className="underline decoration-[#DFD6C7] dark:decoration-[#3A332C] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] cursor-pointer"
                      >
                        First 4
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedLineIndices(selectableIndices)}
                        className="underline decoration-[#DFD6C7] dark:decoration-[#3A332C] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] cursor-pointer"
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedLineIndices([])}
                        className="underline decoration-[#DFD6C7] dark:decoration-[#3A332C] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div
                    role="group"
                    aria-label="Select original lines from the poem"
                    className="max-h-56 overflow-y-auto p-2.5 space-y-1 select-none"
                  >
                    {poemLines.map((line) => {
                      if (line.isBreak) {
                        return <div key={`br-${line.index}`} className="h-2.5" aria-hidden="true" />;
                      }
                      const isSelected = selectedLineIndices.includes(line.index);
                      return (
                        <button
                          key={line.index}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleLine(line.index)}
                          className={`w-full px-3 py-2 rounded-xl text-left text-sm font-verse leading-snug flex items-start gap-2.5 border transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-[#F2ECE1] dark:bg-[#24201C] border-[#B49A68]/60 dark:border-[#C9AF7C]/50 text-[#1F1B18] dark:text-[#F4EFE7]'
                              : 'bg-transparent border-transparent text-[#6D6152] dark:text-[#9C9185] hover:bg-[#F2ECE1]/60 dark:hover:bg-[#24201C]/50'
                          }`}
                        >
                          <span
                            className={`mt-1 w-4 h-4 rounded-md shrink-0 border flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'bg-[#8C3B2B] border-[#8C3B2B] dark:bg-[#C9735B] dark:border-[#C9735B] text-[#FAF7F2]'
                                : 'border-[#CFC3B2] dark:border-[#4A423A]'
                            }`}
                            aria-hidden="true"
                          >
                            {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <span className="whitespace-pre-wrap">{line.text}</span>
                        </button>
                      );
                    })}
                  </div>
                  {hasCustomEmpty && (
                    <p className="px-3.5 py-2 border-t border-[#E5DDD0] dark:border-[#2B2622] text-[11px] text-[#8C3B2B] dark:text-[#C9735B]">
                      Select at least one line from the poem to include on the postcard.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Typography & Aspect */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
                  Typography
                </label>
                <select
                  value={fontChoice}
                  onChange={(e) => setFontChoice(e.target.value as FontChoice)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#B49A68]"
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
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#B49A68]"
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
                  disabled={hasCustomEmpty}
                  onClick={() => downloadImage('png')}
                  className="btn-luxury px-4 py-2.5 rounded-full text-xs font-medium bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </button>
                <button
                  type="button"
                  disabled={hasCustomEmpty}
                  onClick={() => downloadImage('jpeg')}
                  className="btn-luxury px-4 py-2.5 rounded-full text-xs font-medium border border-[#1F1B18] dark:border-[#EFEAE2] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download JPG
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="btn-luxury px-3 py-2 rounded-full text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Native Share
                </button>
                <button
                  type="button"
                  onClick={handleInstagramShare}
                  className="btn-luxury px-3 py-2 rounded-full text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] cursor-pointer"
                >
                  Instagram Story
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={handleWhatsAppShare}
                  className="btn-luxury px-3 py-2 rounded-full text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] text-center"
                >
                  WhatsApp Status
                </a>
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackShare(postcardPoem)}
                  className="btn-luxury px-3 py-2 rounded-full text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] text-center"
                >
                  Telegram
                </a>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackShare(postcardPoem)}
                  className="btn-luxury px-3 py-2 rounded-full text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] text-center"
                >
                  Facebook
                </a>
                <button
                  type="button"
                  onClick={copyLink}
                  className="btn-luxury px-3 py-2 rounded-full text-xs border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
