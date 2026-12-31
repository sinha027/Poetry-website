import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  EMAIL_PATTERN,
  ID_PATTERN,
  SLUG_PATTERN,
  isSafeAuthorImageUrl,
  sanitizeUsername,
  slugify,
  timestampToIso,
  truncateString,
} from '../lib/utils';
import type {
  AnalyticsDailyRecord,
  AnalyticsPoemViewRecord,
  AnalyticsVisitorRecord,
  AppNotification,
  AuthorAnalyticsPayload,
  AuthorApplicationPrivate,
  AuthorProfile,
  BookSettings,
  ModerationReport,
  Poem,
  PoemComment,
  PoetryCategory,
  PoetryCollection,
  ReadingHistoryItem,
  UserProfile,
} from '../types';

function mapPoem(id: string, data: Record<string, unknown>): Poem {
  return {
    poemId: String(data.poemId ?? id),
    authorId: String(data.authorId ?? ''),
    authorPenName: String(data.authorPenName ?? 'Unknown Poet'),
    authorUsername: String(data.authorUsername ?? ''),
    authorAvatar: data.authorAvatar ? String(data.authorAvatar) : undefined,
    title: String(data.title ?? ''),
    subtitle: data.subtitle ? String(data.subtitle) : undefined,
    content: String(data.content ?? ''),
    excerpt: String(data.excerpt ?? ''),
    intro: data.intro ? String(data.intro) : undefined,
    category: String(data.category ?? 'Love'),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    language: String(data.language ?? 'English'),
    collectionId: data.collectionId ? String(data.collectionId) : undefined,
    collectionTitle: data.collectionTitle ? String(data.collectionTitle) : undefined,
    coverImage: data.coverImage ? String(data.coverImage) : undefined,
    slug: String(data.slug ?? id),
    status: (data.status as Poem['status']) ?? 'published',
    commentsEnabled: Boolean(data.commentsEnabled ?? true),
    copyrightDeclaration: Boolean(data.copyrightDeclaration ?? true),
    isFeatured: Boolean(data.isFeatured ?? false),
    isDailyVerse: Boolean(data.isDailyVerse ?? false),
    isDemo: false,
    publishedAt: data.publishedAt ? timestampToIso(data.publishedAt) : undefined,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
    viewCount: Number(data.viewCount ?? 0),
    likeCount: Number(data.likeCount ?? 0),
    bookmarkCount: Number(data.bookmarkCount ?? 0),
    shareCount: Number(data.shareCount ?? 0),
  };
}

function mapCollection(id: string, data: Record<string, unknown>): PoetryCollection {
  return {
    collectionId: String(data.collectionId ?? id),
    authorId: String(data.authorId ?? ''),
    authorPenName: String(data.authorPenName ?? 'Poet'),
    title: String(data.title ?? ''),
    subtitle: data.subtitle ? String(data.subtitle) : undefined,
    description: String(data.description ?? ''),
    coverImage: data.coverImage ? String(data.coverImage) : undefined,
    genre: String(data.genre ?? 'Love'),
    language: String(data.language ?? 'English'),
    poemIds: Array.isArray(data.poemIds) ? data.poemIds.map(String) : [],
    publicationDate: data.publicationDate ? String(data.publicationDate) : undefined,
    status: (data.status as PoetryCollection['status']) ?? 'published',
    isDemo: false,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

function mapAuthor(id: string, data: Record<string, unknown>): AuthorProfile {
  return {
    uid: String(data.uid ?? id),
    penName: String(data.penName ?? 'Poet'),
    username: String(data.username ?? id),
    profileImage: data.profileImage ? String(data.profileImage) : undefined,
    biography: String(data.biography ?? ''),
    country: data.country ? String(data.country) : undefined,
    language: String(data.language ?? 'English'),
    genres: Array.isArray(data.genres) ? data.genres.map(String) : [],
    socialLinks: (data.socialLinks as AuthorProfile['socialLinks']) ?? {},
    website: data.website ? String(data.website) : undefined,
    approvalStatus: (data.approvalStatus as AuthorProfile['approvalStatus']) ?? 'pending',
    isFeatured: Boolean(data.isFeatured ?? false),
    followerCount: Number(data.followerCount ?? 0),
    isDemo: false,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function fetchPublicLibrary(): Promise<{
  poems: Poem[];
  authors: AuthorProfile[];
  collections: PoetryCollection[];
  categories: PoetryCategory[];
  likeCounts: Record<string, number>;
  commentCounts: Record<string, number>;
  bookSettings: BookSettings | null;
}> {
  try {
    const [poemsSnap, authorsSnap, colsSnap, catsSnap, likesSnap, commentsSnap, settingsSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'poems'), where('status', '==', 'published'), limit(60))),
        getDocs(
          query(
            collection(db, 'authorProfiles'),
            where('approvalStatus', '==', 'approved'),
            limit(50)
          )
        ),
        getDocs(query(collection(db, 'collections'), where('status', '==', 'published'), limit(40))),
        getDocs(query(collection(db, 'categories'), limit(30))),
        getDocs(query(collection(db, 'likes'), limit(500))).catch(() => null),
        getDocs(
          query(collection(db, 'comments'), where('status', '==', 'visible'), limit(500))
        ).catch(() => null),
        getDoc(doc(db, 'siteSettings', 'book')).catch(() => null),
      ]);

    const likeCounts: Record<string, number> = {};
    if (likesSnap) {
      likesSnap.docs.forEach((d) => {
        const pid = String(d.data().poemId ?? '');
        if (pid) likeCounts[pid] = (likeCounts[pid] ?? 0) + 1;
      });
    }

    const commentCounts: Record<string, number> = {};
    if (commentsSnap) {
      commentsSnap.docs.forEach((d) => {
        const pid = String(d.data().poemId ?? '');
        if (pid) commentCounts[pid] = (commentCounts[pid] ?? 0) + 1;
      });
    }

    let bookSettings: BookSettings | null = null;
    if (settingsSnap && settingsSnap.exists()) {
      const sd = settingsSnap.data();
      bookSettings = {
        authorName: String(sd.authorName ?? ''),
        authorSubtitle: String(sd.authorSubtitle ?? ''),
        authorImage: sd.authorImage ? String(sd.authorImage) : undefined,
        aboutHeading: String(sd.aboutHeading ?? 'About the Author'),
        aboutBio: String(sd.aboutBio ?? ''),
        bookBrief: String(sd.bookBrief ?? ''),
        linkedinUrl: String(sd.linkedinUrl ?? ''),
        updatedAt: timestampToIso(sd.updatedAt),
      };
    }

    return {
      poems: poemsSnap.docs.map((d) => mapPoem(d.id, d.data())),
      authors: authorsSnap.docs.map((d) => mapAuthor(d.id, d.data())),
      collections: colsSnap.docs.map((d) => mapCollection(d.id, d.data())),
      categories: catsSnap.docs.map((d) => {
        const data = d.data();
        return {
          categoryId: String(data.categoryId ?? d.id),
          name: String(data.name ?? ''),
          slug: String(data.slug ?? d.id),
          description: String(data.description ?? ''),
          image: data.image ? String(data.image) : undefined,
          isDemo: false,
        };
      }),
      likeCounts,
      commentCounts,
      bookSettings,
    };
  } catch (error) {
    console.warn('Public library fetch note:', error);
    return {
      poems: [],
      authors: [],
      collections: [],
      categories: [],
      likeCounts: {},
      commentCounts: {},
      bookSettings: null,
    };
  }
}

