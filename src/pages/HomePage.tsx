import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { addCommentInDb, fetchCommentsForPoem } from '../services/firestoreService';
import type { Poem, PoemComment } from '../types';

function DiamondFleuron() {
  return (
    <div className="flex items-center justify-center gap-4 my-6" aria-hidden="true">
      <span className="w-12 sm:w-16 h-px bg-[#DFD6C7] dark:bg-[#2E2924]" />
      <svg
        width="26"
        height="14"
        viewBox="0 0 26 14"
        fill="none"
        className="text-[#8C3B2B]/75 dark:text-[#C9735B]/75 shrink-0"
      >
        <path
          d="M13 1L17.5 7L13 13L8.5 7L13 1Z"
          stroke="currentColor"
          strokeWidth="0.9"
        />
        <circle cx="13" cy="7" r="1.4" fill="currentColor" />
        <path d="M1 7H6.5M19.5 7H25" stroke="currentColor" strokeWidth="0.8" />
      </svg>
      <span className="w-12 sm:w-16 h-px bg-[#DFD6C7] dark:bg-[#2E2924]" />
    </div>
  );
}

function CornerBrackets() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 left-2.5 w-2.5 h-2.5 border-t border-l border-[#8C3B2B]/45 dark:border-[#C9735B]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 right-2.5 w-2.5 h-2.5 border-t border-r border-[#8C3B2B]/45 dark:border-[#C9735B]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 left-2.5 w-2.5 h-2.5 border-b border-l border-[#8C3B2B]/45 dark:border-[#C9735B]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 right-2.5 w-2.5 h-2.5 border-b border-r border-[#8C3B2B]/45 dark:border-[#C9735B]/45"
      />
    </>
  );
}

