import React from 'react';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BookCoverVisual } from '../components/EditorialMedia';
import { estimateReadingTime, formatEditorialDate } from '../lib/utils';

export function CollectionsPage() {
  const { collections, navigate } = useApp();

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-14">
      <div className="pb-10 border-b border-[#E5DDD0] dark:border-[#2B2622] mb-12">
        <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
          Bound Volumes
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">
          Poetry Collections
        </h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] max-w-xl leading-relaxed">
          Explore curated digital poetry books sequenced by their authors. Open any edition to read
          its table of contents or experience it page by page in the vertical reader.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        {collections.map((col) => (
          <button
            key={col.collectionId}
            type="button"
            onClick={() => navigate({ name: 'collection', collectionId: col.collectionId })}
            className="text-left group cursor-pointer"
          >
            <BookCoverVisual
              coverImage={col.coverImage}
              title={col.title}
              authorPenName={col.authorPenName}
              genre={col.genre}
              isDemo={col.isDemo}
            />
            <div className="mt-4">
              <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] tabular-nums">
                {col.poemIds.length} poems · {col.language}
                {col.publicationDate ? ` · ${formatEditorialDate(col.publicationDate)}` : ''}
              </p>
              <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mt-1.5 line-clamp-2 leading-relaxed">
                {col.subtitle || col.description}
              </p>
            </div>
          </button>
        ))}
      </div>
    </main>
  );
}

export function CollectionDetailPage({ collectionId }: { collectionId: string }) {
  const { collections, poems, authors, navigate } = useApp();

  const col = collections.find((c) => c.collectionId === collectionId);

  if (!col) {
    return (
      <main className="max-w-[900px] mx-auto px-6 py-24 text-center">
        <h1 className="font-editorial text-3xl mb-3">Collection not found</h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-6">
          This poetry volume may have been unpublished or moved.
        </p>
        <button
          type="button"
          onClick={() => navigate({ name: 'collections' })}
          className="btn-luxury px-6 py-2.5 rounded-full text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] cursor-pointer"
        >
          Back to Collections
        </button>
      </main>
    );
  }

  const includedPoems = col.poemIds
    .map((id) => poems.find((p) => p.poemId === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  // Also catch poems referencing collectionId even if poemIds wasn't manually ordered
  const extraPoems = poems.filter(
    (p) => p.collectionId === col.collectionId && !col.poemIds.includes(p.poemId)
  );
  const orderedPoems = [...includedPoems, ...extraPoems];
  const author = authors.find((a) => a.uid === col.authorId);

  return (
    <main className="max-w-[1100px] mx-auto px-6 py-14">
      <button
        type="button"
        onClick={() => navigate({ name: 'collections' })}
        className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] mb-10 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        All Collections
      </button>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-16 border-b border-[#E5DDD0] dark:border-[#2B2622]">
        <div className="md:col-span-4">
          <BookCoverVisual
            coverImage={col.coverImage}
            title={col.title}
            authorPenName={col.authorPenName}
            genre={col.genre}
            isDemo={col.isDemo}
          />
        </div>

        <div className="md:col-span-8 flex flex-col justify-center">
          <div className="text-xs text-[#7A6F64] dark:text-[#9C9185] mb-3">
            <span className="text-[#8C3B2B] dark:text-[#C9735B]">{col.genre}</span>
            <span aria-hidden="true"> · </span>
            <span>{col.language}</span>
            <span aria-hidden="true"> · </span>
            <span>{orderedPoems.length} poems</span>
            {col.isDemo && (
              <>
                <span aria-hidden="true"> · </span>
                <span>Demonstration Book</span>
              </>
            )}
          </div>

          <h1 className="font-editorial text-4xl sm:text-5xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">
            {col.title}
          </h1>
          {col.subtitle && (
            <p className="font-poetry italic text-2xl text-[#7A6F64] dark:text-[#9C9185] mb-5">
              {col.subtitle}
            </p>
          )}

          <p className="text-sm text-[#2F2A25] dark:text-[#E5DED4] leading-relaxed mb-7 max-w-2xl">
            {col.description}
          </p>

          <div className="flex flex-wrap items-center gap-4 mb-8 text-sm">
            <span className="text-[#7A6F64] dark:text-[#9C9185]">Written by</span>
            <button
              type="button"
              onClick={() =>
                author
                  ? navigate({ name: 'author', username: author.username })
                  : navigate({ name: 'authors' })
              }
              className="font-medium text-[#1F1B18] dark:text-[#EFEAE2] hover:text-[#8C3B2B] underline underline-offset-4 cursor-pointer"
            >
              {col.authorPenName}
            </button>
            {col.publicationDate && (
              <>
                <span aria-hidden="true" className="text-[#E5DDD0]">
                  ·
                </span>
                <span className="text-[#7A6F64] dark:text-[#9C9185]">
                  Published {formatEditorialDate(col.publicationDate)}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() =>
                navigate({
                  name: 'read',
                  collectionId: col.collectionId,
                  slug: orderedPoems[0]?.slug,
                })
              }
              className="btn-luxury px-7 py-3 rounded-full text-sm font-medium bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] inline-flex items-center gap-2 hover:bg-[#8C3B2B] dark:hover:bg-[#C9AF7C] dark:hover:text-[#141210] cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Read Book Page by Page
            </button>
          </div>
        </div>
      </div>

      {/* Table of Contents */}
      <section className="pt-14">
        <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
          Table of Contents
        </p>
        <h2 className="font-editorial text-2xl sm:text-3xl text-[#1F1B18] dark:text-[#EFEAE2] mb-8">
          Poems in This Volume
        </h2>

        {orderedPoems.length === 0 ? (
          <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
            No published poems have been sequenced into this edition yet.
          </p>
        ) : (
          <ol className="divide-y divide-[#E5DDD0] dark:divide-[#2B2622] border-t border-b border-[#E5DDD0] dark:border-[#2B2622]">
            {orderedPoems.map((poem, index) => (
              <li
                key={poem.poemId}
                className="py-5 px-4 rounded-2xl hover:bg-[#F2ECE1]/45 dark:hover:bg-[#1B1815]/70 transition-all duration-200 hover:translate-x-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-baseline gap-5">
                  <span className="text-xs font-medium text-[#8C3B2B] dark:text-[#C9735B] tabular-nums w-6">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'poem', slug: poem.slug })}
                      className="font-poetry text-2xl text-[#1F1B18] dark:text-[#EFEAE2] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] text-left cursor-pointer"
                    >
                      {poem.title}
                    </button>
                    <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mt-1">
                      {poem.category} · {estimateReadingTime(poem.content)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate({ name: 'poem', slug: poem.slug })}
                  className="text-xs uppercase tracking-[0.14em] text-[#8C3B2B] dark:text-[#C9735B] hover:underline self-start sm:self-center cursor-pointer"
                >
                  Read Poem →
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