export async function saveBookSettingsInDb(settings: BookSettings): Promise<BookSettings> {
  const cleanAboutBio = truncateString(settings.aboutBio, 3000);
  const cleanBookBrief = truncateString(settings.bookBrief, 800);
  if (cleanAboutBio.length < 10) {
    throw new Error('About Me biography must be at least 10 characters long.');
  }
  if (cleanBookBrief.length < 5) {
    throw new Error('Footer Book Note must be at least 5 characters long.');
  }
  const rawAuthorImage = (settings.authorImage || '').trim();
  const safeAuthorImage = isSafeAuthorImageUrl(rawAuthorImage) ? rawAuthorImage : '';
  const payload = {
    authorName: truncateString(settings.authorName, 120) || 'Vivek Sinha',
    authorSubtitle: truncateString(settings.authorSubtitle, 200),
    ...(safeAuthorImage ? { authorImage: safeAuthorImage } : {}),
    aboutHeading: truncateString(settings.aboutHeading, 120) || 'About the Author',
    aboutBio: cleanAboutBio,
    bookBrief: cleanBookBrief,
    linkedinUrl: truncateString(settings.linkedinUrl, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'siteSettings', 'book'), payload);
    return {
      ...payload,
      authorImage: safeAuthorImage || undefined,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteSettings/book');
  }
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  profileImage?: string;
}): Promise<UserProfile> {
  const userRef = doc(db, 'users', params.uid);
  try {
    const existing = await getDoc(userRef);
    if (existing.exists()) {
      const data = existing.data();
      return {
        uid: params.uid,
        email: String(data.email ?? params.email),
        displayName: String(data.displayName ?? params.displayName),
        username: String(data.username ?? sanitizeUsername(params.displayName)),
        profileImage: data.profileImage ? String(data.profileImage) : params.profileImage,
        bio: data.bio ? String(data.bio) : '',
        favoriteGenres: Array.isArray(data.favoriteGenres) ? data.favoriteGenres.map(String) : [],
        isPublic: Boolean(data.isPublic ?? true),
        role: (data.role as UserProfile['role']) ?? 'reader',
        accountStatus: (data.accountStatus as UserProfile['accountStatus']) ?? 'active',
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    }

    const username = sanitizeUsername(params.displayName || params.email.split('@')[0] || 'reader');
    const payload = {
      uid: params.uid,
      email: truncateString(params.email, 254),
      displayName: truncateString(params.displayName || 'Poetry Reader', 100),
      username,
      profileImage: truncateString(params.profileImage || '', 1000),
      bio: '',
      favoriteGenres: ['Love', 'Hope'],
      isPublic: true,
      role: 'reader' as const,
      accountStatus: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function updateReaderProfile(
  uid: string,
  updates: {
    displayName: string;
    username: string;
    bio: string;
    profileImage: string;
    favoriteGenres: string[];
    isPublic: boolean;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: truncateString(updates.displayName, 100),
      username: sanitizeUsername(updates.username),
      bio: truncateString(updates.bio, 500),
      profileImage: truncateString(updates.profileImage, 1000),
      favoriteGenres: updates.favoriteGenres.slice(0, 12),
      isPublic: Boolean(updates.isPublic),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchUserActivity(
  uid: string,
  includeAuthorStudio = false
): Promise<{
  bookmarks: string[];
  likes: string[];
  follows: string[];
  history: ReadingHistoryItem[];
  notifications: AppNotification[];
  authorProfile: AuthorProfile | null;
  authorPoems: Poem[];
  authorCollections: PoetryCollection[];
}> {
  try {
    const [bSnap, lSnap, fSnap, hSnap, nSnap, aSnap, myPoemsSnap, myColsSnap] = await Promise.all([
      getDocs(query(collection(db, 'bookmarks'), where('readerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'likes'), where('readerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'follows'), where('readerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'readingHistory'), where('readerId', '==', uid), limit(60))),
      getDocs(query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(40))),
      getDoc(doc(db, 'authorProfiles', uid)).catch(() => null),
      includeAuthorStudio
        ? getDocs(query(collection(db, 'poems'), where('authorId', '==', uid), limit(100))).catch(() => null)
        : Promise.resolve(null),
      includeAuthorStudio
        ? getDocs(query(collection(db, 'collections'), where('authorId', '==', uid), limit(40))).catch(() => null)
        : Promise.resolve(null),
    ]);

    const history = hSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          historyId: d.id,
          readerId: String(data.readerId ?? uid),
          poemId: String(data.poemId ?? ''),
          lastReadAt: timestampToIso(data.lastReadAt),
        };
      })
      .sort((a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? ''));

    const notifications = nSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          notificationId: d.id,
          recipientId: String(data.recipientId ?? uid),
          type: (data.type as AppNotification['type']) ?? 'new_poem',
          message: String(data.message ?? ''),
          relatedId: data.relatedId ? String(data.relatedId) : undefined,
          isRead: Boolean(data.isRead ?? false),
          createdAt: timestampToIso(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

    return {
      bookmarks: bSnap.docs.map((d) => String(d.data().poemId)),
      likes: lSnap.docs.map((d) => String(d.data().poemId)),
      follows: fSnap.docs.map((d) => String(d.data().authorId)),
      history,
      notifications,
      authorProfile: aSnap && aSnap.exists() ? mapAuthor(aSnap.id, aSnap.data()) : null,
      authorPoems: myPoemsSnap ? myPoemsSnap.docs.map((d) => mapPoem(d.id, d.data())) : [],
      authorCollections: myColsSnap ? myColsSnap.docs.map((d) => mapCollection(d.id, d.data())) : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `userActivity/${uid}`);
  }
}

export async function toggleBookmarkInDb(params: {
  readerId: string;
  poem: Poem;
  currentlyBookmarked: boolean;
}): Promise<void> {
  const bookmarkId = `${params.readerId}_${params.poem.poemId}`;
  if (!ID_PATTERN.test(bookmarkId)) throw new Error('Invalid bookmark identifier.');
  const batch = writeBatch(db);
  const bookmarkRef = doc(db, 'bookmarks', bookmarkId);

  try {
    if (params.currentlyBookmarked) {
      batch.delete(bookmarkRef);
      if (!params.poem.isDemo) {
        batch.update(doc(db, 'poems', params.poem.poemId), {
          bookmarkCount: increment(-1),
        });
      }
    } else {
      batch.set(bookmarkRef, {
        bookmarkId,
        readerId: params.readerId,
        poemId: params.poem.poemId,
        createdAt: serverTimestamp(),
      });
      if (!params.poem.isDemo) {
        batch.update(doc(db, 'poems', params.poem.poemId), {
          bookmarkCount: increment(1),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookmarks/${bookmarkId}`);
  }
}

export async function toggleLikeInDb(params: {
  readerId: string;
  readerName: string;
  poem: Poem;
  currentlyLiked: boolean;
}): Promise<void> {
  const likeId = `${params.readerId}_${params.poem.poemId}`;
  if (!ID_PATTERN.test(likeId)) throw new Error('Invalid like identifier.');
  const batch = writeBatch(db);
  const likeRef = doc(db, 'likes', likeId);

  try {
    if (params.currentlyLiked) {
      batch.delete(likeRef);
      if (!params.poem.isDemo) {
        batch.update(doc(db, 'poems', params.poem.poemId), {
          likeCount: increment(-1),
        });
      }
    } else {
      batch.set(likeRef, {
        likeId,
        readerId: params.readerId,
        poemId: params.poem.poemId,
        createdAt: serverTimestamp(),
      });
      if (!params.poem.isDemo) {
        batch.update(doc(db, 'poems', params.poem.poemId), {
          likeCount: increment(1),
        });
        if (params.poem.authorId && params.poem.authorId !== params.readerId) {
          const notifId = `like_${likeId}`;
          batch.set(doc(db, 'notifications', notifId), {
            notificationId: notifId,
            recipientId: params.poem.authorId,
            type: 'like',
            message: `${truncateString(params.readerName, 80)} appreciated your poem "${truncateString(params.poem.title, 80)}".`,
            relatedId: params.poem.poemId,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        }
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `likes/${likeId}`);
  }
}

export async function toggleFollowInDb(params: {
  readerId: string;
  readerName: string;
  author: AuthorProfile;
  currentlyFollowed: boolean;
}): Promise<void> {
  const followId = `${params.readerId}_${params.author.uid}`;
  if (!ID_PATTERN.test(followId)) throw new Error('Invalid follow identifier.');
  const batch = writeBatch(db);
  const followRef = doc(db, 'follows', followId);

  try {
    if (params.currentlyFollowed) {
      batch.delete(followRef);
      if (!params.author.isDemo) {
        batch.update(doc(db, 'authorProfiles', params.author.uid), {
          followerCount: increment(-1),
        });
      }
    } else {
      batch.set(followRef, {
        followId,
        readerId: params.readerId,
        authorId: params.author.uid,
        createdAt: serverTimestamp(),
      });
      if (!params.author.isDemo) {
        batch.update(doc(db, 'authorProfiles', params.author.uid), {
          followerCount: increment(1),
        });
        if (params.author.uid !== params.readerId) {
          const notifId = `follow_${followId}`;
          batch.set(doc(db, 'notifications', notifId), {
            notificationId: notifId,
            recipientId: params.author.uid,
            type: 'new_follower',
            message: `${truncateString(params.readerName, 80)} began following your poetry.`,
            relatedId: params.readerId,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        }
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `follows/${followId}`);
  }
}

export async function recordReadingHistoryInDb(readerId: string, poem: Poem): Promise<void> {
  const historyId = `${readerId}_${poem.poemId}`;
  if (!ID_PATTERN.test(historyId)) return;
  try {
    await setDoc(doc(db, 'readingHistory', historyId), {
      historyId,
      readerId,
      poemId: poem.poemId,
      lastReadAt: serverTimestamp(),
    });
    if (!poem.isDemo) {
      await updateDoc(doc(db, 'poems', poem.poemId), {
        viewCount: increment(1),
      });
    }
  } catch {
    // Non-blocking history recording
  }
}

export async function incrementShareCountInDb(poem: Poem): Promise<void> {
  if (poem.isDemo) return;
  try {
    await updateDoc(doc(db, 'poems', poem.poemId), {
      shareCount: increment(1),
    });
  } catch {
    // Silent metric failure for public shares
  }
}

export async function fetchCommentsForPoem(poemId: string): Promise<PoemComment[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'comments'),
        where('poemId', '==', poemId),
        where('status', '==', 'visible'),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          commentId: d.id,
          poemId: String(data.poemId ?? poemId),
          readerId: String(data.readerId ?? ''),
          readerName: String(data.readerName ?? 'Reader'),
          content: String(data.content ?? ''),
          status: (data.status as PoemComment['status']) ?? 'visible',
          createdAt: timestampToIso(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  } catch {
    return [];
  }
}

export async function addCommentInDb(params: {
  poem: Poem;
  readerId: string;
  readerName: string;
  content: string;
}): Promise<PoemComment> {
  const commentId = `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const cleaned = truncateString(params.content, 1000);
  if (!cleaned) throw new Error('Comment cannot be empty.');

  try {
    await setDoc(doc(db, 'comments', commentId), {
      commentId,
      poemId: params.poem.poemId,
      readerId: params.readerId,
      readerName: truncateString(params.readerName, 100),
      content: cleaned,
      status: 'visible',
      createdAt: serverTimestamp(),
    });
    if (!params.poem.isDemo && params.poem.authorId !== params.readerId) {
      const notifId = `cmt_notif_${commentId}`;
      await setDoc(doc(db, 'notifications', notifId), {
        notificationId: notifId,
        recipientId: params.poem.authorId,
        type: 'comment',
        message: `${truncateString(params.readerName, 80)} commented on "${truncateString(params.poem.title, 80)}".`,
        relatedId: params.poem.poemId,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    return {
      commentId,
      poemId: params.poem.poemId,
      readerId: params.readerId,
      readerName: params.readerName,
      content: cleaned,
      status: 'visible',
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `comments/${commentId}`);
  }
}

export async function submitAuthorApplicationInDb(params: {
  uid: string;
  fullNamePrivate: string;
  emailPrivate: string;
  penName: string;
  username: string;
  profileImage: string;
  biography: string;
  country: string;
  language: string;
  genres: string[];
  instagram?: string;
  twitter?: string;
  website?: string;
  agreedToPolicies: boolean;
}): Promise<AuthorProfile> {
  if (!params.agreedToPolicies) {
    throw new Error('You must agree to the publishing and copyright policies.');
  }
  const cleanUsername = sanitizeUsername(params.username);
  const batch = writeBatch(db);

  const publicProfile = {
    uid: params.uid,
    penName: truncateString(params.penName, 100),
    username: cleanUsername,
    profileImage: truncateString(params.profileImage, 1000),
    biography: truncateString(params.biography, 1200),
    country: truncateString(params.country, 80),
    language: truncateString(params.language || 'English', 40),
    genres: params.genres.slice(0, 8),
    socialLinks: {
      instagram: truncateString(params.instagram || '', 120),
      twitter: truncateString(params.twitter || '', 120),
    },
    website: truncateString(params.website || '', 300),
    approvalStatus: 'pending' as const,
    isFeatured: false,
    followerCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const privateApplication = {
    uid: params.uid,
    fullNamePrivate: truncateString(params.fullNamePrivate, 120),
    emailPrivate: truncateString(params.emailPrivate, 254),
    penName: truncateString(params.penName, 100),
    agreedToPolicies: true,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(doc(db, 'authorProfiles', params.uid), publicProfile);
  batch.set(doc(db, 'authorApplications', params.uid), privateApplication);

  try {
    await batch.commit();
    return {
      ...publicProfile,
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `authorProfiles/${params.uid}`);
  }
}

export async function updateAuthorProfileInDb(
  uid: string,
  updates: {
    penName: string;
    biography: string;
    country: string;
    language: string;
    genres: string[];
    profileImage: string;
    website: string;
    instagram: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'authorProfiles', uid), {
      penName: truncateString(updates.penName, 100),
      biography: truncateString(updates.biography, 1200),
      country: truncateString(updates.country, 80),
      language: truncateString(updates.language || 'English', 40),
      genres: updates.genres.slice(0, 8),
      profileImage: truncateString(updates.profileImage, 1000),
      website: truncateString(updates.website, 300),
      socialLinks: {
        instagram: truncateString(updates.instagram, 120),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `authorProfiles/${uid}`);
  }
}

export async function savePoemInDb(params: {
  existingPoemId?: string;
  author: AuthorProfile;
  title: string;
  subtitle: string;
  content: string;
  excerpt: string;
  intro: string;
  category: string;
  tags: string[];
  language: string;
  collectionId: string;
  collectionTitle: string;
  coverImage: string;
  slug: string;
  status: Poem['status'];
  commentsEnabled: boolean;
  copyrightDeclaration: boolean;
}): Promise<Poem> {
  const cleanTitle = truncateString(params.title, 160);
  if (!cleanTitle) {
    throw new Error('Please enter a poem title before saving.');
  }

  // Preserve exact line breaks and stanza spacing in content
  const preservedContent = params.content.slice(0, 25000);
  if (preservedContent.trim().length < 1) {
    throw new Error('Please write your poem content before saving.');
  }
  if (!params.copyrightDeclaration) {
    throw new Error('Please confirm the copyright declaration before saving.');
  }

  const poemId =
    params.existingPoemId ||
    `poem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const trimmedSlug = params.slug.trim().toLowerCase();
  const cleanSlug = SLUG_PATTERN.test(trimmedSlug) ? trimmedSlug : slugify(trimmedSlug || cleanTitle);
  const cleanCategory = truncateString(params.category, 60) || 'Love';
  const rawLang = truncateString(params.language, 40);
  const cleanLanguage = rawLang.length >= 2 ? rawLang : 'English';
  const cleanTags = params.tags
    .map((t) => truncateString(t, 40))
    .filter((t) => t.length > 0)
    .slice(0, 10);
  const finalTags = cleanTags.length > 0 ? cleanTags : [cleanCategory];

  const autoExcerpt =
    params.excerpt.trim() ||
    preservedContent
      .split('\n')
      .filter((l) => l.trim().length > 0)
      .slice(0, 4)
      .join('\n');

  try {
    if (params.existingPoemId) {
      const updatePayload = {
        title: cleanTitle,
        subtitle: truncateString(params.subtitle, 200),
        content: preservedContent,
        excerpt: autoExcerpt.slice(0, 500),
        intro: truncateString(params.intro, 800),
        category: cleanCategory,
        tags: finalTags,
        language: cleanLanguage,
        collectionId: truncateString(params.collectionId, 128),
        collectionTitle: truncateString(params.collectionTitle, 160),
        coverImage: truncateString(params.coverImage, 1000),
        slug: cleanSlug.slice(0, 160),
        status: params.status,
        commentsEnabled: Boolean(params.commentsEnabled),
        copyrightDeclaration: true,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'poems', poemId), updatePayload);
      const updatedSnap = await getDoc(doc(db, 'poems', poemId));
      return mapPoem(poemId, updatedSnap.data() ?? updatePayload);
    }

    const newPayload = {
      poemId,
      authorId: params.author.uid,
      authorPenName: truncateString(params.author.penName, 100) || 'Vivek Sinha',
      authorUsername: truncateString(params.author.username || 'author', 40),
      authorAvatar: truncateString(params.author.profileImage || '', 1000),
      title: cleanTitle,
      subtitle: truncateString(params.subtitle, 200),
      content: preservedContent,
      excerpt: autoExcerpt.slice(0, 500),
      intro: truncateString(params.intro, 800),
      category: cleanCategory,
      tags: finalTags,
      language: cleanLanguage,
      collectionId: truncateString(params.collectionId, 128),
      collectionTitle: truncateString(params.collectionTitle, 160),
      coverImage: truncateString(params.coverImage, 1000),
      slug: cleanSlug.slice(0, 160),
      status: params.status,
      commentsEnabled: Boolean(params.commentsEnabled),
      copyrightDeclaration: true,
      isFeatured: false,
      isDailyVerse: false,
      publishedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      viewCount: 0,
      likeCount: 0,
      bookmarkCount: 0,
      shareCount: 0,
    };

    await setDoc(doc(db, 'poems', poemId), newPayload);
    return {
      ...newPayload,
      isDemo: false,
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `poems/${poemId}`);
  }
}

export async function deletePoemInDb(poemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'poems', poemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `poems/${poemId}`);
  }
}

export async function saveCollectionInDb(params: {
  existingId?: string;
  author: AuthorProfile;
  title: string;
  subtitle: string;
  description: string;
  coverImage: string;
  genre: string;
  language: string;
  poemIds: string[];
  status: PoetryCollection['status'];
}): Promise<PoetryCollection> {
  const cleanTitle = truncateString(params.title, 160);
  const cleanDescription = truncateString(params.description, 1500);
  if (!cleanTitle) {
    throw new Error('Please enter a collection title.');
  }
  if (cleanDescription.length < 5) {
    throw new Error('Collection description must be at least 5 characters long.');
  }

  const rawLang = truncateString(params.language, 40);
  const cleanLanguage = rawLang.length >= 2 ? rawLang : 'English';
  const cleanGenre = truncateString(params.genre, 60) || 'Love';

  const collectionId =
    params.existingId ||
    `col_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  try {
    if (params.existingId) {
      const updates = {
        title: cleanTitle,
        subtitle: truncateString(params.subtitle, 200),
        description: cleanDescription,
        coverImage: truncateString(params.coverImage, 1000),
        genre: cleanGenre,
        language: cleanLanguage,
        poemIds: params.poemIds.slice(0, 100),
        status: params.status,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'collections', collectionId), updates);
      const snap = await getDoc(doc(db, 'collections', collectionId));
      return mapCollection(collectionId, snap.data() ?? updates);
    }

    const payload = {
      collectionId,
      authorId: params.author.uid,
      authorPenName: truncateString(params.author.penName, 100) || 'Vivek Sinha',
      title: cleanTitle,
      subtitle: truncateString(params.subtitle, 200),
      description: cleanDescription,
      coverImage: truncateString(params.coverImage, 1000),
      genre: cleanGenre,
      language: cleanLanguage,
      poemIds: params.poemIds.slice(0, 100),
      publicationDate: new Date().toISOString().slice(0, 10),
      status: params.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'collections', collectionId), payload);
    return {
      ...payload,
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `collections/${collectionId}`);
  }
}

export async function submitReportInDb(params: {
  reporterId: string;
  contentType: ModerationReport['contentType'];
  contentId: string;
  reason: string;
}): Promise<void> {
  const reportId = `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reportId,
      reporterId: params.reporterId,
      contentType: params.contentType,
      contentId: truncateString(params.contentId, 128),
      reason: truncateString(params.reason, 600),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function markNotificationReadInDb(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch {
    // Ignore non-critical read toggle
  }
}

export async function subscribeNewsletterInDb(email: string): Promise<void> {
  const clean = truncateString(email.toLowerCase(), 254);
  if (!EMAIL_PATTERN.test(clean)) throw new Error('Please enter a valid email address.');
  const subId = `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'newsletterSubscribers', subId), {
      email: clean,
      subscribedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletterSubscribers/${subId}`);
  }
}

export async function submitContactMessageInDb(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'contactMessages', msgId), {
      name: truncateString(params.name, 120),
      email: truncateString(params.email, 254),
      subject: truncateString(params.subject, 160),
      message: truncateString(params.message, 2500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contactMessages/${msgId}`);
  }
}

// --- ADMIN OPERATIONS ---

export async function fetchAdminDashboardData(): Promise<{
  users: UserProfile[];
  authors: AuthorProfile[];
  applications: AuthorApplicationPrivate[];
  poems: Poem[];
  collections: PoetryCollection[];
  reports: ModerationReport[];
  categories: PoetryCategory[];
}> {
  try {
    const [uSnap, aSnap, appSnap, pSnap, cSnap, rSnap, catSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'authorProfiles'), limit(100))),
      getDocs(query(collection(db, 'authorApplications'), limit(100))),
      getDocs(query(collection(db, 'poems'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'collections'), limit(100))),
      getDocs(query(collection(db, 'reports'), limit(100))),
      getDocs(query(collection(db, 'categories'), limit(50))),
    ]);

    return {
      users: uSnap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          email: String(data.email ?? ''),
          displayName: String(data.displayName ?? ''),
          username: String(data.username ?? ''),
          role: (data.role as UserProfile['role']) ?? 'reader',
          accountStatus: (data.accountStatus as UserProfile['accountStatus']) ?? 'active',
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      }),
      authors: aSnap.docs.map((d) => mapAuthor(d.id, d.data())),
      applications: appSnap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          fullNamePrivate: String(data.fullNamePrivate ?? ''),
          emailPrivate: String(data.emailPrivate ?? ''),
          penName: String(data.penName ?? ''),
          agreedToPolicies: Boolean(data.agreedToPolicies ?? false),
          status: (data.status as AuthorApplicationPrivate['status']) ?? 'pending',
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      }),
      poems: pSnap.docs.map((d) => mapPoem(d.id, d.data())),
      collections: cSnap.docs.map((d) => mapCollection(d.id, d.data())),
      reports: rSnap.docs.map((d) => {
        const data = d.data();
        return {
          reportId: d.id,
          reporterId: String(data.reporterId ?? ''),
          contentType: (data.contentType as ModerationReport['contentType']) ?? 'poem',
          contentId: String(data.contentId ?? ''),
          reason: String(data.reason ?? ''),
          status: (data.status as ModerationReport['status']) ?? 'open',
          createdAt: timestampToIso(data.createdAt),
        };
      }),
      categories: catSnap.docs.map((d) => {
        const data = d.data();
        return {
          categoryId: d.id,
          name: String(data.name ?? ''),
          slug: String(data.slug ?? d.id),
          description: String(data.description ?? ''),
          isDemo: false,
        };
      }),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminDashboard');
  }
}

export async function adminReviewAuthorApplication(
  authorUid: string,
  decision: 'approved' | 'rejected'
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'authorProfiles', authorUid), {
    approvalStatus: decision,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'authorApplications', authorUid), {
    status: decision,
    updatedAt: serverTimestamp(),
  });
  if (decision === 'approved') {
    batch.update(doc(db, 'users', authorUid), {
      role: 'author',
      updatedAt: serverTimestamp(),
    });
  }
  const notifId = `approval_${authorUid}_${Date.now().toString(36)}`;
  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    recipientId: authorUid,
    type: 'author_approval',
    message:
      decision === 'approved'
        ? 'Your author studio application has been approved. You may now publish poems and collections.'
        : 'Your author application was not approved at this time. Please review our publishing guidelines.',
    relatedId: authorUid,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `authorProfiles/${authorUid}`);
  }
}

export async function adminToggleUserSuspension(
  targetUid: string,
  nextStatus: 'active' | 'suspended'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      accountStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminUpdatePoemFlags(
  poemId: string,
  updates: Partial<{ isFeatured: boolean; isDailyVerse: boolean; status: Poem['status'] }>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'poems', poemId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `poems/${poemId}`);
  }
}

