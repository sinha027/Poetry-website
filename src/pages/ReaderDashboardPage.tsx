import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Bookmark,
  BookOpen,
  Compass,
  Feather,
  Heart,
  History,
  Settings,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuthorAvatar, BookCoverVisual } from '../components/EditorialMedia';
import { PoemCard } from '../components/PoemCard';
import { formatEditorialDate } from '../lib/utils';
import { updateReaderProfile } from '../services/firestoreService';

type ReaderTab = 'library' | 'history' | 'discover' | 'engagement' | 'profile' | 'settings';

export function ReaderDashboardPage({ initialTab = 'library' }: { initialTab?: string }) {
  const {
    firebaseUser,
    userProfile,
    setUserProfile,
    isAdmin,
    authorMode,
    poems,
    authors,
    collections,
    categories,
    bookmarkedIds,
    likedIds,
    followedAuthorIds,
    readingHistory,
    notifications,
    markNotificationRead,
    prefs,
    updatePrefs,
    deleteAccount,
    navigate,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<ReaderTab>(
    (['library', 'history', 'discover', 'engagement', 'profile', 'settings'].includes(initialTab)
      ? initialTab
      : 'library') as ReaderTab
  );

  // Profile edit state
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [username, setUsername] = useState(userProfile?.username || '');
  const [bio, setBio] = useState(userProfile?.bio || '');
  const [profileImage, setProfileImage] = useState(userProfile?.profileImage || '');
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(
    userProfile?.favoriteGenres || ['Love', 'Hope']
  );
  const [isPublic, setIsPublic] = useState(userProfile?.isPublic ?? true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const savedPoems = useMemo(
    () => poems.filter((p) => bookmarkedIds.has(p.poemId)),
    [bookmarkedIds, poems]
  );

  const likedPoems = useMemo(
    () => poems.filter((p) => likedIds.has(p.poemId)),
    [likedIds, poems]
  );

  const followedAuthors = useMemo(
    () => authors.filter((a) => followedAuthorIds.has(a.uid)),
    [authors, followedAuthorIds]
  );

  const bookmarkedCollections = useMemo(() => {
    const colIds = new Set(savedPoems.map((p) => p.collectionId).filter(Boolean));
    return collections.filter((c) => colIds.has(c.collectionId));
  }, [collections, savedPoems]);

  const historyPoems = useMemo(() => {
    return readingHistory
      .map((h) => ({
        item: h,
        poem: poems.find((p) => p.poemId === h.poemId),
      }))
      .filter((x): x is { item: typeof x.item; poem: NonNullable<typeof x.poem> } => Boolean(x.poem));
  }, [poems, readingHistory]);

  const recommendedPoems = useMemo(() => {
    const preferred = new Set(
      (userProfile?.favoriteGenres || favoriteGenres).map((g) => g.toLowerCase())
    );
    const matching = poems.filter(
      (p) => preferred.has(p.category.toLowerCase()) && !bookmarkedIds.has(p.poemId)
    );
    return (matching.length > 0 ? matching : poems).slice(0, 6);
  }, [bookmarkedIds, favoriteGenres, poems, userProfile]);

  const recommendedAuthors = useMemo(() => {
    return authors.filter((a) => !followedAuthorIds.has(a.uid)).slice(0, 4);
  }, [authors, followedAuthorIds]);

  if (!firebaseUser) {
    return (
      <main className="max-w-[600px] mx-auto px-6 py-24 text-center">
        <h1 className="font-editorial text-3xl mb-3">Sign in to open your Reader Library</h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-7">
          Your saved poems, reading history, favourite authors, and typography preferences sync
          across devices once signed in.
        </p>
        <button
          type="button"
          onClick={() => navigate({ name: 'auth', mode: 'login' })}
          className="btn-luxury px-7 py-3 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
        >
          Sign In
        </button>
      </main>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateReaderProfile(firebaseUser.uid, {
        displayName,
        username,
        bio,
        profileImage,
        favoriteGenres,
        isPublic,
      });
      setUserProfile((prev) =>
        prev
          ? { ...prev, displayName, username, bio, profileImage, favoriteGenres, isPublic }
          : prev
      );
      showToast('Reader profile updated.');
    } catch {
      showToast('Unable to save profile changes.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems: { id: ReaderTab; label: string; icon: React.ReactNode }[] = [
    { id: 'library', label: 'My Library', icon: <Bookmark className="w-4 h-4" /> },
    { id: 'history', label: 'Reading History', icon: <History className="w-4 h-4" /> },
    { id: 'discover', label: 'For You', icon: <Compass className="w-4 h-4" /> },
    { id: 'engagement', label: 'Engagement & Alerts', icon: <Bell className="w-4 h-4" /> },
    { id: 'profile', label: 'Reader Profile', icon: <User className="w-4 h-4" /> },
    { id: 'settings', label: 'Reading Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E5DDD0] dark:border-[#2B2622] mb-10">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Reader Dashboard
          </p>
          <h1 className="font-editorial text-4xl text-[#1F1B18] dark:text-[#EFEAE2]">
            {userProfile?.displayName || firebaseUser.displayName || 'Personal Library'}
          </h1>
        </div>
        {isAdmin && authorMode ? (
          <button
            type="button"
            onClick={() => navigate({ name: 'studio', tab: 'overview' })}
            className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 text-xs rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] self-start md:self-auto cursor-pointer"
          >
            <Feather className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
            Open Author Studio
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate({ name: 'read' })}
            className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 text-xs rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] self-start md:self-auto cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
            Read the Poetry Book
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-3 px-4 py-2.5 text-sm rounded-full whitespace-nowrap shrink-0 text-left border transition-all duration-200 cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#F2ECE1] dark:bg-[#24201C] border-[#B49A68] dark:border-[#C9AF7C] text-[#1F1B18] dark:text-[#EFEAE2] font-medium shadow-sm'
                    : 'border-transparent text-[#7A6F64] dark:text-[#9C9185] hover:bg-[#F2ECE1]/45 dark:hover:bg-[#221E1A]/45 hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Panel */}
        <section className="lg:col-span-9 min-w-0">
          {tab === 'library' && (
            <div className="space-y-12">
              <div>
                <h2 className="font-editorial text-2xl mb-5">
                  Saved Poems ({savedPoems.length})
                </h2>
                {savedPoems.length === 0 ? (
                  <div className="luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-8 text-center">
                    <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-4">
                      You have not bookmarked any poems yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'explore' })}
                      className="btn-luxury px-6 py-2.5 text-xs rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
                    >
                      Explore Library
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {savedPoems.map((p) => (
                      <PoemCard key={p.poemId} poem={p} compact />
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2 className="font-editorial text-2xl mb-5">
                  Favourite Authors ({followedAuthors.length})
                </h2>
                {followedAuthors.length === 0 ? (
                  <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
                    Follow poets to see their newest verses here.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {followedAuthors.map((a) => (
                      <motion.button
                        key={a.uid}
                        type="button"
                        whileHover={{ y: -2 }}
                        onClick={() => navigate({ name: 'author', username: a.username })}
                        className="luxe-surface rounded-2xl flex items-center gap-4 p-4 border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] hover:border-[#B49A68] text-left cursor-pointer"
                      >
                        <AuthorAvatar src={a.profileImage} name={a.penName} size="md" />
                        <div className="min-w-0">
                          <p className="font-editorial text-lg truncate">{a.penName}</p>
                          <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
                            @{a.username}
                          </p>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>

              {bookmarkedCollections.length > 0 && (
                <div>
                  <h2 className="font-editorial text-2xl mb-5">Collections From Your Shelf</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    {bookmarkedCollections.map((c) => (
                      <button
                        key={c.collectionId}
                        type="button"
                        onClick={() => navigate({ name: 'collection', collectionId: c.collectionId })}
                        className="text-left cursor-pointer"
                      >
                        <BookCoverVisual
                          coverImage={c.coverImage}
                          title={c.title}
                          authorPenName={c.authorPenName}
                          genre={c.genre}
                          isDemo={c.isDemo}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div>
              <div className="flex items-center justify-between gap-4 mb-6">
                <h2 className="font-editorial text-2xl">Reading History</h2>
                {historyPoems[0] && (
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'read', slug: historyPoems[0].poem.slug })}
                    className="btn-luxury inline-flex items-center gap-2 px-5 py-2 text-xs rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Continue Reading
                  </button>
                )}
              </div>
              {historyPoems.length === 0 ? (
                <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
                  Poems you open in the library or vertical reader will appear here automatically.
                </p>
              ) : (
                <div className="divide-y divide-[#E5DDD0] dark:divide-[#2B2622] border-t border-b border-[#E5DDD0] dark:border-[#2B2622]">
                  {historyPoems.map(({ item, poem }) => (
                    <div
                      key={item.historyId}
                      className="py-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => navigate({ name: 'poem', slug: poem.slug })}
                          className="font-poetry text-2xl hover:text-[#8C3B2B] dark:hover:text-[#C9735B] text-left cursor-pointer"
                        >
                          {poem.title}
                        </button>
                        <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
                          {poem.authorPenName} · Read {formatEditorialDate(item.lastReadAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate({ name: 'read', slug: poem.slug })}
                        className="text-xs text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
                      >
                        Resume →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'discover' && (
            <div className="space-y-12">
              <div>
                <h2 className="font-editorial text-2xl mb-2">Recommended Poems</h2>
                <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mb-6">
                  Curated from your favourite themes:{' '}
                  {(userProfile?.favoriteGenres || favoriteGenres).join(' · ') || 'All Emotions'}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {recommendedPoems.map((p) => (
                    <PoemCard key={p.poemId} poem={p} compact />
                  ))}
                </div>
              </div>

              <div>
                <h2 className="font-editorial text-2xl mb-5">Recommended Poets</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {recommendedAuthors.map((a) => (
                    <motion.button
                      key={a.uid}
                      type="button"
                      whileHover={{ y: -2 }}
                      onClick={() => navigate({ name: 'author', username: a.username })}
                      className="luxe-surface rounded-2xl flex items-center gap-4 p-5 border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] hover:border-[#B49A68] text-left cursor-pointer"
                    >
                      <AuthorAvatar src={a.profileImage} name={a.penName} size="md" />
                      <div className="min-w-0">
                        <p className="font-editorial text-lg truncate">{a.penName}</p>
                        <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] truncate">
                          {a.genres.join(' · ')}
                        </p>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'engagement' && (
            <div className="space-y-10">
              <div>
                <h2 className="font-editorial text-2xl mb-5">
                  Notifications ({notifications.filter((n) => !n.isRead).length} unread)
                </h2>
                {notifications.length === 0 ? (
                  <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
                    No notifications yet. Follow authors or engage with verses to stay updated.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {notifications.map((n) => (
                      <div
                        key={n.notificationId}
                        className={`p-4 rounded-2xl border flex items-center justify-between gap-4 transition-all ${
                          n.isRead
                            ? 'border-[#E5DDD0] dark:border-[#2B2622] opacity-75'
                            : 'border-[#B49A68] dark:border-[#C9AF7C] bg-[#F2ECE1]/45 dark:bg-[#24201C] shadow-sm'
                        }`}
                      >
                        <div>
                          <p className="text-sm">{n.message}</p>
                          <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mt-1">
                            {formatEditorialDate(n.createdAt)}
                          </p>
                        </div>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(n.notificationId)}
                            className="text-xs text-[#8C3B2B] dark:text-[#C9735B] hover:underline shrink-0 cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2 className="font-editorial text-2xl mb-5 inline-flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#8C3B2B] dark:text-[#C9735B]" />
                  Appreciated Poems ({likedPoems.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {likedPoems.map((p) => (
                    <PoemCard key={p.poemId} poem={p} compact />
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="max-w-xl space-y-5">
              <h2 className="font-editorial text-2xl mb-2">Reader Profile</h2>
              <div>
                <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  Profile Picture URL
                </label>
                <input
                  type="url"
                  maxLength={1000}
                  value={profileImage}
                  onChange={(e) => setProfileImage(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  Short Bio
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-2xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />
              </div>
              <div>
                <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
                  Favourite Poetry Emotions
                </p>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const active = favoriteGenres.includes(cat.name);
                    return (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onClick={() =>
                          setFavoriteGenres((prev) =>
                            prev.includes(cat.name)
                              ? prev.filter((x) => x !== cat.name)
                              : [...prev, cat.name]
                          )
                        }
                        className={`btn-luxury px-4 py-1.5 text-xs rounded-full border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                            : 'border-[#E5DDD0] dark:border-[#2B2622] text-[#7A6F64] hover:border-[#B49A68]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="accent-[#8C3B2B]"
                />
                Allow my reader display name to appear publicly on comments
              </label>

              <button
                type="submit"
                disabled={savingProfile}
                className="btn-luxury px-7 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-50 cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Reader Profile'}
              </button>
            </form>
          )}

          {tab === 'settings' && (
            <div className="max-w-xl space-y-8">
              <h2 className="font-editorial text-2xl">Reading &amp; Account Settings</h2>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
                    Reading Theme
                  </label>
                  <div className="flex gap-3">
                    {(['light', 'dark'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updatePrefs({ theme: mode })}
                        className={`btn-luxury px-5 py-2 text-xs rounded-full border transition-colors cursor-pointer ${
                          prefs.theme === mode
                            ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                            : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68]'
                        }`}
                      >
                        {mode === 'light' ? 'Daylight Paper' : 'Evening Reading'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
                    Poem Font Size
                  </label>
                  <div className="flex gap-2">
                    {(['sm', 'md', 'lg', 'xl'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updatePrefs({ fontSize: sz })}
                        className={`btn-luxury px-4 py-2 text-xs rounded-full border uppercase transition-colors cursor-pointer ${
                          prefs.fontSize === sz
                            ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                            : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
                    Reading Typeface
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'poetry', label: 'Lora Literary Serif' },
                        { id: 'editorial', label: 'Cormorant Garamond' },
                        { id: 'ui', label: 'Clean Sans' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updatePrefs({ fontFamily: f.id })}
                        className={`btn-luxury px-4 py-2 text-xs rounded-full border transition-colors cursor-pointer ${
                          prefs.fontFamily === f.id
                            ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                            : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
                    Line Spacing
                  </label>
                  <div className="flex gap-2">
                    {(['normal', 'relaxed', 'loose'] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => updatePrefs({ lineSpacing: sp })}
                        className={`btn-luxury px-4 py-2 text-xs rounded-full border capitalize transition-colors cursor-pointer ${
                          prefs.lineSpacing === sp
                            ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                            : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68]'
                        }`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.emailNotifications}
                    onChange={(e) => updatePrefs({ emailNotifications: e.target.checked })}
                    className="accent-[#8C3B2B]"
                  />
                  Receive notifications when followed poets publish new verses
                </label>
              </div>

              <div className="pt-8 border-t border-[#E5DDD0] dark:border-[#2B2622]">
                <h3 className="text-sm font-medium text-red-700 dark:text-red-400 mb-2">
                  Delete Reader Account
                </h3>
                <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mb-4">
                  Permanently removes your reader profile and signs you out.
                </p>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="btn-luxury px-5 py-2 text-xs rounded-full border border-red-700/50 text-red-700 dark:text-red-400 hover:bg-red-700/10 cursor-pointer"
                  >
                    Delete Account
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteAccount();
                        } catch {
                          showToast(
                            'Please sign out and sign back in recently before deleting your account.',
                            'error'
                          );
                        }
                      }}
                      className="btn-luxury px-5 py-2 text-xs rounded-full bg-red-700 text-white cursor-pointer"
                    >
                      Confirm Permanent Deletion
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="btn-luxury px-5 py-2 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
