import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Flag,
  Heart,
  Link2,
  MessageSquare,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuthorAvatar } from '../components/EditorialMedia';
import { PoemCard } from '../components/PoemCard';
import {
  estimateReadingTime,
  formatEditorialDate,
  getPermanentPoemUrl,
} from '../lib/utils';
import { addCommentInDb, fetchCommentsForPoem } from '../services/firestoreService';
import type { PoemComment } from '../types';

export function PoemDetailPage({ slug }: { slug: string }) {
  const {
    poems,
    authors,
    firebaseUser,
    userProfile,
    bookmarkedIds,
    likedIds,
    followedAuthorIds,
    toggleBookmark,
    toggleLike,
    toggleFollow,
    recordRead,
    openPostcard,
    openReport,
    navigate,
    prefs,
    bookSettings,
    incrementCommentCount,
    showToast,
  } = useApp();

  const poemIndex = poems.findIndex((p) => p.slug === slug || p.poemId === slug);
  const poem = poemIndex >= 0 ? poems[poemIndex] : undefined;
  const prevPoem = poemIndex > 0 ? poems[poemIndex - 1] : undefined;
  const nextPoem = poemIndex >= 0 && poemIndex < poems.length - 1 ? poems[poemIndex + 1] : undefined;
  const author = poem ? authors.find((a) => a.uid === poem.authorId) : undefined;

  const [comments, setComments] = useState<PoemComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    if (!poem) return;
    recordRead(poem);
    fetchCommentsForPoem(poem.poemId).then(setComments);
  }, [poem, recordRead]);

  if (!poem) {
    return (
      <main className="max-w-[820px] mx-auto px-6 py-24 text-center">
        <h1 className="font-editorial text-3xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
          Poem not found
        </h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-6">
          This verse may have been unpublished or moved to a new edition.
        </p>
        <button
          type="button"
          onClick={() => navigate({ name: 'explore' })}
          className="px-6 py-2.5 text-[13px] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
        >
          Return to Library
        </button>
      </main>
    );
  }

  const isLiked = likedIds.has(poem.poemId);
  const isBookmarked = bookmarkedIds.has(poem.poemId);
  const isFollowed = author ? followedAuthorIds.has(author.uid) : false;

  const relatedPoems = poems
    .filter((p) => p.poemId !== poem.poemId && (p.category === poem.category || p.authorId === poem.authorId))
    .slice(0, 3);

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

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(getPermanentPoemUrl(poem.slug));
      showToast('Permanent poem URL copied.');
    } catch {
      showToast('Could not copy URL.', 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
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
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      const created = await addCommentInDb({
        poem,
        readerId: firebaseUser.uid,
        readerName: userProfile?.displayName || firebaseUser.displayName || 'Reader',
        content: commentText,
      });
      setComments((prev) => [created, ...prev]);
      incrementCommentCount(poem.poemId);
      setCommentText('');
      showToast('Your note has been posted.');
    } catch {
      showToast('Unable to post note right now.', 'error');
    } finally {
      setPosting(false);
    }
  };

  return (
    <main className="paper-grain">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-6 py-10 sm:py-12">
        {/* Top Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            type="button"
            onClick={() => navigate({ name: 'explore' })}
            className="inline-flex items-center gap-2 text-[11px] tracking-[0.16em] uppercase text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Library
          </button>

          <button
            type="button"
            onClick={() => navigate({ name: 'read', slug: poem.slug })}
            className="inline-flex items-center gap-2 text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Open Full-Screen Vertical Mode
          </button>
        </div>

        {/* Kaavi Double-Framed 3-Column Book-Folio Spread */}
        <div className="border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-2.5 sm:p-4 book-cover-shadow">
          <article className="relative border border-[#E9E1D4] dark:border-[#28231F] px-6 sm:px-10 py-12 sm:py-16">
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

            <div className="grid grid-cols-1 lg:grid-cols-[190px_minmax(0,660px)_190px] gap-10 lg:gap-8 items-start justify-center">
              {/* Left Margin Rail */}
              <aside className="lg:pt-2 text-[12px] text-[#7A6F64] dark:text-[#9C9185] flex flex-wrap lg:flex-col gap-x-4 gap-y-2 border-b lg:border-b-0 border-[#EAE2D6] dark:border-[#26211D] pb-5 lg:pb-0">
                <div>
                  <p className="uppercase tracking-[0.18em] text-[#8C3B2B] dark:text-[#C9735B] font-medium tabular-nums">
                    Poem {String(poemIndex + 1).padStart(2, '0')}
                  </p>
                  <p className="text-[#8A7E72] dark:text-[#968A7E] mt-0.5 tabular-nums">
                    Page {poemIndex + 1} of {poems.length}
                  </p>
                </div>

                <div className="hidden lg:block w-8 h-px bg-[#DFD6C7] dark:bg-[#2E2924] my-2" />

                <div className="flex flex-wrap lg:flex-col gap-x-3 gap-y-1.5">
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'explore', category: poem.category })}
                    className="text-left text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
                  >
                    {poem.category}
                  </button>
                  {poem.collectionId && poem.collectionTitle && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate({ name: 'collection', collectionId: poem.collectionId! })
                      }
                      className="text-left italic font-verse hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
                    >
                      {poem.collectionTitle}
                    </button>
                  )}
                  <span>{formatEditorialDate(poem.publishedAt || poem.createdAt)}</span>
                  <span>{estimateReadingTime(poem.content)}</span>
                  {poem.isDemo && <span>Demo Edition</span>}
                </div>

                {poem.tags.length > 0 && (
                  <p className="hidden lg:block text-[11px] text-[#8A7E72] dark:text-[#968A7E] pt-3 border-t border-[#EAE2D6] dark:border-[#26211D] mt-2 leading-relaxed">
                    {poem.tags.join(' · ')}
                  </p>
                )}
              </aside>

              {/* Center Printed Verse Column */}
              <div className="min-w-0">
                <header className="text-center mb-10">
                  <h1 className="font-editorial text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.1] text-[#1F1B18] dark:text-[#F4EFE7]">
                    {poem.title}
                  </h1>
                  {poem.subtitle && (
                    <p className="font-verse italic text-[17px] text-[#7A6F64] dark:text-[#9C9185] mt-2.5">
                      {poem.subtitle}
                    </p>
                  )}
                  {poem.intro && (
                    <p className="text-[14px] text-[#7A6F64] dark:text-[#9C9185] leading-relaxed max-w-xl mx-auto mt-3">
                      {poem.intro}
                    </p>
                  )}
                  <div className="w-10 h-px bg-[#DFD6C7] dark:bg-[#2E2924] mx-auto mt-7" />
                </header>

                {/* Complete Poem — Preserves All Line Breaks & Stanzas */}
                <div className="w-fit max-w-full mx-auto py-2">
                  <div
                    className={`${fontFamilyClass} poem-stanzas ${fontSizeClass} ${lineSpacingClass} text-[#2F2A25] dark:text-[#E5DED4]`}
                  >
                    {poem.content}
                  </div>
                </div>

                {poem.tags.length > 0 && (
                  <p className="lg:hidden text-center text-[11px] text-[#8A7E72] dark:text-[#968A7E] mt-8">
                    {poem.tags.join(' · ')}
                  </p>
                )}

                {/* Author Signature Row */}
                <div className="mt-12 py-6 border-y border-[#EAE2D6] dark:border-[#26211D] flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'author', username: poem.authorUsername })}
                    className="flex items-center gap-3.5 text-left group cursor-pointer"
                  >
                    <AuthorAvatar
                      src={poem.authorAvatar}
                      name={poem.isDemo ? bookSettings.authorName : poem.authorPenName}
                      size="md"
                    />
                    <div>
                      <p className="font-editorial text-xl text-[#1F1B18] dark:text-[#F4EFE7] group-hover:text-[#8C3B2B] dark:group-hover:text-[#C9735B] transition-colors">
                        {poem.isDemo ? bookSettings.authorName : poem.authorPenName}
                      </p>
                      <p className="text-[12px] text-[#8A7E72] dark:text-[#968A7E]">
                        {poem.isDemo ? bookSettings.authorSubtitle : `@${poem.authorUsername}`}
                      </p>
                    </div>
                  </button>

                  {author && (
                    <button
                      type="button"
                      onClick={() => toggleFollow(author)}
                      className={`px-4 py-2 text-[12px] border transition-colors cursor-pointer ${
                        isFollowed
                          ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412] dark:border-[#EFEAE2]'
                          : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B]'
                      }`}
                    >
                      {isFollowed ? 'Following' : 'Follow Author'}
                    </button>
                  )}
                </div>

                {/* Engagement Bar */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleLike(poem)}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] border transition-colors cursor-pointer ${
                        isLiked
                          ? 'border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B]'
                          : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{poem.likeCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleBookmark(poem)}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] border transition-colors cursor-pointer ${
                        isBookmarked
                          ? 'border-[#8C3B2B] text-[#8C3B2B] dark:border-[#C9735B] dark:text-[#C9735B]'
                          : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B]'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                      <span>{isBookmarked ? 'Saved' : 'Bookmark'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openPostcard(poem)}
                      className="inline-flex items-center gap-2 px-5 py-2 text-[13px] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      Share Postcard
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Copy Link
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openReport({
                          contentType: 'poem',
                          contentId: poem.poemId,
                          label: poem.title,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Balancing Margin */}
              <div className="hidden lg:block" aria-hidden="true" />
            </div>
          </article>
        </div>

        {/* Previous / Next Folio Navigation */}
        {(prevPoem || nextPoem) && (
          <div className="mt-6 flex items-center justify-between gap-4 text-[13px] py-4 border-b border-[#E5DDD0] dark:border-[#2B2622]">
            {prevPoem ? (
              <button
                type="button"
                onClick={() => navigate({ name: 'poem', slug: prevPoem.slug })}
                className="inline-flex items-center gap-2 text-[#7A6F64] dark:text-[#9C9185] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-[200px] sm:max-w-xs">{prevPoem.title}</span>
              </button>
            ) : (
              <span />
            )}

            {nextPoem && (
              <button
                type="button"
                onClick={() => navigate({ name: 'poem', slug: nextPoem.slug })}
                className="inline-flex items-center gap-2 text-[#7A6F64] dark:text-[#9C9185] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer"
              >
                <span className="truncate max-w-[200px] sm:max-w-xs">{nextPoem.title}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        )}

        {/* Reader Reflections / Comments */}
        {poem.commentsEnabled && (
          <section className="max-w-[720px] mx-auto mt-14">
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#1F1B18] dark:text-[#F4EFE7] mb-6 inline-flex items-center gap-2.5">
              <MessageSquare className="w-5 h-5 text-[#8C3B2B] dark:text-[#C9735B]" />
              Reader Reflections ({comments.length})
            </h2>

            <form onSubmit={handleAddComment} className="mb-8">
              <textarea
                rows={3}
                maxLength={1000}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  firebaseUser
                    ? 'Leave a thoughtful reflection on this poem...'
                    : 'Sign in to leave a reflection on this poem...'
                }
                className="w-full px-4 py-3 text-sm bg-[#FCF9F4] dark:bg-[#1B1815] border border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] focus:outline-none focus:border-[#8C3B2B] dark:focus:border-[#C9735B] mb-3"
              />
              <button
                type="submit"
                disabled={posting}
                className="px-5 py-2.5 text-[13px] bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {posting ? 'Posting...' : 'Post Reflection'}
              </button>
            </form>

            {comments.length === 0 ? (
              <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
                No reflections yet. Be the first reader to respond to this verse.
              </p>
            ) : (
              <div className="space-y-4">
                {comments.map((c) => (
                  <div
                    key={c.commentId}
                    className="p-5 border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815]"
                  >
                    <div className="flex items-center justify-between text-[12px] text-[#8A7E72] dark:text-[#968A7E] mb-2">
                      <span className="font-medium text-[#1F1B18] dark:text-[#F4EFE7]">
                        {c.readerName}
                      </span>
                      <span>{formatEditorialDate(c.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#2F2A25] dark:text-[#E5DED4] leading-relaxed whitespace-pre-wrap">
                      {c.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Related Verses */}
        {relatedPoems.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#E5DDD0] dark:border-[#2B2622]">
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#1F1B18] dark:text-[#F4EFE7] mb-7">
              More in This Mood
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedPoems.map((rp) => (
                <PoemCard key={rp.poemId} poem={rp} compact />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
