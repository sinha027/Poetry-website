import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Heart,
  Linkedin,
  Link2,
  MessageSquare,
  Moon,
  Send,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  estimateReadingTime,
  formatEditorialDate,
  getPermanentPoemUrl,
} from '../lib/utils';
import { addCommentInDb, fetchCommentsForPoem } from '../services/firestoreService';
import type { Poem, PoemComment } from '../types';

const PAGE_SURFACE_VARIANTS = [
  'bg-[#FAF7F2] dark:bg-[#161412]',
  'bg-[#F6F1E8] dark:bg-[#191613]',
  'bg-[#FCF9F4] dark:bg-[#151311]',
  'bg-[#F3ECE0] dark:bg-[#1B1815]',
];

export function VerticalReaderPage({
  initialSlug,
  collectionId,
}: {
  initialSlug?: string;
  collectionId?: string;
}) {
  const {
    poems,
    collections,
    navigate,
    firebaseUser,
    userProfile,
    isAdmin,
    authorMode,
    prefs,
    toggleTheme,
    likedIds,
    toggleLike,
    openPostcard,
    recordRead,
    bookSettings,
    incrementCommentCount,
    showToast,
  } = useApp();

  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  // Authentic Reader Notes drawer state
  const [notesPoem, setNotesPoem] = useState<Poem | null>(null);
  const [notesList, setNotesList] = useState<PoemComment[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  const feedPoems = useMemo(() => {
    if (collectionId) {
      const col = collections.find((c) => c.collectionId === collectionId);
      if (col) {
        const ordered = col.poemIds
          .map((id) => poems.find((p) => p.poemId === id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));
        const extras = poems.filter(
          (p) => p.collectionId === col.collectionId && !col.poemIds.includes(p.poemId)
        );
        const combined = [...ordered, ...extras];
        if (combined.length > 0) return combined;
      }
    }
    const featured = poems.find((p) => p.isFeatured);
    if (!featured) return poems;
    return [featured, ...poems.filter((p) => p.poemId !== featured.poemId)];
  }, [collectionId, collections, poems]);

  useEffect(() => {
    if (!initialSlug) return;
    const idx = feedPoems.findIndex((p) => p.slug === initialSlug);
    if (idx > 0 && pageRefs.current[idx]) {
      pageRefs.current[idx]?.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
      setActiveIndex(idx);
    }
  }, [initialSlug, feedPoems]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idx = Number(entry.target.getAttribute('data-index') ?? 0);
            setActiveIndex(idx);
          }
        });
      },
      { root, threshold: 0.6 }
    );

    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [feedPoems]);

  useEffect(() => {
    const current = feedPoems[activeIndex];
    if (!current) return;
    const timer = window.setTimeout(() => {
      recordRead(current);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [activeIndex, feedPoems, recordRead]);

  const scrollToIndex = (nextIdx: number) => {
    const bounded = Math.max(0, Math.min(feedPoems.length - 1, nextIdx));
    pageRefs.current[bounded]?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (notesPoem) {
        if (e.key === 'Escape') setNotesPoem(null);
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      } else if (e.key === 'Escape') {
        navigate({ name: 'home' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const openNotesDrawer = async (poem: Poem) => {
    setNotesPoem(poem);
    setNoteText('');
    setLoadingNotes(true);
    try {
      const list = await fetchCommentsForPoem(poem.poemId);
      setNotesList(list);
    } finally {
      setLoadingNotes(false);
    }
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notesPoem) return;
    if (!firebaseUser) {
      showToast('Sign in with your Gmail account to leave a note.');
      navigate({ name: 'auth', mode: 'login' });
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Please sign in with your verified Gmail account to leave a note.', 'error');
      return;
    }
    if (!noteText.trim()) return;
    setPostingNote(true);
    try {
      const created = await addCommentInDb({
        poem: notesPoem,
        readerId: firebaseUser.uid,
        readerName: userProfile?.displayName || firebaseUser.displayName || 'Reader',
        content: noteText,
      });
      setNotesList((prev) => [created, ...prev]);
      incrementCommentCount(notesPoem.poemId);
      setNoteText('');
      showToast('Your note has been added.');
    } catch {
      showToast('Unable to post note right now.', 'error');
    } finally {
      setPostingNote(false);
    }
  };

  const fontSizeClass =
    prefs.fontSize === 'sm'
      ? 'text-[16px] sm:text-[18px]'
      : prefs.fontSize === 'lg'
        ? 'text-[20px] sm:text-[23px]'
        : prefs.fontSize === 'xl'
          ? 'text-[22px] sm:text-[26px]'
          : 'text-[clamp(1.0625rem,2.1vw,1.25rem)]';

  const fontFamilyClass =
    prefs.fontFamily === 'editorial'
      ? 'font-editorial'
      : prefs.fontFamily === 'ui'
        ? 'font-ui'
        : 'font-verse';

  const lineSpacingClass =
    prefs.lineSpacing === 'normal'
      ? 'leading-[1.75]'
      : prefs.lineSpacing === 'loose'
        ? 'leading-[2.2]'
        : 'leading-[2.02]';

  const copyLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(getPermanentPoemUrl(slug));
      showToast('Poem link copied — readers can open and read without signing in.');
    } catch {
      showToast('Unable to copy link automatically.', 'error');
    }
  };

  const goHomeSection = (id: 'cover' | 'contents' | 'about') => {
    navigate({ name: 'home' });
    window.setTimeout(() => {
      if (id === 'cover') window.scrollTo({ top: 0, behavior: 'smooth' });
      else document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const linkedinHref = bookSettings.linkedinUrl?.trim() || 'https://www.linkedin.com/';

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF7F2] dark:bg-[#161412] text-[#1F1B18] dark:text-[#EFEAE2]">
      {/* Minimal Book Navigation Top Bar */}
      <div className="fixed top-0 inset-x-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between bg-[#FAF7F2]/92 dark:bg-[#161412]/92 backdrop-blur-sm border-b border-[#E5DDD0]/75 dark:border-[#2B2622]/75">
        <button
          type="button"
          onClick={() => goHomeSection('cover')}
          className="inline-flex items-center gap-2 font-editorial italic text-[19px] sm:text-[21px] text-[#1F1B18] dark:text-[#F4EFE7] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>The Collection of Poems</span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-[12px] text-[#7A6F64] dark:text-[#9C9185]">
          <button
            type="button"
            onClick={() => goHomeSection('cover')}
            className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
          >
            Cover
          </button>
          <button
            type="button"
            onClick={() => goHomeSection('contents')}
            className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
          >
            Contents
          </button>
          <span className="text-[#8C3B2B] dark:text-[#C9735B] font-medium">Poems</span>
          <button
            type="button"
            onClick={() => goHomeSection('about')}
            className="hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
          >
            About
          </button>
        </nav>

        <div className="flex items-center gap-3 text-[12px] text-[#7A6F64] dark:text-[#9C9185] tabular-nums">
          <span className="hidden sm:inline">
            {feedPoems.length === 0 ? '0 Pages' : `Page ${activeIndex + 1} / ${feedPoems.length}`}
          </span>
          <a
            href={linkedinHref}
            target="_blank"
            rel="noreferrer"
            aria-label="Author LinkedIn"
            className="p-2 border border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors"
          >
            <Linkedin className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Daylight or Evening mode"
            className="p-2 border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer"
          >
            {prefs.theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#C9735B]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#8C3B2B]" />
            )}
          </button>
        </div>
      </div>

      {/* Desktop Prev/Next Page Controls */}
      {feedPoems.length > 0 && (
        <div className="hidden md:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 flex-col gap-2">
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous poem page"
            className="p-2.5 border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4]/90 dark:bg-[#1B1815]/90 disabled:opacity-30 hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex + 1)}
            disabled={activeIndex === feedPoems.length - 1}
            aria-label="Next poem page"
            className="p-2.5 border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4]/90 dark:bg-[#1B1815]/90 disabled:opacity-30 hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Full-Screen Reels Vertical Snap Scroll Pages */}
      {feedPoems.length === 0 ? (
        <div className="h-dvh w-full flex items-center justify-center px-6 pt-14">
          <div className="max-w-lg w-full border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-10 sm:p-14 text-center book-cover-shadow">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C3B2B] dark:text-[#C9735B] mb-3">
              Magical Love
            </p>
            <h1 className="font-editorial italic text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
              The First Poem Awaits
            </h1>
            <p className="font-verse text-[15px] text-[#7A6F64] dark:text-[#9C9185] leading-relaxed mb-8">
              Original poems will appear here page by page as soon as they are published.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goHomeSection('cover')}
                className="px-6 py-2.5 text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] cursor-pointer"
              >
                Return to Cover
              </button>
              {isAdmin && authorMode && (
                <button
                  type="button"
                  onClick={() => navigate({ name: 'studio', tab: 'compose' })}
                  className="px-5 py-2.5 text-sm border border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B] cursor-pointer"
                >
                  Compose First Poem
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="h-dvh w-full overflow-y-scroll verse-snap-container no-scrollbar"
        >
          {feedPoems.map((poem, index) => {
          const isLiked = likedIds.has(poem.poemId);
          const bgVariant = PAGE_SURFACE_VARIANTS[index % PAGE_SURFACE_VARIANTS.length];

          return (
            <section
              key={poem.poemId}
              data-index={index}
              ref={(el) => {
                pageRefs.current[index] = el;
              }}
              className={`min-h-dvh h-dvh w-full verse-snap-page paper-grain ${bgVariant} flex flex-col justify-between pt-18 pb-5 px-4 sm:px-8`}
            >
              {/* Framed Book Page */}
              <div className="relative max-w-[780px] w-full mx-auto flex-1 min-h-0 flex flex-col justify-between border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4]/92 dark:bg-[#1B1815]/92 px-6 sm:px-14 py-7 sm:py-10 book-cover-shadow">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 left-2.5 w-2.5 h-2.5 border-t border-l border-[#8C3B2B]/40 dark:border-[#C9735B]/40"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 right-2.5 w-2.5 h-2.5 border-t border-r border-[#8C3B2B]/40 dark:border-[#C9735B]/40"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2.5 left-2.5 w-2.5 h-2.5 border-b border-l border-[#8C3B2B]/40 dark:border-[#C9735B]/40"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2.5 right-2.5 w-2.5 h-2.5 border-b border-r border-[#8C3B2B]/40 dark:border-[#C9735B]/40"
                />

                {/* Page Header */}
                <header className="shrink-0 pb-5 border-b border-[#EAE2D6] dark:border-[#26211D] text-center">
                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[12px] text-[#8A7E72] dark:text-[#968A7E] mb-2 tabular-nums">
                    <span className="text-[#8C3B2B] dark:text-[#C9735B]">
                      Page {index + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{poem.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{estimateReadingTime(poem.content)}</span>
                  </div>

                  <h1 className="font-editorial text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7] leading-tight">
                    {poem.title}
                  </h1>
                  {poem.subtitle && (
                    <p className="font-verse italic text-[15px] text-[#7A6F64] dark:text-[#9C9185] mt-1.5">
                      {poem.subtitle}
                    </p>
                  )}
                </header>

                {/* Complete Uncropped Poem Stanzas */}
                <div className="flex-1 min-h-0 overflow-y-auto py-7 px-2">
                  <div className="w-fit max-w-full mx-auto">
                    <div
                      className={`${fontFamilyClass} poem-stanzas ${fontSizeClass} ${lineSpacingClass} text-[#2F2A25] dark:text-[#E5DED4]`}
                    >
                      {poem.content}
                    </div>
                    <p className="mt-8 text-right font-verse italic text-[14px] text-[#7A6F64] dark:text-[#9C9185]">
                      — {poem.isDemo ? bookSettings.authorName : poem.authorPenName}
                    </p>
                  </div>
                </div>

                {/* Clean Authentic Like, Note, Share Bar */}
                <footer className="shrink-0 pt-4 border-t border-[#EAE2D6] dark:border-[#26211D] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleLike(poem)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] border transition-colors cursor-pointer ${
                        isLiked
                          ? 'border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B]'
                          : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#8C3B2B] dark:hover:border-[#C9735B]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      <span>Like</span>
                      <span className="tabular-nums">({poem.likeCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNotesDrawer(poem)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Note</span>
                      <span className="tabular-nums">({poem.commentCount ?? 0})</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPostcard(poem)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share Postcard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => copyLink(poem.slug)}
                      aria-label="Copy permanent poem link"
                      className="p-2 border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer"
                    >
                      <Link2 className="w-4 h-4" />
                    </button>
                  </div>
                </footer>
              </div>

              {/* Quiet Scroll Hint */}
              <div className="shrink-0 pt-2 text-center text-[11px] tracking-[0.14em] uppercase text-[#8A7E72] dark:text-[#968A7E]">
                {index < feedPoems.length - 1
                  ? 'Scroll or swipe up for next page'
                  : 'End of Magical Love'}
              </div>
            </section>
          );
        })}
      </div>
      )}

      {/* Authentic Reader Notes Slide-Up Drawer */}
      {notesPoem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reader Notes"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
        >
          <div className="w-full sm:max-w-lg bg-[#FCF9F4] dark:bg-[#1B1815] border-t sm:border border-[#DFD6C7] dark:border-[#2E2924] max-h-[80vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#E5DDD0] dark:border-[#2B2622] flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#8C3B2B] dark:text-[#C9735B]">
                  Reader Notes
                </p>
                <h2 className="font-editorial text-xl text-[#1F1B18] dark:text-[#F4EFE7]">
                  {notesPoem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setNotesPoem(null)}
                aria-label="Close notes"
                className="p-1.5 text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {loadingNotes ? (
                <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">Loading notes...</p>
              ) : notesList.length === 0 ? (
                <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
                  No notes yet. Leave the first authentic reflection on this poem.
                </p>
              ) : (
                notesList.map((n) => (
                  <div
                    key={n.commentId}
                    className="p-4 border border-[#EAE2D6] dark:border-[#26211D] bg-[#FAF7F2] dark:bg-[#161412]"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#8A7E72] dark:text-[#968A7E] mb-1.5">
                      <span className="font-medium text-[#1F1B18] dark:text-[#F4EFE7]">
                        {n.readerName}
                      </span>
                      <span>{formatEditorialDate(n.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#2F2A25] dark:text-[#E5DED4] whitespace-pre-wrap leading-relaxed">
                      {n.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSubmitNote}
              className="p-4 border-t border-[#E5DDD0] dark:border-[#2B2622] flex gap-2"
            >
              <input
                type="text"
                maxLength={800}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={
                  firebaseUser
                    ? 'Leave a note on this poem...'
                    : 'Sign in with Gmail to leave a note...'
                }
                className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAF7F2] dark:bg-[#161412] border border-[#DFD6C7] dark:border-[#2E2924] focus:outline-none focus:border-[#8C3B2B] dark:focus:border-[#C9735B]"
              />
              <button
                type="submit"
                disabled={postingNote}
                className="px-4 py-2.5 text-[12px] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Post
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
