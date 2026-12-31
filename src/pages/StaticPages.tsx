import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Bookmark, BookOpen, Check, Edit3, Heart, Linkedin, Share2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { estimateReadingTime, formatEditorialDate } from '../lib/utils';
import { DEFAULT_AUTHOR_IMAGE } from '../data/demoCatalog';
import { submitContactMessageInDb } from '../services/firestoreService';

export function CategoriesPage() {
  const { categories, poems, navigate } = useApp();

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-14">
      <div className="pb-10 border-b border-[#E5DDD0] dark:border-[#2B2622] mb-12">
        <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
          Index of Emotions
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">
          Poetry Categories
        </h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] max-w-xl leading-relaxed">
          Navigate our digital press by mood and human experience—from first love and quiet
          gratitude to solitude and renewal.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
        {categories.map((cat, idx) => {
          const matching = poems.filter(
            (p) => p.category.toLowerCase() === cat.name.toLowerCase()
          );
          return (
            <motion.button
              key={cat.categoryId}
              type="button"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.45, delay: Math.min(idx * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => navigate({ name: 'explore', category: cat.name })}
              className="luxe-surface rounded-3xl text-left border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] p-7 hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-3 tabular-nums">
                <span>{String(idx + 1).padStart(2, '0')}</span>
                <span>{matching.length} {matching.length === 1 ? 'poem' : 'poems'}</span>
              </div>
              <h2 className="font-poetry text-3xl text-[#1F1B18] dark:text-[#EFEAE2] mb-2">
                {cat.name}
              </h2>
              <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] leading-relaxed">
                {cat.description}
              </p>
            </motion.button>
          );
        })}
      </div>
    </main>
  );
}

