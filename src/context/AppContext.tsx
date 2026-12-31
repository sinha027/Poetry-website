import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { deleteDoc, doc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { BOOTSTRAP_ADMIN_EMAIL, updateDocumentMeta } from '../lib/utils';
import {
  recordSiteVisitOncePerSession,
  trackPoemViewEvent,
  trackShareEvent,
} from '../lib/analytics';
import {
  DEFAULT_BOOK_SETTINGS,
  DEMO_CATEGORIES,
} from '../data/demoCatalog';
import {
  checkIsAdminRecord,
  ensureUserProfile,
  fetchPublicLibrary,
  fetchUserActivity,
  incrementShareCountInDb,
  markNotificationReadInDb,
  recordReadingHistoryInDb,
  saveBookSettingsInDb,
  submitReportInDb,
  toggleBookmarkInDb,
  toggleFollowInDb,
  toggleLikeInDb,
} from '../services/firestoreService';
import type {
  AppNotification,
  AuthorProfile,
  BookSettings,
  ModerationReport,
  Poem,
  PoetryCategory,
  PoetryCollection,
  ReadingHistoryItem,
  ReadingPreferences,
  RouteView,
  UserProfile,
} from '../types';

const PREFS_KEY = 'silent_verse_reading_prefs_v1';
const AUTHOR_MODE_KEY = 'magical_love_author_mode_v1';

function loadInitialAuthorMode(): boolean {
  try {
    return localStorage.getItem(AUTHOR_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

const DEFAULT_PREFS: ReadingPreferences = {
  theme: 'light',
  fontSize: 'md',
  fontFamily: 'poetry',
  lineSpacing: 'relaxed',
  emailNotifications: true,
};

function loadInitialPrefs(): ReadingPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function parsePathname(pathname: string, search: string): RouteView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (clean === '/' || clean === '/home') return { name: 'home' };
  if (clean === '/explore') {
    return {
      name: 'explore',
      category: params.get('category') || undefined,
      query: params.get('q') || undefined,
    };
  }
  if (clean === '/read') {
    return {
      name: 'read',
      slug: params.get('poem') || undefined,
      collectionId: params.get('collection') || undefined,
    };
  }
  if (clean.startsWith('/poem/')) {
    return { name: 'poem', slug: decodeURIComponent(clean.slice('/poem/'.length)) };
  }
  if (clean === '/collections') return { name: 'collections' };
  if (clean.startsWith('/collection/')) {
    return { name: 'collection', collectionId: decodeURIComponent(clean.slice('/collection/'.length)) };
  }
  if (clean === '/authors') return { name: 'authors' };
  if (clean.startsWith('/author/')) {
    return { name: 'author', username: decodeURIComponent(clean.slice('/author/'.length)) };
  }
  if (clean === '/categories') return { name: 'categories' };
  if (clean === '/daily') return { name: 'daily' };
  if (clean === '/about') return { name: 'about' };
  if (clean === '/contact') return { name: 'contact' };
  if (clean === '/privacy') return { name: 'legal', doc: 'privacy' };
  if (clean === '/terms') return { name: 'legal', doc: 'terms' };
  if (clean === '/copyright') return { name: 'legal', doc: 'copyright' };
  if (clean === '/guidelines') return { name: 'legal', doc: 'guidelines' };
  if (clean === '/login') return { name: 'auth', mode: 'login' };
  if (clean === '/register') return { name: 'auth', mode: 'register' };
  if (clean === '/become-author') return { name: 'read' };
  if (clean === '/reader') return { name: 'reader', tab: params.get('tab') || 'library' };
  if (clean === '/studio') return { name: 'studio', tab: params.get('tab') || 'overview' };
  if (clean === '/admin') return { name: 'admin', tab: params.get('tab') || 'overview' };
  return { name: 'home' };
}

export function routeToPath(route: RouteView): string {
  switch (route.name) {
    case 'home':
      return '/';
    case 'explore': {
      const qs = new URLSearchParams();
      if (route.category) qs.set('category', route.category);
      if (route.query) qs.set('q', route.query);
      const qStr = qs.toString();
      return qStr ? `/explore?${qStr}` : '/explore';
    }
    case 'read': {
      const qs = new URLSearchParams();
      if (route.slug) qs.set('poem', route.slug);
      if (route.collectionId) qs.set('collection', route.collectionId);
      const qStr = qs.toString();
      return qStr ? `/read?${qStr}` : '/read';
    }
    case 'poem':
      return `/poem/${encodeURIComponent(route.slug)}`;
    case 'collections':
      return '/collections';
    case 'collection':
      return `/collection/${encodeURIComponent(route.collectionId)}`;
    case 'authors':
      return '/authors';
    case 'author':
      return `/author/${encodeURIComponent(route.username)}`;
    case 'categories':
      return '/categories';
    case 'daily':
      return '/daily';
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'legal':
      return `/${route.doc}`;
    case 'auth':
      if (route.mode === 'register') return '/register';
      if (route.mode === 'author-apply') return '/become-author';
      return '/login';
    case 'reader':
      return route.tab ? `/reader?tab=${route.tab}` : '/reader';
    case 'studio':
      return route.tab ? `/studio?tab=${route.tab}` : '/studio';
    case 'admin':
      return route.tab ? `/admin?tab=${route.tab}` : '/admin';
  }
}

interface ReportTarget {
  contentType: ModerationReport['contentType'];
  contentId: string;
  label: string;
}

interface ToastMessage {
  id: number;
  text: string;
  tone?: 'neutral' | 'error';
}

interface AppContextValue {
  route: RouteView;
  navigate: (next: RouteView) => void;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  authorProfile: AuthorProfile | null;
  isAdmin: boolean;
  isApprovedAuthor: boolean;
  authorMode: boolean;
  setAuthorMode: (next: boolean) => void;
  toggleAuthorMode: () => void;
  poems: Poem[];
  authors: AuthorProfile[];
  collections: PoetryCollection[];
  categories: PoetryCategory[];
  myAuthorPoems: Poem[];
  myAuthorCollections: PoetryCollection[];
  bookmarkedIds: Set<string>;
  likedIds: Set<string>;
  followedAuthorIds: Set<string>;
  readingHistory: ReadingHistoryItem[];
  notifications: AppNotification[];
  prefs: ReadingPreferences;
  updatePrefs: (patch: Partial<ReadingPreferences>) => void;
  toggleTheme: () => void;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshUserActivity: () => Promise<void>;
  toggleBookmark: (poem: Poem) => Promise<void>;
  toggleLike: (poem: Poem) => Promise<void>;
  toggleFollow: (author: AuthorProfile) => Promise<void>;
  recordRead: (poem: Poem) => void;
  trackShare: (poem: Poem) => void;
  markNotificationRead: (notificationId: string) => Promise<void>;
  postcardPoem: Poem | null;
  openPostcard: (poem: Poem) => void;
  closePostcard: () => void;
  reportTarget: ReportTarget | null;
  openReport: (target: ReportTarget) => void;
  closeReport: () => void;
  submitReport: (reason: string) => Promise<void>;
  showToast: (text: string, tone?: 'neutral' | 'error') => void;
  toast: ToastMessage | null;
  bookSettings: BookSettings;
  updateBookSettings: (next: BookSettings) => Promise<void>;
  incrementCommentCount: (poemId: string) => void;
  setUserProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  setAuthorProfile: React.Dispatch<React.SetStateAction<AuthorProfile | null>>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<RouteView>(() =>
    parsePathname(window.location.pathname, window.location.search)
  );
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authorProfile, setAuthorProfile] = useState<AuthorProfile | null>(null);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);

  const [livePoems, setLivePoems] = useState<Poem[]>([]);
  const [liveAuthors, setLiveAuthors] = useState<AuthorProfile[]>([]);
  const [liveCollections, setLiveCollections] = useState<PoetryCollection[]>([]);
  const [liveCategories, setLiveCategories] = useState<PoetryCategory[]>([]);
  const [realLikeCounts, setRealLikeCounts] = useState<Record<string, number>>({});
  const [realCommentCounts, setRealCommentCounts] = useState<Record<string, number>>({});
  const [bookSettings, setBookSettings] = useState<BookSettings>(DEFAULT_BOOK_SETTINGS);

  const [myAuthorPoems, setMyAuthorPoems] = useState<Poem[]>([]);
  const [myAuthorCollections, setMyAuthorCollections] = useState<PoetryCollection[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [followedAuthorIds, setFollowedAuthorIds] = useState<Set<string>>(new Set());
  const [readingHistory, setReadingHistory] = useState<ReadingHistoryItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [prefs, setPrefs] = useState<ReadingPreferences>(loadInitialPrefs);
  const [authorModePref, setAuthorModePref] = useState<boolean>(loadInitialAuthorMode);
  const [postcardPoem, setPostcardPoem] = useState<Poem | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  // Sync light / dark theme class on document root
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota issues
    }
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<ReadingPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  // Browser navigation sync
  useEffect(() => {
    const onPopState = () => {
      setRoute(parsePathname(window.location.pathname, window.location.search));
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: RouteView) => {
    const nextPath = routeToPath(next);
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load public library + authentic Firestore likes/comments + book settings
  const refreshLibrary = useCallback(async () => {
    const res = await fetchPublicLibrary();
    setLivePoems(res.poems);
    setLiveAuthors(res.authors);
    setLiveCollections(res.collections);
    setLiveCategories(res.categories);
    setRealLikeCounts(res.likeCounts);
    setRealCommentCounts(res.commentCounts);
    if (res.bookSettings) {
      setBookSettings({
        ...DEFAULT_BOOK_SETTINGS,
        ...res.bookSettings,
        authorName: res.bookSettings.authorName || DEFAULT_BOOK_SETTINGS.authorName,
        authorSubtitle: res.bookSettings.authorSubtitle || DEFAULT_BOOK_SETTINGS.authorSubtitle,
        authorImage: res.bookSettings.authorImage || DEFAULT_BOOK_SETTINGS.authorImage,
        aboutHeading: res.bookSettings.aboutHeading || DEFAULT_BOOK_SETTINGS.aboutHeading,
        aboutBio: res.bookSettings.aboutBio || DEFAULT_BOOK_SETTINGS.aboutBio,
        bookBrief: res.bookSettings.bookBrief || DEFAULT_BOOK_SETTINGS.bookBrief,
        linkedinUrl: res.bookSettings.linkedinUrl || DEFAULT_BOOK_SETTINGS.linkedinUrl,
      });
    }
  }, []);

  const updateBookSettings = useCallback(
    async (next: BookSettings) => {
      const saved = await saveBookSettingsInDb(next);
      setBookSettings({
        ...DEFAULT_BOOK_SETTINGS,
        ...saved,
        authorImage: saved.authorImage || DEFAULT_BOOK_SETTINGS.authorImage,
      });
    },
    []
  );

  const incrementCommentCount = useCallback((poemId: string) => {
    setRealCommentCounts((prev) => ({
      ...prev,
      [poemId]: (prev[poemId] ?? 0) + 1,
    }));
  }, []);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  const isAdmin = useMemo(() => {
    if (!firebaseUser) return false;
    if (hasAdminDoc) return true;
    return (
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified === true
    );
  }, [firebaseUser, hasAdminDoc]);

  // Load user-specific activity
  const refreshUserActivity = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const activity = await fetchUserActivity(firebaseUser.uid, isAdmin);
      setBookmarkedIds(new Set(activity.bookmarks));
      setLikedIds(new Set(activity.likes));
      setFollowedAuthorIds(new Set(activity.follows));
      setReadingHistory(activity.history);
      setNotifications(activity.notifications);
      setAuthorProfile(activity.authorProfile);
      setMyAuthorPoems(activity.authorPoems);
      setMyAuthorCollections(activity.authorCollections);
    } catch (err) {
      console.warn('Could not refresh user activity:', err);
    }
  }, [firebaseUser, isAdmin]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const [profile, adminDocExists] = await Promise.all([
            ensureUserProfile({
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || user.email?.split('@')[0] || 'Reader',
              profileImage: user.photoURL || '',
            }),
            checkIsAdminRecord(user.uid),
          ]);
          setUserProfile(profile);
          setHasAdminDoc(adminDocExists);
        } catch (err) {
          console.error('Auth profile sync error:', err);
        }
      } else {
        setUserProfile(null);
        setAuthorProfile(null);
        setHasAdminDoc(false);
        setBookmarkedIds(new Set());
        setLikedIds(new Set());
        setFollowedAuthorIds(new Set());
        setReadingHistory([]);
        setNotifications([]);
        setMyAuthorPoems([]);
        setMyAuthorCollections([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (authReady && firebaseUser) {
      refreshUserActivity();
    }
  }, [authReady, firebaseUser, refreshUserActivity]);

  // Only the author/maker of the website (isAdmin) can compose & manage the poetry book
  const isApprovedAuthor = isAdmin;
  const authorMode = isAdmin && authorModePref;

  // Record anonymous, privacy-conscious reader site visit once per session
  // (Skips studio/admin routes and active author mode so editing does not skew reader analytics)
  useEffect(() => {
    if (!authReady) return;
    if (authorMode) return;
    if (route.name === 'studio' || route.name === 'admin') return;
    recordSiteVisitOncePerSession({
      isAuthenticatedReader: Boolean(firebaseUser),
    });
  }, [authReady, authorMode, firebaseUser, route.name]);

  const setAuthorMode = useCallback(
    (next: boolean) => {
      if (!isAdmin) return;
      setAuthorModePref(next);
      try {
        localStorage.setItem(AUTHOR_MODE_KEY, next ? 'true' : 'false');
      } catch {
        // Ignore storage quota issues
      }
      if (!next && (route.name === 'studio' || route.name === 'admin')) {
        navigate({ name: 'home' });
      }
      showToast(next ? 'Author Mode turned on.' : 'Returned to Reader view.');
    },
    [isAdmin, navigate, route.name, showToast]
  );

  const toggleAuthorMode = useCallback(() => {
    setAuthorMode(!authorMode);
  }, [authorMode, setAuthorMode]);

  // Strictly original poems, authors, and collections published in Firestore (zero demo poetry)
  const poems = useMemo(() => {
    return livePoems.map((p) => ({
      ...p,
      likeCount: realLikeCounts[p.poemId] ?? 0,
      commentCount: realCommentCounts[p.poemId] ?? 0,
    }));
  }, [livePoems, realLikeCounts, realCommentCounts]);

  const authors = useMemo(() => liveAuthors, [liveAuthors]);

  const collections = useMemo(() => liveCollections, [liveCollections]);

  const categories = useMemo(() => {
    const liveSlugs = new Set(liveCategories.map((c) => c.slug));
    return [...liveCategories, ...DEMO_CATEGORIES.filter((c) => !liveSlugs.has(c.slug))];
  }, [liveCategories]);

  // Dynamic SEO metadata updates on route change
  useEffect(() => {
    if (route.name === 'poem') {
      const found = poems.find((p) => p.slug === route.slug);
      if (found) {
        updateDocumentMeta({
          title: `${found.title} — Magical Love`,
          description: found.excerpt.replace(/\n/g, ' ').slice(0, 155),
          path: `/poem/${found.slug}`,
        });
        return;
      }
    }
    if (route.name === 'author') {
      const found = authors.find((a) => a.username === route.username);
      if (found) {
        updateDocumentMeta({
          title: `${found.penName} — Magical Love`,
          description: found.biography.slice(0, 155),
          path: `/author/${found.username}`,
        });
        return;
      }
    }
    if (route.name === 'collection') {
      const found = collections.find((c) => c.collectionId === route.collectionId);
      if (found) {
        updateDocumentMeta({
          title: `${found.title} — Magical Love`,
          description: found.description.slice(0, 155),
          path: `/collection/${found.collectionId}`,
        });
        return;
      }
    }
    updateDocumentMeta({
      title: 'Magical Love — The Collection of Poems',
      description:
        'A universe of feelings, a million ways to express. Read Magical Love, a living digital poetry book with shareable postcards.',
      path: routeToPath(route),
    });
  }, [route, poems, authors, collections]);

  // Auth actions
  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
    showToast('Signed in with your Gmail account.');
  }, [showToast]);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Optional verification dispatch
      }
      showToast('Account created. Check your inbox to verify your email address.');
    },
    [showToast]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      showToast('Signed in successfully.');
    },
    [showToast]
  );

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    showToast('You have signed out.');
    navigate({ name: 'home' });
  }, [navigate, showToast]);

  const deleteAccount = useCallback(async () => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    await deleteDoc(doc(db, 'users', uid));
    await deleteUser(firebaseUser);
    showToast('Your reader account has been removed.');
    navigate({ name: 'home' });
  }, [firebaseUser, navigate, showToast]);

  // Engagement actions
  const toggleBookmark = useCallback(
    async (poem: Poem) => {
      if (!firebaseUser) {
        showToast('Sign in to save poems to your library.');
        navigate({ name: 'auth', mode: 'login' });
        return;
      }
      if (!firebaseUser.emailVerified) {
        showToast('Please verify your email or sign in with Google to save bookmarks.', 'error');
        return;
      }
      const currently = bookmarkedIds.has(poem.poemId);
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (currently) next.delete(poem.poemId);
        else next.add(poem.poemId);
        return next;
      });
      setLivePoems((prev) =>
        prev.map((p) =>
          p.poemId === poem.poemId
            ? { ...p, bookmarkCount: Math.max(0, p.bookmarkCount + (currently ? -1 : 1)) }
            : p
        )
      );
      try {
        await toggleBookmarkInDb({
          readerId: firebaseUser.uid,
          poem,
          currentlyBookmarked: currently,
        });
        showToast(currently ? 'Removed from your library.' : 'Saved to your library.');
      } catch {
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          if (currently) next.add(poem.poemId);
          else next.delete(poem.poemId);
          return next;
        });
        showToast('Unable to update bookmark right now.', 'error');
      }
    },
    [bookmarkedIds, firebaseUser, navigate, showToast]
  );

  const toggleLike = useCallback(
    async (poem: Poem) => {
      if (!firebaseUser) {
        showToast('Sign in with your Gmail account to like poems.');
        navigate({ name: 'auth', mode: 'login' });
        return;
      }
      if (!firebaseUser.emailVerified) {
        showToast('Please sign in with your verified Gmail account to like poems.', 'error');
        return;
      }
      const currently = likedIds.has(poem.poemId);
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (currently) next.delete(poem.poemId);
        else next.add(poem.poemId);
        return next;
      });
      setRealLikeCounts((prev) => ({
        ...prev,
        [poem.poemId]: Math.max(0, (prev[poem.poemId] ?? 0) + (currently ? -1 : 1)),
      }));
      try {
        await toggleLikeInDb({
          readerId: firebaseUser.uid,
          readerName: userProfile?.displayName || firebaseUser.displayName || 'A reader',
          poem,
          currentlyLiked: currently,
        });
      } catch {
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (currently) next.add(poem.poemId);
          else next.delete(poem.poemId);
          return next;
        });
        setRealLikeCounts((prev) => ({
          ...prev,
          [poem.poemId]: Math.max(0, (prev[poem.poemId] ?? 0) + (currently ? 1 : -1)),
        }));
        showToast('Unable to update appreciation right now.', 'error');
      }
    },
    [firebaseUser, likedIds, navigate, showToast, userProfile]
  );

  const toggleFollow = useCallback(
    async (author: AuthorProfile) => {
      if (!firebaseUser) {
        showToast('Sign in to follow authors.');
        navigate({ name: 'auth', mode: 'login' });
        return;
      }
      if (!firebaseUser.emailVerified) {
        showToast('Please verify your email or sign in with Google to follow authors.', 'error');
        return;
      }
      const currently = followedAuthorIds.has(author.uid);
      setFollowedAuthorIds((prev) => {
        const next = new Set(prev);
        if (currently) next.delete(author.uid);
        else next.add(author.uid);
        return next;
      });
      setLiveAuthors((prev) =>
        prev.map((a) =>
          a.uid === author.uid
            ? { ...a, followerCount: Math.max(0, a.followerCount + (currently ? -1 : 1)) }
            : a
        )
      );
      try {
        await toggleFollowInDb({
          readerId: firebaseUser.uid,
          readerName: userProfile?.displayName || firebaseUser.displayName || 'A reader',
          author,
          currentlyFollowed: currently,
        });
        showToast(currently ? `Unfollowed ${author.penName}.` : `Following ${author.penName}.`);
      } catch {
        setFollowedAuthorIds((prev) => {
          const next = new Set(prev);
          if (currently) next.add(author.uid);
          else next.delete(author.uid);
          return next;
        });
        showToast('Unable to update follow status right now.', 'error');
      }
    },
    [firebaseUser, followedAuthorIds, navigate, showToast, userProfile]
  );

  const recordRead = useCallback(
    (poem: Poem) => {
      // Track additive analytics for both guest and signed-in readers (excluding active author studio mode)
      if (!authorMode) {
        trackPoemViewEvent({
          poemId: poem.poemId,
          isDemo: poem.isDemo,
          status: poem.status,
          isAuthenticatedReader: Boolean(firebaseUser),
        });
      }
      if (!firebaseUser || !firebaseUser.emailVerified) return;
      recordReadingHistoryInDb(firebaseUser.uid, poem);
      setReadingHistory((prev) => {
        const filtered = prev.filter((item) => item.poemId !== poem.poemId);
        return [
          {
            historyId: `${firebaseUser.uid}_${poem.poemId}`,
            readerId: firebaseUser.uid,
            poemId: poem.poemId,
            lastReadAt: new Date().toISOString(),
          },
          ...filtered,
        ].slice(0, 50);
      });
    },
    [authorMode, firebaseUser]
  );

  const trackShare = useCallback(
    (poem: Poem) => {
      if (!authorMode) {
        trackShareEvent();
      }
      incrementShareCountInDb(poem);
    },
    [authorMode]
  );

  const markNotificationRead = useCallback(async (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.notificationId === notificationId ? { ...n, isRead: true } : n))
    );
    await markNotificationReadInDb(notificationId);
  }, []);

  const submitReport = useCallback(
    async (reason: string) => {
      if (!reportTarget) return;
      if (!firebaseUser || !firebaseUser.emailVerified) {
        showToast('Please sign in with a verified account to submit a report.', 'error');
        return;
      }
      await submitReportInDb({
        reporterId: firebaseUser.uid,
        contentType: reportTarget.contentType,
        contentId: reportTarget.contentId,
        reason,
      });
      setReportTarget(null);
      showToast('Thank you. Your moderation report has been submitted.');
    },
    [firebaseUser, reportTarget, showToast]
  );

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        firebaseUser,
        authReady,
        userProfile,
        authorProfile,
        isAdmin,
        isApprovedAuthor,
        authorMode,
        setAuthorMode,
        toggleAuthorMode,
        poems,
        authors,
        collections,
        categories,
        myAuthorPoems,
        myAuthorCollections,
        bookmarkedIds,
        likedIds,
        followedAuthorIds,
        readingHistory,
        notifications,
        prefs,
        updatePrefs,
        toggleTheme,
        signInWithGoogle,
        registerWithEmail,
        signInWithEmail,
        signOutUser,
        deleteAccount,
        refreshLibrary,
        refreshUserActivity,
        toggleBookmark,
        toggleLike,
        toggleFollow,
        recordRead,
        trackShare,
        markNotificationRead,
        postcardPoem,
        openPostcard: setPostcardPoem,
        closePostcard: () => setPostcardPoem(null),
        reportTarget,
        openReport: setReportTarget,
        closeReport: () => setReportTarget(null),
        submitReport,
        showToast,
        toast,
        bookSettings,
        updateBookSettings,
        incrementCommentCount,
        setUserProfile,
        setAuthorProfile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
