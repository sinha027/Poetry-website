import React from 'react';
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
    <article className="group border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-7 flex flex-col justify-between transition-colors duration-150 hover:border-[#8C3B2B]/60 dark:hover:border-[#C9735B]/60">
      <div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#8A7E72] dark:text-[#968A7E] mb-3">
          <button
            type="button"
            onClick={() => navigate({ name: 'explore', category: poem.category })}
            className="text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
          >
            {poem.category}
          </button>
          <span aria-hidden="true">·</span>
          <span>{estimateReadingTime(poem.content)}</span>
          {poem.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span>Demo</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate({ name: 'poem', slug: poem.slug })}
          className="text-left block w-full cursor-pointer"
        >
          <h3 className="font-editorial text-2xl sm:text-[27px] font-normal leading-snug text-[#1F1B18] dark:text-[#F4EFE7] group-hover:text-[#8C3B2B] dark:group-hover:text-[#C9735B] transition-colors mb-3">
            {poem.title}
          </h3>
          <div
            className={`font-verse italic text-[#4F473F] dark:text-[#C9BFB3] whitespace-pre-wrap leading-[1.8] ${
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
          <button
            type="button"
            aria-label={isLiked ? 'Remove appreciation' : 'Appreciate poem'}
            onClick={() => toggleLike(poem)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 text-[12px] transition-colors cursor-pointer ${
              isLiked
                ? 'text-[#8C3B2B] dark:text-[#C9735B]'
                : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
            <span className="tabular-nums">{poem.likeCount}</span>
          </button>

          <button
            type="button"
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark poem'}
            onClick={() => toggleBookmark(poem)}
            className={`p-1.5 transition-colors cursor-pointer ${
              isBookmarked
                ? 'text-[#8C3B2B] dark:text-[#C9735B]'
                : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            aria-label="Create poetry postcard"
            onClick={() => openPostcard(poem)}
            className="p-1.5 text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
