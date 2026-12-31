import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Edit3,
  Heart,
  Linkedin,
  Link2,
  Maximize2,
  MessageSquare,
  Moon,
  Send,
  Share2,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  estimateReadingTime,
  formatEditorialDate,
  getPermanentPoemUrl,
} from '../lib/utils';
import { startPoemReadingTracker } from '../lib/analytics';
import { addCommentInDb, fetchCommentsForPoem } from '../services/firestoreService';
import { DEFAULT_AUTHOR_IMAGE } from '../data/demoCatalog';
import { MiniLovebird } from '../components/MiniLovebird';
import type { Poem, PoemComment } from '../types';

const BOOK_EASE = [0.22, 1, 0.36, 1] as const;

function DiamondFleuron({ revealed }: { revealed: boolean }) {
  return (
    <div className="flex items-center justify-center gap-4 my-7" aria-hidden="true">
      <motion.span
        initial={{ scaleX: 0, opacity: 0 }}
        animate={revealed ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
        transition={{ duration: 0.78, delay: 0.42, ease: BOOK_EASE }}
        className="w-14 sm:w-24 h-px bg-gradient-to-l from-[#B49A68] to-transparent dark:from-[#C9AF7C] origin-right"
      />
      <motion.svg
        width="30"
        height="16"
        viewBox="0 0 26 14"
        fill="none"
        initial={{ opacity: 0, scale: 0.7, rotate: -12 }}
        animate={revealed ? { opacity: 1, scale: 1, rotate: 0 } : { opacity: 0, scale: 0.7, rotate: -12 }}
        transition={{ duration: 0.62, delay: 0.36, ease: BOOK_EASE }}
        className="text-[#8C3B2B]/80 dark:text-[#D4B67B]/85 shrink-0 fleuron-breathe"
      >
        <path
          d="M13 1L17.5 7L13 13L8.5 7L13 1Z"
          stroke="currentColor"
          strokeWidth="0.9"
        />
        <circle cx="13" cy="7" r="1.4" fill="currentColor" />
        <path d="M1 7H6.5M19.5 7H25" stroke="currentColor" strokeWidth="0.8" />
      </motion.svg>
      <motion.span
        initial={{ scaleX: 0, opacity: 0 }}
        animate={revealed ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
        transition={{ duration: 0.78, delay: 0.42, ease: BOOK_EASE }}
        className="w-14 sm:w-24 h-px bg-gradient-to-r from-[#B49A68] to-transparent dark:from-[#C9AF7C] origin-left"
      />
    </div>
  );
}

export function HomePage({ coverRevealed = true }: { coverRevealed?: boolean }) {
  const {
    poems,
    navigate,
    firebaseUser,
    userProfile,
    isAdmin,
    authorMode,
    likedIds,
    toggleLike,
    openPostcard,
    recordRead,
    trackShare,
    prefs,
    updatePrefs,
    bookSettings,
    incrementCommentCount,
    showToast,
  } = useApp();

  const [birdLanding, setBirdLanding] = useState(true);
  useEffect(() => {
    if (!coverRevealed) {
      setBirdLanding(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setBirdLanding(false);
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [coverRevealed]);

  const [showAllContents, setShowAllContents] = useState(false);
  const [activeReelIndex, setActiveReelIndex] = useState(0);
  const [openNotesPoemId, setOpenNotesPoemId] = useState<string | null>(null);
  const [notesByPoem, setNotesByPoem] = useState<Record<string, PoemComment[]>>({});
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  const [isPoemsSectionVisible, setIsPoemsSectionVisible] = useState(false);
  const [authorImgFailed, setAuthorImgFailed] = useState(false);
  const authorPortraitSrc = bookSettings.authorImage || DEFAULT_AUTHOR_IMAGE;
  useEffect(() => {
    setAuthorImgFailed(false);
  }, [authorPortraitSrc]);
  const authorInitials = useMemo(
    () =>
      (bookSettings.authorName || 'A')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() || '')
        .join(''),
    [bookSettings.authorName]
  );

  const poemsSectionRef = useRef<HTMLElement>(null);
  const reelContainerRef = useRef<HTMLDivElement>(null);
  const reelPageRefs = useRef<(HTMLElement | null)[]>([]);

  const orderedBookPoems = useMemo(() => {
    const featured = poems.find((p) => p.isFeatured);
    if (!featured) return poems;
    return [featured, ...poems.filter((p) => p.poemId !== featured.poemId)];
  }, [poems]);

  // Track active poem as the reader scrolls naturally down the page
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-reel-index') ?? 0);
            setActiveReelIndex(idx);
          }
        });
      },
      { root: null, rootMargin: '-25% 0px -45% 0px', threshold: 0.05 }
    );
    reelPageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [orderedBookPoems]);

  // Only count embedded poem views & reading time when the reader actually scrolls to #poems
  useEffect(() => {
    const section = poemsSectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsPoemsSectionVisible(entry.isIntersecting);
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [orderedBookPoems.length]);

  useEffect(() => {
    if (!isPoemsSectionVisible || authorMode) return;
    const current = orderedBookPoems[activeReelIndex];
    if (!current) return;
    const timer = window.setTimeout(() => {
      recordRead(current);
    }, 1500);
    const stopTracking = startPoemReadingTracker({
      poemId: current.poemId,
      isAuthenticatedReader: Boolean(firebaseUser),
      isDemo: current.isDemo,
      status: current.status,
    });
    return () => {
      window.clearTimeout(timer);
      stopTracking();
    };
  }, [activeReelIndex, authorMode, firebaseUser, isPoemsSectionVisible, orderedBookPoems, recordRead]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollReelTo = (index: number) => {
    const bounded = Math.max(0, Math.min(orderedBookPoems.length - 1, index));
    setActiveReelIndex(bounded);
    reelPageRefs.current[bounded]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectContentPage = (index: number) => {
    scrollToSection('poems');
    window.setTimeout(() => {
      scrollReelTo(index);
    }, 260);
  };

  const handleToggleNotes = async (poem: Poem) => {
    if (openNotesPoemId === poem.poemId) {
      setOpenNotesPoemId(null);
      return;
    }
    setOpenNotesPoemId(poem.poemId);
    setNoteDraft('');
    setLoadingNotes(true);
    try {
      const list = await fetchCommentsForPoem(poem.poemId);
      setNotesByPoem((prev) => ({ ...prev, [poem.poemId]: list }));
    } finally {
      setLoadingNotes(false);
    }
  };

  const handlePostNote = async (e: React.FormEvent, poem: Poem) => {
    e.preventDefault();
    if (!firebaseUser) {
      showToast('Sign in with your Gmail account to leave a note.');
      navigate({ name: 'auth', mode: 'login' });
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Please sign in with your verified Gmail account to leave a note.', 'error');
      return;
    }
    if (!noteDraft.trim()) return;
    setPostingNote(true);
    try {
      const created = await addCommentInDb({
        poem,
        readerId: firebaseUser.uid,
        readerName: userProfile?.displayName || firebaseUser.displayName || 'Reader',
        content: noteDraft,
      });
      setNotesByPoem((prev) => ({
        ...prev,
        [poem.poemId]: [created, ...(prev[poem.poemId] || [])],
      }));
      incrementCommentCount(poem.poemId);
      setNoteDraft('');
      showToast('Your note has been added.');
    } catch {
      showToast('Unable to post note right now.', 'error');
    } finally {
      setPostingNote(false);
    }
  };

  const handleCopyPoemUrl = async (poem: Poem) => {
    try {
      const base = getPermanentPoemUrl(poem.slug);
      const shareUrl = `${base}${base.includes('?') ? '&' : '?'}source=share`;
      await navigator.clipboard.writeText(shareUrl);
      trackShare(poem);
      showToast('Read-only poem link copied — anyone can read without signing in.');
    } catch {
      showToast('Could not copy URL.', 'error');
    }
  };

  const visibleContents = showAllContents
    ? orderedBookPoems
    : orderedBookPoems.slice(0, 8);

  const aboutParagraphs = bookSettings.aboutBio
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const linkedinHref = bookSettings.linkedinUrl?.trim() || 'https://www.linkedin.com/';

  useEffect(() => {
    setAuthorImgFailed(false);
  }, [authorPortraitSrc]);

  return (
    <main className="paper-grain">
      {/* SECTION 1: OPEN EDITORIAL COVER — MAGICAL LOVE */}
      <section
        id="cover"
        className="relative w-full min-h-[min(76svh,720px)] flex flex-col justify-between max-w-[1160px] mx-auto px-5 sm:px-8 pt-10 pb-10 sm:pt-20 sm:pb-14"
      >
        {/* Subtle ambient radial glow directly on the open page */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-6 bottom-0 mx-auto max-w-3xl"
          style={{
            background:
              'radial-gradient(ellipse 65% 55% at 50% 42%, rgba(180,154,104,0.09) 0%, transparent 72%)',
          }}
        />

        <div className="h-2 sm:h-6" aria-hidden="true" />

        {/* Center Title, Perched Lovebird & Epigraph */}
        <div className="relative z-10 py-10 sm:py-16 text-center max-w-3xl mx-auto px-1">
          <div className="relative inline-flex flex-col items-center">
            {/* Small lovebird flies in as the cover opens and rests perched on Magical Love */}
            <motion.div
              initial={{ opacity: 0, x: -78, y: -56, scale: 0.52, rotate: -18 }}
              animate={
                coverRevealed
                  ? { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }
                  : { opacity: 0, x: -78, y: -56, scale: 0.52, rotate: -18 }
              }
              transition={{
                type: 'spring',
                stiffness: 150,
                damping: 16,
                mass: 0.85,
                delay: 0.28,
              }}
              className="relative z-20 -mb-2.5 sm:-mb-4 self-center sm:ml-6 will-change-transform pointer-events-none"
            >
              <MiniLovebird
                variant="perched"
                isMoving={birdLanding}
                className="w-12 h-10 sm:w-[68px] sm:h-[58px]"
                title="Small lovebird perched on Magical Love"
              />
            </motion.div>

            {/* Monumental Animated Title — Magical Love */}
            <h1 className="relative z-10 font-editorial italic font-normal text-[clamp(3rem,12vw,7.4rem)] leading-[0.98] tracking-[-0.025em] px-2 pb-2 flex flex-wrap items-baseline justify-center gap-x-[0.22em]">
              <motion.span
                initial={{ opacity: 0, y: 26, scale: 0.94, filter: 'blur(7px)' }}
                animate={
                  coverRevealed
                    ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
                    : { opacity: 0, y: 26, scale: 0.94, filter: 'blur(7px)' }
                }
                transition={{ duration: 0.9, delay: 0.08, ease: BOOK_EASE }}
                className={`inline-block magical-title-ink will-change-transform ${
                  coverRevealed ? 'is-revealed' : ''
                }`}
              >
                Magical
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 28, scale: 0.94, filter: 'blur(7px)' }}
                animate={
                  coverRevealed
                    ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
                    : { opacity: 0, y: 28, scale: 0.94, filter: 'blur(7px)' }
                }
                transition={{ duration: 0.95, delay: 0.2, ease: BOOK_EASE }}
                className={`inline-block magical-title-ink will-change-transform ${
                  coverRevealed ? 'is-revealed' : ''
                }`}
              >
                Love
              </motion.span>
            </h1>
          </div>

          <DiamondFleuron revealed={coverRevealed} />

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={coverRevealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: 0.78, delay: 0.52, ease: BOOK_EASE }}
            className="font-verse italic text-[clamp(1.05rem,2.4vw,1.4rem)] leading-[1.68] text-[#4F473F] dark:text-[#CFC4B6] max-w-md sm:max-w-lg mx-auto"
          >
            “A universe of feelings, a million ways to express.”
          </motion.p>
        </div>

        {/* Bottom Open Action Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={coverRevealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
          transition={{ duration: 0.68, delay: 0.64, ease: BOOK_EASE }}
          className="relative z-10 pt-6 sm:pt-7 border-t border-[#E5DDD0] dark:border-[#2B2622] grid grid-cols-1 sm:grid-cols-3 items-center gap-4 sm:gap-5"
        >
          <div className="order-2 sm:order-1 flex items-center justify-center sm:justify-start gap-2.5 text-[12px] text-[#7A6F64] dark:text-[#9C9185] tabular-nums">
            <span>
              {orderedBookPoems.length === 0
                ? 'First Edition'
                : `${orderedBookPoems.length} ${orderedBookPoems.length === 1 ? 'Poem' : 'Poems'}`}
            </span>
            <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
            <button
              type="button"
              onClick={() => scrollToSection('contents')}
              className="text-[#1F1B18] dark:text-[#EFEAE2] hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] underline underline-offset-4 decoration-[#B49A68]/60 dark:decoration-[#C9AF7C]/50 transition-colors cursor-pointer"
            >
              View Contents
            </button>
          </div>

          <div className="order-1 sm:order-2 flex justify-center">
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => scrollToSection('poems')}
              className="btn-luxury w-full sm:w-auto justify-center px-8 sm:px-9 py-3 sm:py-3.5 rounded-full text-[12px] uppercase tracking-[0.14em] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9AF7C] dark:hover:text-[#141210] inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
            >
              Begin Reading
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>

          <div className="order-3 flex justify-center sm:justify-end">
            <div
              role="group"
              aria-label="Reading light mode"
              className="inline-flex items-center p-1 rounded-full bg-[#F2ECE1] dark:bg-[#221E1A] border border-[#E5DDD0] dark:border-[#2B2622] text-[12px]"
            >
              <button
                type="button"
                onClick={() => updatePrefs({ theme: 'light' })}
                aria-pressed={prefs.theme === 'light'}
                className={`px-3.5 py-1.5 sm:py-1 rounded-full inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  prefs.theme === 'light'
                    ? 'bg-[#FCF9F4] text-[#1F1B18] shadow-[0_2px_6px_rgba(31,27,24,0.08)]'
                    : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                }`}
              >
                <Sun className="w-3 h-3" />
                Daylight
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ theme: 'dark' })}
                aria-pressed={prefs.theme === 'dark'}
                className={`px-3.5 py-1.5 sm:py-1 rounded-full inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  prefs.theme === 'dark'
                    ? 'bg-[#161412] text-[#EFEAE2] shadow-[0_2px_8px_rgba(0,0,0,0.35)]'
                    : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                }`}
              >
                <Moon className="w-3 h-3" />
                Evening
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* SECTION 2: ABOUT THE AUTHOR WITH PORTRAIT */}
      <motion.section
        id="about"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.65, ease: BOOK_EASE }}
        className="max-w-[1040px] mx-auto px-5 sm:px-8 py-14 sm:py-24 border-t border-[#E5DDD0] dark:border-[#2B2622]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          {/* Author Portrait */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-[340px] lg:max-w-none aspect-[3/4] rounded-[24px] overflow-hidden border border-[#DFD6C7] dark:border-[#2E2924] bg-[#F2ECE1] dark:bg-[#1E1A17]">
              {!authorImgFailed && authorPortraitSrc ? (
                <img
                  src={authorPortraitSrc}
                  alt={`Portrait of ${bookSettings.authorName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setAuthorImgFailed(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F2ECE1] to-[#E5DDD0] dark:from-[#221E1A] dark:to-[#191613] text-center p-6">
                  <span className="font-editorial italic text-6xl text-[#8C3B2B] dark:text-[#C9AF7C]">
                    {authorInitials}
                  </span>
                  <span className="mt-2 font-editorial text-lg text-[#4F473F] dark:text-[#CFC4B6]">
                    {bookSettings.authorName}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Author Biography */}
          <div className="lg:col-span-7 text-center lg:text-left">
            <h2 className="font-editorial text-3xl sm:text-[42px] leading-tight text-[#1F1B18] dark:text-[#F4EFE7]">
              {bookSettings.aboutHeading}
            </h2>
            <p className="mt-2 font-editorial italic text-xl sm:text-2xl text-[#4F473F] dark:text-[#CFC4B6]">
              {bookSettings.authorName}
            </p>
            {bookSettings.authorSubtitle && (
              <p className="mt-1 text-[12px] tracking-[0.06em] text-[#8A7E72] dark:text-[#968A7E]">
                {bookSettings.authorSubtitle}
              </p>
            )}

            <div className="gilded-rule w-28 mx-auto lg:mx-0 my-7" aria-hidden="true" />

            <div className="space-y-5 font-verse text-[16px] sm:text-[17px] leading-[1.95] text-[#2F2A25] dark:text-[#E5DED4] text-left">
              {aboutParagraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            <div className="mt-9 pt-6 border-t border-[#EAE2D6] dark:border-[#26211D] flex flex-wrap items-center justify-center lg:justify-start gap-4 text-[12px]">
              <a
                href={linkedinHref}
                target="_blank"
                rel="noreferrer"
                className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] hover:text-[#8C3B2B] dark:hover:text-[#D4B67B]"
              >
                <Linkedin className="w-3.5 h-3.5" />
                Connect on LinkedIn
              </a>

              {isAdmin && authorMode && (
                <button
                  type="button"
                  onClick={() => navigate({ name: 'studio', tab: 'book' })}
                  className="btn-luxury inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-[#8C3B2B] dark:text-[#C9735B] border border-[#8C3B2B]/40 dark:border-[#C9735B]/40 hover:bg-[#8C3B2B] hover:text-[#FAF7F2] dark:hover:bg-[#C9735B] dark:hover:text-[#161412] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit About
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.section>

      {/* PAGE 3: CONTENTS (INDEX OF PAGES) */}
      <motion.section
        id="contents"
        initial={{ opacity: 0, y: 22 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.6, ease: BOOK_EASE }}
        className="max-w-[920px] mx-auto px-3.5 sm:px-6 py-12 sm:py-20 border-t border-[#E5DDD0] dark:border-[#2B2622]"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C3B2B] dark:text-[#C9735B] mb-2">
              Contents
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7]">
              Index of Pages
            </h2>
          </div>

          {orderedBookPoems.length > 0 && (
            <button
              type="button"
              onClick={() => navigate({ name: 'read' })}
              className="text-[12px] uppercase tracking-[0.14em] text-[#8C3B2B] dark:text-[#C9735B] hover:underline self-start sm:self-auto cursor-pointer"
            >
              Open Full-Screen Reels →
            </button>
          )}
        </div>

        {orderedBookPoems.length === 0 ? (
          <div className="py-12 sm:py-16 text-center">
            <p className="font-editorial italic text-2xl sm:text-3xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
              The collection awaits its first poem
            </p>
            <p className="font-verse text-[15px] text-[#7A6F64] dark:text-[#9C9185] max-w-md mx-auto leading-relaxed">
              Original poems will appear in this index and open into readable pages as soon as they
              are published.
            </p>
            {isAdmin && authorMode && (
              <button
                type="button"
                onClick={() => navigate({ name: 'studio', tab: 'compose' })}
                className="btn-luxury mt-7 inline-flex items-center gap-2 px-7 py-2.5 rounded-full text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Compose First Poem
              </button>
            )}
          </div>
        ) : (
          <ol className="divide-y divide-[#EAE2D6] dark:divide-[#26211D] border-y border-[#E5DDD0] dark:border-[#2B2622]">
            {visibleContents.map((poem, idx) => {
              const firstLine =
                poem.content
                  .split('\n')
                  .map((l) => l.trim())
                  .find((l) => l.length > 0) || poem.excerpt;
              const isSelected = idx === activeReelIndex;
              return (
                <motion.li
                  key={poem.poemId}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.4, delay: Math.min(idx * 0.045, 0.3), ease: BOOK_EASE }}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectContentPage(idx)}
                    className={`w-full text-left py-4 sm:py-5 px-2.5 sm:px-5 rounded-2xl my-1 flex items-start sm:items-baseline justify-between gap-3 sm:gap-6 group transition-all duration-250 cursor-pointer sm:hover:translate-x-1 ${
                      isSelected
                        ? 'bg-[#F2ECE1]/75 dark:bg-[#221E1A]/80 shadow-[0_6px_18px_-14px_rgba(31,27,24,0.2)]'
                        : 'hover:bg-[#F2ECE1]/50 dark:hover:bg-[#1B1815]/75'
                    }`}
                  >
                    <div className="flex items-start sm:items-baseline gap-3 sm:gap-6 min-w-0 flex-1">
                      <span className="text-[12px] text-[#8C3B2B] dark:text-[#C9735B] tabular-nums shrink-0 font-medium pt-1 sm:pt-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="font-editorial text-[20px] sm:text-[26px] leading-snug text-[#1F1B18] dark:text-[#F4EFE7] group-hover:text-[#8C3B2B] dark:group-hover:text-[#C9735B] transition-colors block break-words">
                          {poem.title}
                        </span>
                        <p className="font-verse italic text-[13px] sm:text-[14px] text-[#7A6F64] dark:text-[#9C9185] truncate mt-0.5">
                          {firstLine}
                        </p>
                        <p className="text-[12px] text-[#8A7E72] dark:text-[#968A7E] mt-1">
                          {poem.category} · {estimateReadingTime(poem.content)}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] sm:text-[12px] text-[#8A7E72] dark:text-[#968A7E] group-hover:text-[#8C3B2B] dark:group-hover:text-[#C9735B] tabular-nums shrink-0 whitespace-nowrap pt-1.5 sm:pt-0 transition-transform duration-200 sm:group-hover:translate-x-0.5">
                      Read →
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </ol>
        )}

        {orderedBookPoems.length > 8 && (
          <div className="mt-6 flex items-center justify-between text-[13px]">
            <button
              type="button"
              onClick={() => setShowAllContents((v) => !v)}
              className="text-[#7A6F64] dark:text-[#9C9185] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] underline underline-offset-4 cursor-pointer"
            >
              {showAllContents
                ? 'Show fewer poems'
                : `Show all ${orderedBookPoems.length} poems`}
            </button>
          </div>
        )}
      </motion.section>

      {/* PAGE 4+: OPEN SEAMLESS POETRY STREAM */}
      {orderedBookPoems.length === 0 ? (
        <section
          id="poems"
          className="border-t border-[#E5DDD0] dark:border-[#2B2622] py-16 sm:py-24"
        >
          <div className="max-w-[720px] mx-auto px-5 sm:px-6 text-center">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C3B2B] dark:text-[#C9735B] mb-3">
              Poems of Magical Love
            </p>
            <h2 className="font-editorial italic text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
              New verses coming soon
            </h2>
            <p className="font-verse italic text-[16px] text-[#7A6F64] dark:text-[#9C9185] max-w-md mx-auto">
              Every verse here is reserved solely for original poetry. Check back soon to read,
              like, leave notes, and share postcards.
            </p>
          </div>
        </section>
      ) : (
        <section
          id="poems"
          ref={poemsSectionRef}
          className="border-t border-[#E5DDD0] dark:border-[#2B2622] py-14 sm:py-20"
        >
          <div className="max-w-[920px] mx-auto px-5 sm:px-8">
            {/* Poems Section Header Controls */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E5DDD0] dark:border-[#2B2622]">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C3B2B] dark:text-[#C9AF7C] mb-1.5">
                  Poems
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7]">
                  Magical Love
                </h2>
              </div>

              <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2 text-[12px]">
                <span className="text-[#7A6F64] dark:text-[#9C9185] tabular-nums whitespace-nowrap">
                  {activeReelIndex + 1} of {orderedBookPoems.length}
                </span>
                <div className="flex items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    disabled={activeReelIndex === 0}
                    onClick={() => scrollReelTo(activeReelIndex - 1)}
                    aria-label="Previous poem page"
                    className="p-2.5 rounded-full border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] disabled:opacity-35 hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    disabled={activeReelIndex >= orderedBookPoems.length - 1}
                    onClick={() => scrollReelTo(activeReelIndex + 1)}
                    aria-label="Next poem page"
                    className="p-2.5 rounded-full border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] disabled:opacity-35 hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </motion.button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate({
                        name: 'read',
                        slug: orderedBookPoems[activeReelIndex]?.slug,
                      })
                    }
                    className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer whitespace-nowrap"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Full Screen</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Continuous Open Poetry Stream */}
            <div
              ref={reelContainerRef}
              className="divide-y divide-[#E5DDD0] dark:divide-[#2B2622]"
            >
              {orderedBookPoems.map((poem, idx) => {
                const isLiked = likedIds.has(poem.poemId);
                const isNotesOpen = openNotesPoemId === poem.poemId;
                const notesList = notesByPoem[poem.poemId] || [];
                const displayNoteCount = Math.max(poem.commentCount ?? 0, notesList.length);

                return (
                  <motion.article
                    key={poem.poemId}
                    data-reel-index={idx}
                    ref={(el) => {
                      reelPageRefs.current[idx] = el;
                    }}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.08 }}
                    transition={{ duration: 0.5, ease: BOOK_EASE }}
                    className="scroll-mt-20 sm:scroll-mt-24 flex flex-col justify-between py-12 sm:py-16"
                  >
                    {/* Top Metadata Line */}
                    <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pb-4 text-[11px] sm:text-[12px] text-[#7A6F64] dark:text-[#9C9185]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                        <span className="uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#8C3B2B] dark:text-[#C9735B] font-medium whitespace-nowrap">
                          Poem {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{poem.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">{estimateReadingTime(poem.content)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate({ name: 'poem', slug: poem.slug })}
                        className="hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open poem →
                      </button>
                    </div>

                    {/* Full Unclipped Poem Canvas Flowing With the Page */}
                    <div className="py-7 sm:py-10 px-1 sm:px-2">
                      <header className="text-center mb-7 sm:mb-8">
                        <h3 className="font-editorial text-[clamp(1.75rem,4.5vw,2.9rem)] leading-[1.14] text-[#1F1B18] dark:text-[#F4EFE7]">
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'poem', slug: poem.slug })}
                            className="hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer"
                          >
                            {poem.title}
                          </button>
                        </h3>
                        {poem.subtitle && (
                          <p className="font-verse italic text-[14px] sm:text-[15px] text-[#7A6F64] dark:text-[#9C9185] mt-1.5">
                            {poem.subtitle}
                          </p>
                        )}
                        <div className="gilded-rule w-24 sm:w-28 mx-auto mt-5" aria-hidden="true" />
                      </header>

                      <div className="w-full sm:w-fit max-w-full mx-auto">
                        <div className="font-verse poem-stanzas text-[clamp(0.98rem,2vw,1.2rem)] leading-[1.92] sm:leading-[2.05] text-[#2F2A25] dark:text-[#E5DED4]">
                          {poem.content}
                        </div>

                        <div className="mt-8 sm:mt-9 flex items-center justify-end gap-3">
                          <span className="w-6 h-px bg-[#B49A68]/60 dark:bg-[#C9AF7C]/50" aria-hidden="true" />
                          <p className="font-editorial italic text-[16px] sm:text-[17px] text-[#6D6152] dark:text-[#B8AB9C]">
                            {poem.isDemo ? bookSettings.authorName : poem.authorPenName}
                          </p>
                        </div>
                      </div>

                      {/* Expandable Authentic Reader Notes Drawer */}
                      <AnimatePresence initial={false}>
                        {isNotesOpen && (
                          <motion.div
                            key={`notes-${poem.poemId}`}
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.28, ease: BOOK_EASE }}
                            className="overflow-hidden"
                          >
                            <div className="max-w-lg mx-auto mt-8 pt-6 border-t border-[#EAE2D6] dark:border-[#26211D]">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#8C3B2B] dark:text-[#C9735B] mb-3">
                            Reader Notes ({displayNoteCount})
                          </p>

                            <form
                              onSubmit={(e) => handlePostNote(e, poem)}
                              className="flex items-center gap-2 mb-4"
                            >
                              <input
                                type="text"
                                maxLength={600}
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                placeholder={
                                  firebaseUser
                                    ? 'Write a thoughtful note on this page...'
                                    : 'Sign in with Gmail to leave a note...'
                                }
                                className="min-w-0 flex-1 px-4 py-2 rounded-full text-[13px] bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#B49A68] dark:focus:border-[#C9AF7C]"
                              />
                              <button
                                type="submit"
                                disabled={postingNote}
                                className="btn-luxury shrink-0 px-4 sm:px-5 py-2 rounded-full text-[12px] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Post
                              </button>
                            </form>

                          {loadingNotes ? (
                            <p className="text-[12px] text-[#8A7E72] dark:text-[#968A7E]">
                              Loading notes...
                            </p>
                          ) : notesList.length === 0 ? (
                            <p className="text-[12px] text-[#8A7E72] dark:text-[#968A7E]">
                              No notes yet. Be the first reader to leave a note on this poem.
                            </p>
                          ) : (
                            <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                              {notesList.map((n) => (
                                <div
                                  key={n.commentId}
                                  className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#161412] border border-[#EAE2D6] dark:border-[#26211D]"
                                >
                                  <div className="flex items-center justify-between text-[11px] text-[#8A7E72] dark:text-[#968A7E] mb-1">
                                    <span className="font-medium text-[#1F1B18] dark:text-[#EFEAE2]">
                                      {n.readerName}
                                    </span>
                                    <span>{formatEditorialDate(n.createdAt)}</span>
                                  </div>
                                  <p className="text-[13px] text-[#2F2A25] dark:text-[#E5DED4] whitespace-pre-wrap">
                                    {n.content}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Bottom Authentic Like, Note, and Share Bar */}
                    <footer className="shrink-0 pt-4 border-t border-[#EAE2D6] dark:border-[#26211D] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-[12px]">
                      <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-3">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => toggleLike(poem)}
                          className={`btn-luxury justify-center inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-full border cursor-pointer whitespace-nowrap ${
                            isLiked
                              ? 'border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B] bg-[#8C3B2B]/6 dark:bg-[#C9735B]/10'
                              : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                          }`}
                        >
                          <motion.span
                            key={isLiked ? 'liked' : 'unliked'}
                            initial={{ scale: isLiked ? 0.7 : 1 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                            className="inline-flex"
                          >
                            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                          </motion.span>
                          <span>Like</span>
                          <span className="tabular-nums">({poem.likeCount})</span>
                        </motion.button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => handleToggleNotes(poem)}
                          className={`btn-luxury justify-center inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-full border cursor-pointer whitespace-nowrap ${
                            isNotesOpen
                              ? 'border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B] bg-[#8C3B2B]/6 dark:bg-[#C9735B]/10'
                              : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                          }`}
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Note</span>
                          <span className="tabular-nums">({displayNoteCount})</span>
                        </motion.button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPostcard(poem)}
                          className="btn-luxury flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer whitespace-nowrap"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share Postcard</span>
                        </button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => handleCopyPoemUrl(poem)}
                          aria-label="Copy poem link"
                          className="shrink-0 w-10 h-10 sm:w-auto sm:h-auto sm:p-2.5 inline-flex items-center justify-center rounded-full border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
                        >
                          <Link2 className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </footer>
                  </motion.article>
                );
              })}
            </div>

            <p className="mt-8 text-center text-[11px] uppercase tracking-[0.16em] text-[#8A7E72] dark:text-[#968A7E]">
              Scroll down naturally to read every poem · No sign-in needed to read · Gmail sign-in to like or leave a note
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