export function DailyVersePage() {
  const {
    poems,
    bookmarkedIds,
    likedIds,
    toggleBookmark,
    toggleLike,
    openPostcard,
    navigate,
  } = useApp();

  const dailyPoem = useMemo(() => {
    const explicit = poems.find((p) => p.isDailyVerse);
    if (explicit) return explicit;
    if (poems.length === 0) return null;
    const dayIndex = Math.floor(Date.now() / 86400000) % poems.length;
    return poems[dayIndex];
  }, [poems]);

  if (!dailyPoem) {
    return (
      <main className="max-w-[760px] mx-auto px-6 py-20 text-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="luxe-frame-glow rounded-[28px] border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-12 book-cover-shadow"
        >
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Daily Verse
          </p>
          <h1 className="font-editorial text-3xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
            The First Verse Awaits
          </h1>
          <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-7">
            New original poems will appear here as soon as they are published.
          </p>
          <button
            type="button"
            onClick={() => navigate({ name: 'home' })}
            className="btn-luxury px-6 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
          >
            Return to Cover
          </button>
        </motion.div>
      </main>
    );
  }

  const isLiked = likedIds.has(dailyPoem.poemId);
  const isBookmarked = bookmarkedIds.has(dailyPoem.poemId);

  return (
    <main className="max-w-[860px] mx-auto px-5 sm:px-6 py-14 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="luxe-frame-glow rounded-[30px] overflow-hidden border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-3 sm:p-4 book-cover-shadow"
      >
        <div className="relative rounded-[20px] border border-[#E9E1D4] dark:border-[#28231F] px-6 sm:px-14 py-12 sm:py-16">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 w-5 h-5 border-t border-l rounded-tl-xl border-[#B49A68]/55 dark:border-[#C9AF7C]/45"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-3 w-5 h-5 border-t border-r rounded-tr-xl border-[#B49A68]/55 dark:border-[#C9AF7C]/45"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 w-5 h-5 border-b border-l rounded-bl-xl border-[#B49A68]/55 dark:border-[#C9AF7C]/45"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 w-5 h-5 border-b border-r rounded-br-xl border-[#B49A68]/55 dark:border-[#C9AF7C]/45"
          />

          <div className="text-center pb-8 mb-10 border-b border-[#EAE2D6] dark:border-[#26211D]">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-3">
              Daily Verse · {formatEditorialDate(new Date().toISOString())}
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl text-[#1F1B18] dark:text-[#F4EFE7] mb-4">
              {dailyPoem.title}
            </h1>
            <div className="text-[12px] text-[#7A6F64] dark:text-[#9C9185]">
              <button
                type="button"
                onClick={() => navigate({ name: 'author', username: dailyPoem.authorUsername })}
                className="font-medium text-[#1F1B18] dark:text-[#EFEAE2] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors cursor-pointer"
              >
                {dailyPoem.authorPenName}
              </button>
              <span aria-hidden="true"> · </span>
              <span>{dailyPoem.category}</span>
              <span aria-hidden="true"> · </span>
              <span>{estimateReadingTime(dailyPoem.content)}</span>
            </div>
          </div>

          <div className="w-fit max-w-full mx-auto mb-12">
            <div className="font-verse poem-stanzas text-[clamp(1.0625rem,2.1vw,1.25rem)] leading-[2.02] text-[#2F2A25] dark:text-[#E5DED4]">
              {dailyPoem.content}
            </div>
          </div>

          <div className="pt-8 border-t border-[#EAE2D6] dark:border-[#26211D] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => toggleLike(dailyPoem)}
                className="btn-luxury px-4 py-2 text-[13px] rounded-full border border-[#DFD6C7] dark:border-[#2E2924] inline-flex items-center gap-2 hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isLiked ? 'fill-[#8C3B2B] text-[#8C3B2B] dark:fill-[#C9735B] dark:text-[#C9735B]' : ''
                  }`}
                />
                <span className="tabular-nums">{dailyPoem.likeCount}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleBookmark(dailyPoem)}
                className="btn-luxury px-4 py-2 text-[13px] rounded-full border border-[#DFD6C7] dark:border-[#2E2924] inline-flex items-center gap-2 hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
              >
                <Bookmark
                  className={`w-4 h-4 ${
                    isBookmarked
                      ? 'fill-[#8C3B2B] text-[#8C3B2B] dark:fill-[#C9735B] dark:text-[#C9735B]'
                      : ''
                  }`}
                />
                {isBookmarked ? 'Saved' : 'Bookmark'}
              </button>
              <button
                type="button"
                onClick={() => openPostcard(dailyPoem)}
                className="btn-luxury px-5 py-2 text-[13px] rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Postcard
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate({ name: 'read', slug: dailyPoem.slug })}
              className="text-[11px] uppercase tracking-[0.16em] text-[#8C3B2B] dark:text-[#C9735B] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Continue in Vertical Reader
            </button>
          </div>
        </div>
      </motion.div>
    </main>
  );
}

export function AboutPage() {
  const { bookSettings, isAdmin, authorMode, navigate } = useApp();
  const [imgFailed, setImgFailed] = useState(false);
  const portraitSrc = bookSettings.authorImage || DEFAULT_AUTHOR_IMAGE;
  useEffect(() => {
    setImgFailed(false);
  }, [portraitSrc]);
  const initials = (bookSettings.authorName || 'A')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');
  const paragraphs = bookSettings.aboutBio
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <main className="max-w-[1000px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-start"
      >
        <div className="md:col-span-5 flex justify-center">
          <div className="w-full max-w-[340px] md:max-w-none aspect-[3/4] rounded-[24px] overflow-hidden border border-[#DFD6C7] dark:border-[#2E2924] bg-[#F2ECE1] dark:bg-[#1E1A17]">
            {!imgFailed && portraitSrc ? (
              <img
                src={portraitSrc}
                alt={`Portrait of ${bookSettings.authorName}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F2ECE1] to-[#E5DDD0] dark:from-[#221E1A] dark:to-[#191613] p-6 text-center">
                <span className="font-editorial italic text-6xl text-[#8C3B2B] dark:text-[#C9AF7C]">
                  {initials}
                </span>
                <span className="mt-2 font-editorial text-lg text-[#4F473F] dark:text-[#CFC4B6]">
                  {bookSettings.authorName}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-7">
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-3">
            About the Author
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#1F1B18] dark:text-[#EFEAE2] mb-2">
            {bookSettings.aboutHeading}
          </h1>
          <p className="font-poetry italic text-xl text-[#7A6F64] dark:text-[#9C9185] mb-7">
            {bookSettings.authorName} · {bookSettings.authorSubtitle}
          </p>

          <div className="space-y-6 font-verse text-[16px] leading-[1.9] text-[#2F2A25] dark:text-[#E5DED4]">
            {paragraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          <div className="mt-10 pt-8 border-t border-[#EAE2D6] dark:border-[#26211D] flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => navigate({ name: 'read' })}
              className="btn-luxury px-7 py-3 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
            >
              Read the Book
            </button>
            <a
              href={bookSettings.linkedinUrl || 'https://www.linkedin.com'}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-luxury inline-flex items-center gap-2 px-6 py-3 text-sm rounded-full border border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors"
            >
              <Linkedin className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
              Connect on LinkedIn
            </a>
            {isAdmin && authorMode && (
              <button
                type="button"
                onClick={() => navigate({ name: 'studio', tab: 'book' })}
                className="btn-luxury inline-flex items-center gap-2 px-6 py-3 text-sm rounded-full border border-[#DFD6C7] dark:border-[#2E2924] text-[#8C3B2B] dark:text-[#C9735B] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit About
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </main>
  );
}

export function ContactPage() {
  const { showToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await submitContactMessageInDb({ name, email, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Your message has been delivered to our editorial desk.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="max-w-[760px] mx-auto px-6 py-16">
      <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-3">
        Editorial Desk
      </p>
      <h1 className="font-editorial text-4xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">Contact Us</h1>
      <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-10 leading-relaxed">
        Questions about author applications, copyright requests, or literary partnerships? Send a
        note directly to the editorial team.
      </p>

      {sent ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="luxe-surface rounded-3xl book-cover-shadow border border-[#E5DDD0] dark:border-[#2B2622] bg-[#F2ECE1]/60 dark:bg-[#221E1A] p-10 text-center"
        >
          <Check className="w-6 h-6 text-[#8C3B2B] dark:text-[#C9735B] mx-auto mb-3" />
          <h2 className="font-editorial text-2xl mb-2">Message received</h2>
          <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-6">
            Thank you for writing to Magical Love. Your note has been received.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="btn-luxury px-6 py-2.5 text-sm rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] cursor-pointer"
          >
            Send Another Message
          </button>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
              Subject
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-3 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
              Message
            </label>
            <textarea
              required
              minLength={10}
              maxLength={2500}
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-4 py-3 text-sm rounded-2xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="btn-luxury px-8 py-3 text-sm rounded-full font-medium bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-50 cursor-pointer"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      )}
    </main>
  );
}

export function LegalPage({ doc }: { doc: 'privacy' | 'terms' | 'copyright' | 'guidelines' }) {
  const copy: Record<
    typeof doc,
    { title: string; subtitle: string; paragraphs: string[] }
  > = {
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How Magical Love safeguards reader and author records',
      paragraphs: [
        'Reading poems in Magical Love never requires signing in. When you choose to sign in with your Gmail account to like a poem or leave a note, your private account information—including your email address, reading history, and saved bookmarks—is isolated in protected Cloud Firestore collections accessible only to you and the book author.',
        'Publicly displayed information is limited to your display name on reader notes you choose to post, along with published poems and author details.',
        'You may update your reading preferences or permanently delete your reader account at any time from your Reader Dashboard.',
      ],
    },
    terms: {
      title: 'Terms and Conditions',
      subtitle: 'Reading and publishing terms for Magical Love',
      paragraphs: [
        'By signing in to Magical Love, you agree to respect intellectual property laws, maintain respectful discourse in reader notes, and avoid automated scraping or duplicate engagement abuse.',
        'The book author and administrators reserve the right to moderate notes or content that violate our Copyright Policy or Community Guidelines.',
      ],
    },
    copyright: {
      title: 'Copyright Policy',
      subtitle: 'Original verses remain the exclusive property of their author',
      paragraphs: [
        'All original poems published in Magical Love remain 100% the intellectual property of their author. Sharing via the built-in Poetry Postcard feature is welcomed and encouraged with attribution and link intact.',
        'Reproducing, republishing, or claiming poems from this book without attribution is strictly prohibited.',
      ],
    },
    guidelines: {
      title: 'Community Guidelines',
      subtitle: 'Preserving a serene, respectful poetry book',
      paragraphs: [
        'Magical Love is a quiet reading space. Notes and reflections left on poems should honor the emotional honesty of poetry with kindness.',
        'Hate speech, harassment, spam, or unattributed copying will result in content removal or account suspension.',
      ],
    },
  };

  const page = copy[doc];

  return (
    <main className="max-w-[780px] mx-auto px-6 py-16">
      <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-3">
        House Policies
      </p>
      <h1 className="font-editorial text-4xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">
        {page.title}
      </h1>
      <p className="font-poetry italic text-xl text-[#7A6F64] dark:text-[#9C9185] mb-10">
        {page.subtitle}
      </p>
      <div className="space-y-6 text-[15px] leading-[1.85] text-[#2F2A25] dark:text-[#E5DED4]">
        {page.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </main>
  );
}
