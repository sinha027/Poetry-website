import React, { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PoemCard } from '../components/PoemCard';

type SortOption = 'newest' | 'popular' | 'liked' | 'bookmarked' | 'featured';

export function ExplorePage({
  initialCategory,
  initialQuery,
}: {
  initialCategory?: string;
  initialQuery?: string;
}) {
  const { poems, authors, collections, categories, navigate } = useApp();

  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'All');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [visibleCount, setVisibleCount] = useState(9);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const languages = useMemo(() => {
    const set = new Set<string>(['English']);
    poems.forEach((p) => {
      if (p.language) set.add(p.language);
    });
    return ['All', ...Array.from(set)];
  }, [poems]);

  // Autocomplete suggestions matching poems, authors, collections, categories
  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];

    const matches: { label: string; kind: string; action: () => void }[] = [];

    poems.forEach((p) => {
      if (p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q)) {
        matches.push({
          label: p.title,
          kind: `Poem · ${p.authorPenName}`,
          action: () => navigate({ name: 'poem', slug: p.slug }),
        });
      }
    });

    authors.forEach((a) => {
      if (a.penName.toLowerCase().includes(q) || a.username.toLowerCase().includes(q)) {
        matches.push({
          label: a.penName,
          kind: 'Author',
          action: () => navigate({ name: 'author', username: a.username }),
        });
      }
    });

    collections.forEach((c) => {
      if (c.title.toLowerCase().includes(q)) {
        matches.push({
          label: c.title,
          kind: 'Collection',
          action: () => navigate({ name: 'collection', collectionId: c.collectionId }),
        });
      }
    });

    categories.forEach((cat) => {
      if (cat.name.toLowerCase().includes(q)) {
        matches.push({
          label: cat.name,
          kind: 'Emotion',
          action: () => {
            setSelectedCategory(cat.name);
            setSearchQuery('');
            setShowSuggestions(false);
          },
        });
      }
    });

    return matches.slice(0, 7);
  }, [authors, categories, collections, navigate, poems, searchQuery]);

  const filteredPoems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = poems.filter((p) => {
      if (selectedCategory !== 'All' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (selectedLanguage !== 'All' && p.language.toLowerCase() !== selectedLanguage.toLowerCase()) {
        return false;
      }
      if (sortBy === 'featured' && !p.isFeatured) {
        // Still allow if user explicitly searches, otherwise narrow to featured
        if (!q) return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.authorPenName.toLowerCase().includes(q) ||
        p.authorUsername.toLowerCase().includes(q) ||
        (p.collectionTitle || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.language.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') return b.viewCount - a.viewCount;
      if (sortBy === 'liked') return b.likeCount - a.likeCount;
      if (sortBy === 'bookmarked') return b.bookmarkCount - a.bookmarkCount;
      if (sortBy === 'featured') return Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      return (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || '');
    });
  }, [poems, searchQuery, selectedCategory, selectedLanguage, sortBy]);

  const visiblePoems = filteredPoems.slice(0, visibleCount);

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#E5DDD0] dark:border-[#2B2622]">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Public Poetry Library
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#1F1B18] dark:text-[#EFEAE2]">
            Explore Poems
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate({ name: 'read' })}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm border border-[#E5DDD0] dark:border-[#2B2622] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] self-start md:self-auto cursor-pointer"
        >
          <BookOpen className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
          Vertical Reading Room
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="py-8 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Search with autocomplete */}
          <div className="lg:col-span-6 relative">
            <Search className="w-4 h-4 text-[#7A6F64] dark:text-[#9C9185] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => window.setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Search poem titles, lines, poets, collections, emotions..."
              aria-label="Search poetry library"
              className="w-full pl-11 pr-10 py-3 text-sm bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#8C3B2B]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A6F64] hover:text-[#1F1B18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-[#FAF7F2] dark:bg-[#221E1A] border border-[#E5DDD0] dark:border-[#2B2622] shadow-lg z-30 divide-y divide-[#E5DDD0]/60 dark:divide-[#2B2622]">
                {suggestions.map((s, idx) => (
                  <button
                    key={`${s.label}-${idx}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      s.action();
                    }}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-4 hover:bg-[#F2ECE1] dark:hover:bg-[#292420] cursor-pointer"
                  >
                    <span className="text-sm text-[#1F1B18] dark:text-[#EFEAE2] truncate">
                      {s.label}
                    </span>
                    <span className="text-xs text-[#7A6F64] dark:text-[#9C9185] shrink-0">
                      {s.kind}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Sort poems"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full px-4 py-3 text-sm bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#8C3B2B]"
            >
              <option value="newest">Sort: Newest</option>
              <option value="popular">Sort: Most Popular</option>
              <option value="liked">Sort: Most Liked</option>
              <option value="bookmarked">Sort: Most Bookmarked</option>
              <option value="featured">Sort: Featured</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Filter by language"
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="w-full px-4 py-3 text-sm bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#8C3B2B]"
            >
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  Language: {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Emotion Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {['All', ...categories.map((c) => c.name)].map((catName) => {
            const active = selectedCategory.toLowerCase() === catName.toLowerCase();
            return (
              <button
                key={catName}
                type="button"
                onClick={() => {
                  setSelectedCategory(catName);
                  setVisibleCount(9);
                }}
                className={`px-3.5 py-2 text-xs whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412] dark:border-[#EFEAE2]'
                    : 'border-[#E5DDD0] dark:border-[#2B2622] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#8C3B2B] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                }`}
              >
                {catName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-6 tabular-nums">
        <span>
          Showing {visiblePoems.length} of {filteredPoems.length}{' '}
          {filteredPoems.length === 1 ? 'poem' : 'poems'}
        </span>
        {(searchQuery || selectedCategory !== 'All' || selectedLanguage !== 'All' || sortBy !== 'newest') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setSelectedLanguage('All');
              setSortBy('newest');
            }}
            className="text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
          >
            Reset all filters
          </button>
        )}
      </div>

      {/* Results Grid or Useful Empty State */}
      {visiblePoems.length === 0 ? (
        <div className="border border-[#E5DDD0] dark:border-[#2B2622] bg-[#F2ECE1]/40 dark:bg-[#1B1815] p-14 text-center">
          <h2 className="font-editorial text-2xl text-[#1F1B18] dark:text-[#EFEAE2] mb-3">
            No verses matched your search
          </h2>
          <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] max-w-md mx-auto mb-6 leading-relaxed">
            Try searching a broader emotion such as Love, Healing, or Memories, or clear your
            current filters to return to the full library.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setSelectedLanguage('All');
                setSortBy('newest');
              }}
              className="px-5 py-2.5 text-sm bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] cursor-pointer"
            >
              Show All Poems
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('Love');
              }}
              className="px-5 py-2.5 text-sm border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#8C3B2B] cursor-pointer"
            >
              Browse Love
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('Healing');
              }}
              className="px-5 py-2.5 text-sm border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#8C3B2B] cursor-pointer"
            >
              Browse Healing
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {visiblePoems.map((poem) => (
              <PoemCard key={poem.poemId} poem={poem} />
            ))}
          </div>

          {visibleCount < filteredPoems.length && (
            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 9)}
                className="px-7 py-3 text-sm border border-[#E5DDD0] dark:border-[#2B2622] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] cursor-pointer"
              >
                Load More Poems
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
