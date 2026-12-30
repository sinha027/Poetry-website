import React, { useState } from 'react';
import { getAuthorInitials } from '../lib/utils';

export function EditorialImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`rounded-2xl bg-[#F2ECE1] dark:bg-[#221E1A] border border-[#E5DDD0] dark:border-[#2B2622] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <div className="w-10 h-px rounded-full bg-[#8C3B2B] dark:bg-[#C9735B] mb-3" />
        <span className="font-verse italic text-base text-[#7A6F64] dark:text-[#9C9185]">
          {fallbackTitle || alt}
        </span>
        <div className="w-10 h-px rounded-full bg-[#8C3B2B] dark:bg-[#C9735B] mt-3" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function AuthorAvatar({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-9 h-9 text-xs'
      : size === 'lg'
        ? 'w-20 h-20 text-xl'
        : size === 'xl'
          ? 'w-28 h-28 text-2xl'
          : 'w-12 h-12 text-sm';

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`${dims} shrink-0 rounded-full border border-[#DFD6C7] dark:border-[#2E2924] bg-[#F2ECE1] dark:bg-[#221E1A] flex items-center justify-center font-editorial tracking-wide text-[#8C3B2B] dark:text-[#C9735B]`}
      >
        {getAuthorInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Portrait of ${name}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} shrink-0 rounded-full object-cover border border-[#DFD6C7] dark:border-[#2E2924]`}
    />
  );
}

export function BookCoverVisual({
  coverImage,
  title,
  authorPenName,
  genre,
  isDemo,
}: {
  coverImage?: string;
  title: string;
  authorPenName: string;
  genre: string;
  isDemo?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative aspect-[3/4] w-full rounded-3xl overflow-hidden border border-[#DFD6C7] dark:border-[#2E2924] book-cover-shadow luxe-surface bg-[#1F1B18] text-[#FAF7F2] group">
      {coverImage && !failed ? (
        <>
          <img
            src={coverImage}
            alt={`Cover artwork for ${title} by ${authorPenName}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161412]/90 via-[#161412]/35 to-[#161412]/15" />
        </>
      ) : (
        <div className="absolute inset-0 bg-[#221E1A] p-5 flex flex-col justify-between">
          <div className="rounded-2xl border border-[#C9735B]/45 w-full h-full p-5 flex flex-col items-center justify-center text-center">
            <div className="w-8 h-px rounded-full bg-[#C9735B] mb-4" />
            <span className="text-[10px] tracking-[0.24em] uppercase text-[#C9735B]">
              Magical Love
            </span>
            <div className="w-8 h-px rounded-full bg-[#C9735B] mt-4" />
          </div>
        </div>
      )}

      {/* Book spine crease highlight */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/30 to-transparent" />

      <div className="absolute inset-0 p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between text-[11px] tracking-[0.16em] uppercase text-[#FAF7F2]/85">
          <span>{genre}</span>
          {isDemo && <span>Demo Edition</span>}
        </div>

        <div>
          <div className="w-8 h-px bg-[#C9735B] mb-3" />
          <h3 className="font-editorial text-xl sm:text-2xl leading-snug text-[#FAF7F2] mb-1.5">
            {title}
          </h3>
          <p className="font-verse italic text-sm text-[#E5DED4]">{authorPenName}</p>
        </div>
      </div>
    </div>
  );
}
