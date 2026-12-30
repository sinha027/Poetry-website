import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ExternalLink, Flag } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuthorAvatar, BookCoverVisual } from '../components/EditorialMedia';
import { PoemCard } from '../components/PoemCard';

export function AuthorsPage() {
  const { authors, poems, followedAuthorIds, toggleFollow, navigate } = useApp();

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#E5DDD0] dark:border-[#2B2622] mb-12">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Literary Directory
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">
            Featured Authors
          </h1>
          <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] max-w-xl leading-relaxed">
            Discover poets publishing original verse and bound collections on Magical Love.
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ y: -1.5, scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => navigate({ name: 'read' })}
          className="btn-luxury px-6 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] self-start md:self-auto cursor-pointer"
        >
          Read the Poetry Book
        </motion.button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {authors.map((author) => {
          const authorPoems = poems.filter((p) => p.authorId === author.uid);
          const isFollowed = followedAuthorIds.has(author.uid);
          return (
            <motion.div
              key={author.uid}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="flex items-center gap-4 min-w-0">
                    <AuthorAvatar src={author.profileImage} name={author.penName} size="lg" />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate({ name: 'author', username: author.username })}
                        className="font-editorial text-2xl text-[#1F1B18] dark:text-[#EFEAE2] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] text-left truncate block cursor-pointer"
                      >
                        {author.penName}
                      </button>
                      <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mt-1">
                        @{author.username}
                        {author.country ? ` · ${author.country}` : ''}
                        {author.isDemo ? ' · Demonstration Author' : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFollow(author)}
                    className={`btn-luxury px-4 py-1.5 text-xs rounded-full shrink-0 border transition-colors cursor-pointer ${
                      isFollowed
                        ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                        : 'border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#B49A68] dark:hover:border-[#C9AF7C]'
                    }`}
                  >
                    {isFollowed ? 'Following' : 'Follow'}
                  </button>
                </div>

                <p className="text-sm text-[#2F2A25] dark:text-[#E5DED4] leading-relaxed mb-5">
                  {author.biography}
                </p>

                <div className="text-xs text-[#7A6F64] dark:text-[#9C9185] tabular-nums">
                  <span>{authorPoems.length} published poems</span>
                  <span aria-hidden="true"> · </span>
                  <span>{author.followerCount} followers</span>
                  {author.genres.length > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{author.genres.join(', ')}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E5DDD0]/80 dark:border-[#2B2622] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => navigate({ name: 'author', username: author.username })}
                  className="text-xs uppercase tracking-[0.14em] text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
                >
                  Open Author Folio →
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </main>
  );
}

export function AuthorProfilePage({ username }: { username: string }) {
  const {
    authors,
    poems,
    collections,
    followedAuthorIds,
    toggleFollow,
    navigate,
    openReport,
  } = useApp();

  const author = authors.find((a) => a.username === username || a.uid === username);

  if (!author) {
    return (
      <main className="max-w-[900px] mx-auto px-6 py-24 text-center">
        <h1 className="font-editorial text-3xl mb-3">Author not found</h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-6">
          This author profile is not publicly listed.
        </p>
        <button
          type="button"
          onClick={() => navigate({ name: 'authors' })}
          className="btn-luxury px-6 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
        >
          View All Authors
        </button>
      </main>
    );
  }

  const authorPoems = poems.filter((p) => p.authorId === author.uid);
  const authorCollections = collections.filter((c) => c.authorId === author.uid);
  const featuredPoem = authorPoems.find((p) => p.isFeatured) || authorPoems[0];
  const isFollowed = followedAuthorIds.has(author.uid);

  return (
    <main className="max-w-[1150px] mx-auto px-6 py-14">
      <button
        type="button"
        onClick={() => navigate({ name: 'authors' })}
        className="btn-luxury inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E5DDD0] dark:border-[#2B2622] text-xs tracking-[0.14em] uppercase text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] hover:border-[#B49A68] mb-10 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        All Authors
      </button>

      {/* Author Header */}
      <section className="pb-14 border-b border-[#E5DDD0] dark:border-[#2B2622] flex flex-col md:flex-row items-start gap-8">
        <AuthorAvatar src={author.profileImage} name={author.penName} size="xl" />
        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
            <div>
              <p className="text-xs tracking-[0.18em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-1">
                {author.isDemo ? 'Demonstration Author Profile' : 'Published Poet'}
              </p>
              <h1 className="font-editorial text-4xl text-[#1F1B18] dark:text-[#EFEAE2]">
                {author.penName}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleFollow(author)}
                className={`btn-luxury px-6 py-2.5 text-sm rounded-full font-medium border transition-colors cursor-pointer ${
                  isFollowed
                    ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                    : 'border-[#1F1B18] dark:border-[#EFEAE2] text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#1F1B18] hover:text-[#FAF7F2] dark:hover:bg-[#EFEAE2] dark:hover:text-[#161412]'
                }`}
              >
                {isFollowed ? 'Following' : 'Follow Author'}
              </button>
              <button
                type="button"
                onClick={() =>
                  openReport({
                    contentType: 'author',
                    contentId: author.uid,
                    label: author.penName,
                  })
                }
                aria-label="Report author profile"
                className="btn-luxury p-2.5 rounded-full border border-[#E5DDD0] dark:border-[#2B2622] text-[#7A6F64] hover:text-[#1F1B18] hover:border-[#B49A68] cursor-pointer"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="text-sm text-[#2F2A25] dark:text-[#E5DED4] leading-relaxed max-w-2xl mb-5">
            {author.biography}
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#7A6F64] dark:text-[#9C9185] tabular-nums">
            <span>@{author.username}</span>
            {author.country && (
              <>
                <span aria-hidden="true">·</span>
                <span>{author.country}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{authorPoems.length} Published Poems</span>
            <span aria-hidden="true">·</span>
            <span>{author.followerCount} Followers</span>
            {author.website && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={author.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#8C3B2B] dark:text-[#C9735B] hover:underline"
                >
                  Website <ExternalLink className="w-3 h-3" />
                </a>
              </>
            )}
            {author.socialLinks?.instagram && (
              <>
                <span aria-hidden="true">·</span>
                <span>Instagram: {author.socialLinks.instagram}</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Featured Poem */}
      {featuredPoem && (
        <section className="py-12 border-b border-[#E5DDD0] dark:border-[#2B2622]">
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-3">
            Featured Work
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5">
              <h2 className="font-poetry text-3xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">
                {featuredPoem.title}
              </h2>
              <button
                type="button"
                onClick={() => navigate({ name: 'poem', slug: featuredPoem.slug })}
                className="btn-luxury px-6 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
              >
                Read Full Poem
              </button>
            </div>
            <div className="lg:col-span-7">
              <pre className="font-poetry italic text-xl leading-relaxed text-[#2F2A25] dark:text-[#E5DED4] whitespace-pre-wrap">
                {featuredPoem.excerpt}
              </pre>
            </div>
          </div>
        </section>
      )}

      {/* Collections */}
      {authorCollections.length > 0 && (
        <section className="py-12 border-b border-[#E5DDD0] dark:border-[#2B2622]">
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Published Books
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl mb-8">Collections</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {authorCollections.map((col) => (
              <button
                key={col.collectionId}
                type="button"
                onClick={() => navigate({ name: 'collection', collectionId: col.collectionId })}
                className="text-left cursor-pointer"
              >
                <BookCoverVisual
                  coverImage={col.coverImage}
                  title={col.title}
                  authorPenName={col.authorPenName}
                  genre={col.genre}
                  isDemo={col.isDemo}
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Latest Poems */}
      <section className="pt-12">
        <h2 className="font-editorial text-2xl sm:text-3xl mb-8">
          Published Poems ({authorPoems.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {authorPoems.map((poem) => (
            <PoemCard key={poem.poemId} poem={poem} />
          ))}
        </div>
      </section>
    </main>
  );
}