export async function adminToggleFeaturedAuthor(
  authorUid: string,
  isFeatured: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'authorProfiles', authorUid), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `authorProfiles/${authorUid}`);
  }
}

export async function adminResolveReport(
  reportId: string,
  status: ModerationReport['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminCreateCategory(params: {
  name: string;
  description: string;
}): Promise<PoetryCategory> {
  const slug = slugify(params.name);
  const categoryId = `cat_${slug}`;
  const payload = {
    categoryId,
    name: truncateString(params.name, 60),
    slug: slug.slice(0, 60),
    description: truncateString(params.description, 300),
    image: '',
  };
  try {
    await setDoc(doc(db, 'categories', categoryId), payload);
    return { ...payload, isDemo: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${categoryId}`);
  }
}

// --- PRIVACY-CONSCIOUS AUTHOR ANALYTICS (ADDITIVE, BACKWARD-COMPATIBLE) ---

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  if (code === 'not-found') return true;
  const msg = String((err as { message?: unknown }).message ?? '');
  return msg.toLowerCase().includes('no document to update') || msg.toLowerCase().includes('not-found');
}

export async function recordAnalyticsSiteVisit(params: {
  visitorId: string;
  dayKey: string;
  isNewSession: boolean;
  isReturningVisitor: boolean;
  isAuthenticatedReader: boolean;
}): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(params.visitorId)) return;
  if (!/^20\d{2}-[0-1]\d-[0-3]\d$/.test(params.dayKey)) return;

  const visitorRef = doc(db, 'analyticsVisitors', params.visitorId);
  try {
    await updateDoc(visitorRef, {
      visitCount: increment(params.isNewSession ? 1 : 0),
      isAuthenticatedReader: Boolean(params.isAuthenticatedReader),
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(visitorRef, {
          visitorId: params.visitorId,
          visitCount: 1,
          totalReadSeconds: 0,
          isAuthenticatedReader: Boolean(params.isAuthenticatedReader),
          firstSeenAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }
  }

  const dailyRef = doc(db, 'analyticsDaily', params.dayKey);
  try {
    await updateDoc(dailyRef, {
      siteVisits: increment(1),
      uniqueSessions: increment(params.isNewSession ? 1 : 0),
      returningVisits: increment(params.isNewSession && params.isReturningVisitor ? 1 : 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(dailyRef, {
          dayKey: params.dayKey,
          siteVisits: 1,
          poemViews: 0,
          readSeconds: 0,
          shareCount: 0,
          uniqueSessions: params.isNewSession ? 1 : 0,
          returningVisits: params.isNewSession && params.isReturningVisitor ? 1 : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }
  }
}

export async function recordAnalyticsPoemView(params: {
  visitorId: string;
  poemId: string;
  dayKey: string;
  isNewPoemViewThisSession: boolean;
  isReturningVisitor: boolean;
  isSharedArrival: boolean;
  isAuthenticatedReader: boolean;
}): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(params.visitorId)) return;
  if (!ID_PATTERN.test(params.poemId)) return;
  if (!/^20\d{2}-[0-1]\d-[0-3]\d$/.test(params.dayKey)) return;

  const viewKey = `${params.visitorId}_${params.poemId}`;
  const viewRef = doc(db, 'analyticsPoemViews', viewKey);
  const incView = params.isNewPoemViewThisSession ? 1 : 0;
  const incReturn = params.isNewPoemViewThisSession && params.isReturningVisitor ? 1 : 0;

  try {
    await updateDoc(viewRef, {
      viewCount: increment(incView),
      isReturningVisitor: Boolean(params.isReturningVisitor),
      returnVisits: increment(incReturn),
      isSharedArrival: Boolean(params.isSharedArrival),
      lastViewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(viewRef, {
          viewKey,
          visitorId: params.visitorId,
          poemId: params.poemId,
          viewCount: 1,
          readSeconds: 0,
          isReturningVisitor: Boolean(params.isReturningVisitor),
          returnVisits: params.isReturningVisitor ? 1 : 0,
          isSharedArrival: Boolean(params.isSharedArrival),
          lastViewedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking (e.g. draft poem or race)
      }
    }
  }

  const visitorRef = doc(db, 'analyticsVisitors', params.visitorId);
  try {
    await updateDoc(visitorRef, {
      lastPoemId: truncateString(params.poemId, 128),
      isAuthenticatedReader: Boolean(params.isAuthenticatedReader),
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(visitorRef, {
          visitorId: params.visitorId,
          visitCount: 1,
          totalReadSeconds: 0,
          isAuthenticatedReader: Boolean(params.isAuthenticatedReader),
          lastPoemId: truncateString(params.poemId, 128),
          firstSeenAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }
  }

  if (params.isNewPoemViewThisSession) {
    const dailyRef = doc(db, 'analyticsDaily', params.dayKey);
    try {
      await updateDoc(dailyRef, {
        poemViews: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (isNotFoundError(err)) {
        try {
          await setDoc(dailyRef, {
            dayKey: params.dayKey,
            siteVisits: 0,
            poemViews: 1,
            readSeconds: 0,
            shareCount: 0,
            uniqueSessions: 0,
            returningVisits: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking
        }
      }
    }
  }
}

export async function flushAnalyticsReadTime(params: {
  visitorId: string;
  poemId: string;
  dayKey: string;
  deltaSeconds: number;
  isAuthenticatedReader: boolean;
}): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(params.visitorId)) return;
  if (!ID_PATTERN.test(params.poemId)) return;
  if (!/^20\d{2}-[0-1]\d-[0-3]\d$/.test(params.dayKey)) return;

  const delta = Math.max(1, Math.min(300, Math.floor(params.deltaSeconds)));
  const viewKey = `${params.visitorId}_${params.poemId}`;

  const viewRef = doc(db, 'analyticsPoemViews', viewKey);
  try {
    await updateDoc(viewRef, {
      readSeconds: increment(delta),
      lastViewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(viewRef, {
          viewKey,
          visitorId: params.visitorId,
          poemId: params.poemId,
          viewCount: 1,
          readSeconds: delta,
          isReturningVisitor: false,
          returnVisits: 0,
          isSharedArrival: false,
          lastViewedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }
  }

  const visitorRef = doc(db, 'analyticsVisitors', params.visitorId);
  try {
    await updateDoc(visitorRef, {
      totalReadSeconds: increment(delta),
      lastPoemId: truncateString(params.poemId, 128),
      isAuthenticatedReader: Boolean(params.isAuthenticatedReader),
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(visitorRef, {
          visitorId: params.visitorId,
          visitCount: 1,
          totalReadSeconds: delta,
          isAuthenticatedReader: Boolean(params.isAuthenticatedReader),
          lastPoemId: truncateString(params.poemId, 128),
          firstSeenAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }
  }

  const dailyRef = doc(db, 'analyticsDaily', params.dayKey);
  try {
    await updateDoc(dailyRef, {
      readSeconds: increment(delta),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(dailyRef, {
          dayKey: params.dayKey,
          siteVisits: 0,
          poemViews: 0,
          readSeconds: delta,
          shareCount: 0,
          uniqueSessions: 0,
          returningVisits: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }
  }
}

export async function recordAnalyticsShare(dayKey: string): Promise<void> {
  if (!/^20\d{2}-[0-1]\d-[0-3]\d$/.test(dayKey)) return;
  const dailyRef = doc(db, 'analyticsDaily', dayKey);
  try {
    await updateDoc(dailyRef, {
      shareCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(dailyRef, {
          dayKey,
          siteVisits: 0,
          poemViews: 0,
          readSeconds: 0,
          shareCount: 1,
          uniqueSessions: 0,
          returningVisits: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }
  }
}

export async function fetchAuthorAnalyticsData(): Promise<AuthorAnalyticsPayload> {
  try {
    const [visitorsSnap, viewsSnap, dailySnap, poemsSnap] = await Promise.all([
      getDocs(query(collection(db, 'analyticsVisitors'), limit(500))),
      getDocs(query(collection(db, 'analyticsPoemViews'), limit(1000))),
      getDocs(query(collection(db, 'analyticsDaily'), limit(90))),
      getDocs(query(collection(db, 'poems'), orderBy('createdAt', 'desc'), limit(100))),
    ]);

    const visitors: AnalyticsVisitorRecord[] = visitorsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          visitorId: String(data.visitorId ?? d.id),
          visitCount: Number(data.visitCount ?? 1),
          totalReadSeconds: Number(data.totalReadSeconds ?? 0),
          isAuthenticatedReader: Boolean(data.isAuthenticatedReader ?? false),
          lastPoemId: data.lastPoemId ? String(data.lastPoemId) : undefined,
          firstSeenAt: timestampToIso(data.firstSeenAt),
          lastSeenAt: timestampToIso(data.lastSeenAt),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      })
      .sort((a, b) => (b.lastSeenAt ?? '').localeCompare(a.lastSeenAt ?? ''));

    const poemViews: AnalyticsPoemViewRecord[] = viewsSnap.docs.map((d) => {
      const data = d.data();
      return {
        viewKey: String(data.viewKey ?? d.id),
        visitorId: String(data.visitorId ?? ''),
        poemId: String(data.poemId ?? ''),
        viewCount: Number(data.viewCount ?? 1),
        readSeconds: Number(data.readSeconds ?? 0),
        isReturningVisitor: Boolean(data.isReturningVisitor ?? false),
        returnVisits: Number(data.returnVisits ?? 0),
        isSharedArrival: Boolean(data.isSharedArrival ?? false),
        lastViewedAt: timestampToIso(data.lastViewedAt),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });

    const daily: AnalyticsDailyRecord[] = dailySnap.docs
      .map((d) => {
        const data = d.data();
        return {
          dayKey: String(data.dayKey ?? d.id),
          siteVisits: Number(data.siteVisits ?? 0),
          poemViews: Number(data.poemViews ?? 0),
          readSeconds: Number(data.readSeconds ?? 0),
          shareCount: Number(data.shareCount ?? 0),
          uniqueSessions: Number(data.uniqueSessions ?? 0),
          returningVisits: Number(data.returningVisits ?? 0),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      })
      .sort((a, b) => a.dayKey.localeCompare(b.dayKey));

    const poems: Poem[] = poemsSnap.docs.map((d) => mapPoem(d.id, d.data()));

    return { visitors, poemViews, daily, poems };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'authorAnalytics');
  }
}

