import React from 'react';
import { motion } from 'motion/react';
import { Bookmark, Heart, Share2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { estimateReadingTime, extractFirstLines, formatEditorialDate } from '../lib/utils';
import type { Poem } from '../types';

export function PoemCard({
  poem,
  compact = false,
}: {
  poem: Poem;
  compact?: boolean;
}) {
  const {
    navigate,
    bookmarkedIds,
    likedIds,
    toggleBookmark,
    toggleLike,
    openPostcard,
  } = useApp();

  const isBookmarked = bookmarkedIds.has(poem.poemId);
  const isLiked = likedIds.has(poem.poemId);

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      className="group poem-card-hover rounded-3xl border border-[#DFD6C7] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1A1714] p-7 sm:p-8 flex flex-col justify-between hover:border-[#B49A68]/75 dark:hover:border-[#C9AF7C]/55 overflow-hidden"
    >
      {/* Delicate curved gold hover corner arcs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 w-4 h-4 rounded-tl-xl border-t border-l border-[#B49A68]/0 group-hover:border-[#B49A68]/80 dark:group-hover:border-[#C9AF7C]/80 transition-colors duration-300"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 right-3 w-4 h-4 rounded-br-xl border-b border-r border-[#B49A68]/0 group-hover:border-[#B49A68]/80 dark:group-hover:border-[#C9AF7C]/80 transition-colors duration-300"
      />

      <div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] tracking-[0.08em] uppercase text-[#8A7E72] dark:text-[#968A7E] mb-3.5">
          <button
            type="button"
            onClick={() => navigate({ name: 'explore', category: poem.category })}
            className="text-[#8C3B2B] dark:text-[#C9AF7C] hover:underline cursor-pointer"
          >
            {poem.category}
          </button>
          <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
          <span>{estimateReadingTime(poem.content)}</span>
          {poem.isDemo && (
            <>
              <span aria-hidden="true" className="text-[#B49A68]/60">·</span>
              <span>Demo</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate({ name: 'poem', slug: poem.slug })}
          className="text-left block w-full cursor-pointer"
        >
          <h3 className="font-editorial text-2xl sm:text-[28px] font-normal leading-[1.18] text-[#1F1B18] dark:text-[#F4EFE7] group-hover:text-[#8C3B2B] dark:group-hover:text-[#D4B67B] transition-colors">
            {poem.title}
          </h3>
          <div className="w-8 h-px rounded-full bg-[#B49A68]/45 dark:bg-[#C9AF7C]/40 my-3.5 group-hover:w-14 transition-all duration-300" />
          <div
            className={`font-verse italic text-[#4F473F] dark:text-[#C9BFB3] whitespace-pre-wrap leading-[1.85] ${
              compact ? 'text-[14px] line-clamp-3' : 'text-[15px] line-clamp-4'
            }`}
          >
            {poem.excerpt || extractFirstLines(poem.content, 4)}
          </div>
        </button>
      </div>

      <div className="mt-6 pt-4 border-t border-[#EAE2D6] dark:border-[#26211D] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => navigate({ name: 'author', username: poem.authorUsername })}
            className="text-[13px] font-medium text-[#1F1B18] dark:text-[#EFEAE2] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] truncate block transition-colors cursor-pointer"
          >
            {poem.authorPenName}
          </button>
          <p className="text-[12px] text-[#8A7E72] dark:text-[#968A7E] mt-0.5">
            {formatEditorialDate(poem.publishedAt || poem.createdAt)}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            aria-label={isLiked ? 'Remove appreciation' : 'Appreciate poem'}
            onClick={() => toggleLike(poem)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[12px] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] transition-colors cursor-pointer ${
              isLiked
                ? 'text-[#8C3B2B] dark:text-[#C9735B]'
                : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
            }`}
          >
            <motion.span
              key={isLiked ? 'liked' : 'unliked'}
              initial={{ scale: isLiked ? 0.65 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 20 }}
              className="inline-flex"
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
            </motion.span>
            <span className="tabular-nums">{poem.likeCount}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark poem'}
            onClick={() => toggleBookmark(poem)}
            className={`p-2 rounded-full hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] transition-colors cursor-pointer ${
              isBookmarked
                ? 'text-[#8C3B2B] dark:text-[#C9735B]'
                : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            aria-label="Create poetry postcard"
            onClick={() => openPostcard(poem)}
            className="p-2 rounded-full text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