export function HomePage() {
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
    prefs,
    updatePrefs,
    bookSettings,
    incrementCommentCount,
    showToast,
  } = useApp();

  const [showAllContents, setShowAllContents] = useState(false);
  const [activeReelIndex, setActiveReelIndex] = useState(0);
  const [openNotesPoemId, setOpenNotesPoemId] = useState<string | null>(null);
  const [notesByPoem, setNotesByPoem] = useState<Record<string, PoemComment[]>>({});
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  const reelContainerRef = useRef<HTMLDivElement>(null);
  const reelPageRefs = useRef<(HTMLElement | null)[]>([]);

  const orderedBookPoems = useMemo(() => {
    const featured = poems.find((p) => p.isFeatured);
    if (!featured) return poems;
    return [featured, ...poems.filter((p) => p.poemId !== featured.poemId)];
  }, [poems]);

  // Track active poem inside the embedded Reels-style scroll container
  useEffect(() => {
    const root = reelContainerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idx = Number(entry.target.getAttribute('data-reel-index') ?? 0);
            setActiveReelIndex(idx);
          }
        });
      },
      { root, threshold: 0.55 }
    );
    reelPageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [orderedBookPoems]);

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
      await navigator.clipboard.writeText(getPermanentPoemUrl(poem.slug));
      showToast('Poem link copied — anyone can read without signing in.');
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

  return (
    <main className="paper-grain">
      {/* PAGE 1: FRONT COVER (BOOKPLATE) */}
      <section id="cover" className="max-w-[980px] mx-auto px-5 sm:px-6 pt-8 pb-16 sm:pt-12 sm:pb-20">
        <div className="border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-3 sm:p-5 book-cover-shadow">
          <div className="relative border border-[#E9E1D4] dark:border-[#28231F] px-6 sm:px-14 py-12 sm:py-16 min-h-[min(76svh,640px)] flex flex-col justify-between">
            <CornerBrackets />

            {/* Clean Book Top Breathing Space */}
            <div className="h-4" aria-hidden="true" />

            {/* Center Title & Epigraph */}
            <div className="py-12 sm:py-16 text-center max-w-2xl mx-auto">
              <h1 className="font-editorial italic font-normal text-[clamp(3.4rem,9.5vw,6.8rem)] leading-[0.94] tracking-[-0.025em] text-[#1F1B18] dark:text-[#F4EFE7]">
                Magical Love
              </h1>

              <DiamondFleuron />

              <p className="font-verse italic text-[clamp(1.0625rem,2.2vw,1.3125rem)] leading-relaxed text-[#4F473F] dark:text-[#C9BFB3] max-w-lg mx-auto">
                “A universe of feelings, a million ways to express.”
              </p>
            </div>

            {/* Bottom Cover Bar */}
            <div className="pt-7 border-t border-[#EAE2D6] dark:border-[#26211D] grid grid-cols-1 sm:grid-cols-3 items-center gap-5">
              <div className="flex items-center justify-center sm:justify-start gap-2.5 text-[12px] text-[#7A6F64] dark:text-[#9C9185] tabular-nums">
                <span>
                  {orderedBookPoems.length === 0
                    ? 'First Edition'
                    : `${orderedBookPoems.length} ${orderedBookPoems.length === 1 ? 'Poem' : 'Poems'}`}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => scrollToSection('contents')}
                  className="text-[#1F1B18] dark:text-[#EFEAE2] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] underline underline-offset-4 decoration-[#DFD6C7] dark:decoration-[#3A332C] transition-colors cursor-pointer"
                >
                  View Contents
                </button>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => scrollToSection('poems')}
                  className="px-7 py-3 text-[13px] tracking-[0.04em] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  Begin Reading
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex justify-center sm:justify-end">
                <div
                  role="group"
                  aria-label="Reading light mode"
                  className="inline-flex items-center p-0.5 bg-[#F2ECE1] dark:bg-[#221E1A] border border-[#E5DDD0] dark:border-[#2B2622] text-[12px]"
                >
                  <button
                    type="button"
                    onClick={() => updatePrefs({ theme: 'light' })}
                    aria-pressed={prefs.theme === 'light'}
                    className={`px-3 py-1 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      prefs.theme === 'light'
                        ? 'bg-[#FCF9F4] text-[#1F1B18] shadow-[0_1px_2px_rgba(31,27,24,0.06)]'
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
                    className={`px-3 py-1 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      prefs.theme === 'dark'
                        ? 'bg-[#161412] text-[#EFEAE2] shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
                        : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                    }`}
                  >
                    <Moon className="w-3 h-3" />
                    Evening
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PAGE 2: ABOUT THE AUTHOR (RIGHT AFTER FRONT PAGE) */}
      <section
        id="about"
        className="max-w-[920px] mx-auto px-5 sm:px-6 py-16 sm:py-20 border-t border-[#E5DDD0] dark:border-[#2B2622]"
      >
        <div className="border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-3 sm:p-4">
          <div className="relative border border-[#E9E1D4] dark:border-[#28231F] px-6 sm:px-14 py-12 sm:py-16">
            <CornerBrackets />

            <div className="max-w-2xl mx-auto text-center">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C3B2B] dark:text-[#C9735B] mb-3">
                Author’s Foreword
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7]">
                {bookSettings.aboutHeading}
              </h2>
              <p className="mt-2 font-editorial italic text-xl text-[#4F473F] dark:text-[#C9BFB3]">
                {bookSettings.authorName}
              </p>
              {bookSettings.authorSubtitle && (
                <p className="mt-1 text-[12px] tracking-[0.06em] text-[#8A7E72] dark:text-[#968A7E]">
                  {bookSettings.authorSubtitle}
                </p>
              )}

              <div className="w-10 h-px bg-[#DFD6C7] dark:bg-[#2E2924] mx-auto my-7" />

              <div className="space-y-5 font-verse text-[16px] sm:text-[17px] leading-[1.95] text-[#2F2A25] dark:text-[#E5DED4] text-left sm:text-center">
                {aboutParagraphs.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              <div className="mt-9 pt-6 border-t border-[#EAE2D6] dark:border-[#26211D] flex flex-wrap items-center justify-center gap-4 text-[12px]">
                <a
                  href={linkedinHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 border border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors"
                >
                  <Linkedin className="w-3.5 h-3.5" />
                  Connect on LinkedIn
                </a>

                {isAdmin && authorMode && (
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'studio', tab: 'book' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[#8C3B2B] dark:text-[#C9735B] border border-[#8C3B2B]/40 dark:border-[#C9735B]/40 hover:bg-[#8C3B2B] hover:text-[#FAF7F2] dark:hover:bg-[#C9735B] dark:hover:text-[#161412] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit About
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PAGE 3: CONTENTS (INDEX OF PAGES) */}
      <section
        id="contents"
        className="max-w-[920px] mx-auto px-5 sm:px-6 py-16 sm:py-20 border-t border-[#E5DDD0] dark:border-[#2B2622]"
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
          <div className="border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-10 sm:p-14 text-center">
            <p className="font-editorial italic text-2xl sm:text-3xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
              The pages await their first poem
            </p>
            <p className="font-verse text-[15px] text-[#7A6F64] dark:text-[#9C9185] max-w-md mx-auto leading-relaxed">
              Original poems will appear in this index and open into readable pages as soon as they
              are published.
            </p>
            {isAdmin && authorMode && (
              <button
                type="button"
                onClick={() => navigate({ name: 'studio', tab: 'compose' })}
                className="mt-7 inline-flex items-center gap-2 px-6 py-2.5 text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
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
                <li key={poem.poemId}>
                  <button
                    type="button"
                    onClick={() => handleSelectContentPage(idx)}
                    className={`w-full text-left py-5 px-2 sm:px-3 flex items-baseline justify-between gap-4 sm:gap-6 group transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F2ECE1]/65 dark:bg-[#221E1A]/75'
                        : 'hover:bg-[#F2ECE1]/45 dark:hover:bg-[#1B1815]/70'
                    }`}
                  >
                    <div className="flex items-baseline gap-4 sm:gap-6 min-w-0">
                      <span className="text-[12px] text-[#8C3B2B] dark:text-[#C9735B] tabular-nums shrink-0 font-medium">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <span className="font-editorial text-[22px] sm:text-[26px] leading-snug text-[#1F1B18] dark:text-[#F4EFE7] group-hover:text-[#8C3B2B] dark:group-hover:text-[#C9735B] transition-colors block">
                          {poem.title}
                        </span>
                        <p className="font-verse italic text-[14px] text-[#7A6F64] dark:text-[#9C9185] truncate mt-0.5">
                          {firstLine}
                        </p>
                        <p className="text-[12px] text-[#8A7E72] dark:text-[#968A7E] mt-1">
                          {poem.category} · {estimateReadingTime(poem.content)}
                        </p>
                      </div>
                    </div>
                    <span className="text-[12px] text-[#8A7E72] dark:text-[#968A7E] group-hover:text-[#8C3B2B] dark:group-hover:text-[#C9735B] tabular-nums shrink-0">
                      Page {idx + 1}
                    </span>
                  </button>
                </li>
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
                ? 'Show fewer pages'
                : `Show all ${orderedBookPoems.length} pages`}
            </button>
          </div>
        )}
      </section>

      {/* PAGE 4+: BOOK PAGES — REELS-STYLE VERTICAL SNAP-SCROLLING POETRY */}
      {orderedBookPoems.length === 0 ? (
        <section
          id="poems"
          className="border-t border-[#E5DDD0] dark:border-[#2B2622] bg-[#F2ECE1]/45 dark:bg-[#13110F] py-16 sm:py-20"
        >
          <div className="max-w-[920px] mx-auto px-5 sm:px-6">
            <div className="border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-3 sm:p-4 book-cover-shadow">
              <div className="relative border border-[#E9E1D4] dark:border-[#28231F] px-6 sm:px-14 py-16 text-center">
                <CornerBrackets />
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C3B2B] dark:text-[#C9735B] mb-3">
                  Pages of Magical Love
                </p>
                <h2 className="font-editorial italic text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
                  New verses coming soon
                </h2>
                <p className="font-verse italic text-[16px] text-[#7A6F64] dark:text-[#9C9185] max-w-md mx-auto">
                  Every page here is reserved solely for original poetry. Check back soon to read,
                  like, leave notes, and share postcards.
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section
          id="poems"
          className="border-t border-[#E5DDD0] dark:border-[#2B2622] bg-[#F2ECE1]/45 dark:bg-[#13110F] py-14 sm:py-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            {/* Book Pages Header Controls */}
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C3B2B] dark:text-[#C9735B] mb-1.5">
                  Poems · Scroll Page by Page
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7]">
                  Pages of Magical Love
                </h2>
              </div>

              <div className="flex items-center gap-2.5 text-[12px]">
                <span className="text-[#7A6F64] dark:text-[#9C9185] tabular-nums mr-1">
                  Page {activeReelIndex + 1} of {orderedBookPoems.length}
                </span>
                <button
                  type="button"
                  disabled={activeReelIndex === 0}
                  onClick={() => scrollReelTo(activeReelIndex - 1)}
                  aria-label="Previous poem page"
                  className="p-2 border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] disabled:opacity-35 hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={activeReelIndex >= orderedBookPoems.length - 1}
                  onClick={() => scrollReelTo(activeReelIndex + 1)}
                  aria-label="Next poem page"
                  className="p-2 border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] disabled:opacity-35 hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      name: 'read',
                      slug: orderedBookPoems[activeReelIndex]?.slug,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Full Screen</span>
                </button>
              </div>
            </div>

            {/* Reels-Like Vertical Snap-Scroll Book Pages Container */}
            <div
              ref={reelContainerRef}
              className="h-[min(82svh,760px)] overflow-y-scroll verse-snap-container no-scrollbar border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] book-cover-shadow"
            >
              {orderedBookPoems.map((poem, idx) => {
                const isLiked = likedIds.has(poem.poemId);
                const isNotesOpen = openNotesPoemId === poem.poemId;
                const notesList = notesByPoem[poem.poemId] || [];
                const displayNoteCount = Math.max(poem.commentCount ?? 0, notesList.length);

                return (
                  <article
                    key={poem.poemId}
                    data-reel-index={idx}
                    ref={(el) => {
                      reelPageRefs.current[idx] = el;
                    }}
                    className="min-h-full h-full verse-snap-page relative flex flex-col justify-between p-5 sm:p-10 border-b border-[#EAE2D6] dark:border-[#26211D]"
                  >
                    <CornerBrackets />

                    {/* Top Folio Line */}
                    <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EAE2D6] dark:border-[#26211D] text-[12px] text-[#7A6F64] dark:text-[#9C9185]">
                      <div className="flex items-center gap-2.5 tabular-nums">
                        <span className="uppercase tracking-[0.16em] text-[#8C3B2B] dark:text-[#C9735B] font-medium">
                          Poem {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{poem.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{estimateReadingTime(poem.content)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate({ name: 'poem', slug: poem.slug })}
                        className="hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer tabular-nums"
                      >
                        Page {idx + 1} of {orderedBookPoems.length}
                      </button>
                    </div>

                    {/* Center Scrollable Poem Canvas (Never Clips Long Verses) */}
                    <div className="flex-1 min-h-0 overflow-y-auto py-7 px-2">
                      <header className="text-center mb-8">
                        <h3 className="font-editorial text-[clamp(1.9rem,4.2vw,2.9rem)] leading-[1.12] text-[#1F1B18] dark:text-[#F4EFE7]">
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'poem', slug: poem.slug })}
                            className="hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer"
                          >
                            {poem.title}
                          </button>
                        </h3>
                        {poem.subtitle && (
                          <p className="font-verse italic text-[15px] text-[#7A6F64] dark:text-[#9C9185] mt-1.5">
                            {poem.subtitle}
                          </p>
                        )}
                        <div className="w-10 h-px bg-[#DFD6C7] dark:bg-[#2E2924] mx-auto mt-5" />
                      </header>

                      <div className="w-fit max-w-full mx-auto">
                        <div className="font-verse poem-stanzas text-[clamp(1.03rem,2vw,1.2rem)] leading-[2] text-[#2F2A25] dark:text-[#E5DED4]">
                          {poem.content}
                        </div>

                        <p className="mt-8 text-right font-verse italic text-[14px] text-[#7A6F64] dark:text-[#9C9185]">
                          — {poem.isDemo ? bookSettings.authorName : poem.authorPenName}
                        </p>
                      </div>

                      {/* Expandable Authentic Reader Notes Drawer */}
                      {isNotesOpen && (
                        <div className="max-w-lg mx-auto mt-8 pt-6 border-t border-[#EAE2D6] dark:border-[#26211D]">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#8C3B2B] dark:text-[#C9735B] mb-3">
                            Reader Notes ({displayNoteCount})
                          </p>

                          <form
                            onSubmit={(e) => handlePostNote(e, poem)}
                            className="flex gap-2 mb-4"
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
                              className="flex-1 px-3.5 py-2 text-[13px] bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#8C3B2B] dark:focus:border-[#C9735B]"
                            />
                            <button
                              type="submit"
                              disabled={postingNote}
                              className="px-4 py-2 text-[12px] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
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
                                  className="p-3 bg-[#FAF7F2] dark:bg-[#161412] border border-[#EAE2D6] dark:border-[#26211D]"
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
                      )}
                    </div>

                    {/* Bottom Authentic Like, Note, and Share Bar */}
                    <footer className="shrink-0 pt-4 border-t border-[#EAE2D6] dark:border-[#26211D] flex flex-wrap items-center justify-between gap-3 text-[12px]">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => toggleLike(poem)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 border transition-colors cursor-pointer ${
                            isLiked
                              ? 'border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B]'
                              : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                          <span>Like</span>
                          <span className="tabular-nums">({poem.likeCount})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleNotes(poem)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 border transition-colors cursor-pointer ${
                            isNotesOpen
                              ? 'border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B]'
                              : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                          }`}
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Note</span>
                          <span className="tabular-nums">({displayNoteCount})</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPostcard(poem)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share Postcard</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyPoemUrl(poem)}
                          aria-label="Copy poem link"
                          className="p-2 border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
                        >
                          <Link2 className="w-4 h-4" />
                        </button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>

            <p className="mt-4 text-center text-[11px] uppercase tracking-[0.16em] text-[#8A7E72] dark:text-[#968A7E]">
              Scroll vertically inside the book to turn pages · No sign-in needed to read · Gmail sign-in to like or leave a note
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
