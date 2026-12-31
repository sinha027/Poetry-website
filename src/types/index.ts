export type UserRole = 'reader' | 'author' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type PoemStatus = 'draft' | 'published' | 'unpublished';
export type CollectionStatus = 'draft' | 'published';

export interface ReadingPreferences {
  theme: 'light' | 'dark';
  fontSize: 'sm' | 'md' | 'lg' | 'xl';
  fontFamily: 'poetry' | 'editorial' | 'ui';
  lineSpacing: 'normal' | 'relaxed' | 'loose';
  emailNotifications: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  profileImage?: string;
  bio?: string;
  favoriteGenres?: string[];
  isPublic?: boolean;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorSocialLinks {
  instagram?: string;
  twitter?: string;
  goodreads?: string;
}

export interface AuthorProfile {
  uid: string;
  penName: string;
  username: string;
  profileImage?: string;
  biography: string;
  country?: string;
  language: string;
  genres: string[];
  socialLinks?: AuthorSocialLinks;
  website?: string;
  approvalStatus: ApprovalStatus;
  isFeatured?: boolean;
  followerCount: number;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorApplicationPrivate {
  uid: string;
  fullNamePrivate: string;
  emailPrivate: string;
  penName: string;
  agreedToPolicies: boolean;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: string;
  updatedAt?: string;
}

export interface Poem {
  poemId: string;
  authorId: string;
  authorPenName: string;
  authorUsername: string;
  authorAvatar?: string;
  title: string;
  subtitle?: string;
  content: string;
  excerpt: string;
  intro?: string;
  category: string;
  tags: string[];
  language: string;
  collectionId?: string;
  collectionTitle?: string;
  coverImage?: string;
  slug: string;
  status: PoemStatus;
  commentsEnabled: boolean;
  copyrightDeclaration: boolean;
  isFeatured?: boolean;
  isDailyVerse?: boolean;
  isDemo?: boolean;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  viewCount: number;
  likeCount: number;
  bookmarkCount: number;
  shareCount: number;
  commentCount?: number;
}

export interface BookSettings {
  authorName: string;
  authorSubtitle: string;
  authorImage?: string;
  aboutHeading: string;
  aboutBio: string;
  bookBrief: string;
  linkedinUrl: string;
  updatedAt?: string;
}

export interface PoetryCollection {
  collectionId: string;
  authorId: string;
  authorPenName: string;
  title: string;
  subtitle?: string;
  description: string;
  coverImage?: string;
  genre: string;
  language: string;
  poemIds: string[];
  publicationDate?: string;
  status: CollectionStatus;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PoetryCategory {
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  image?: string;
  isDemo?: boolean;
}

export interface PoemComment {
  commentId: string;
  poemId: string;
  readerId: string;
  readerName: string;
  content: string;
  status: 'visible' | 'hidden';
  createdAt?: string;
}

export interface AppNotification {
  notificationId: string;
  recipientId: string;
  type: 'new_poem' | 'new_follower' | 'like' | 'comment' | 'author_approval' | 'moderation';
  message: string;
  relatedId?: string;
  isRead: boolean;
  createdAt?: string;
}

export interface ModerationReport {
  reportId: string;
  reporterId: string;
  contentType: 'poem' | 'comment' | 'author';
  contentId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'actioned';
  createdAt?: string;
}

export interface ReadingHistoryItem {
  historyId: string;
  readerId: string;
  poemId: string;
  lastReadAt?: string;
}

export interface AnalyticsVisitorRecord {
  visitorId: string;
  visitCount: number;
  totalReadSeconds: number;
  isAuthenticatedReader: boolean;
  lastPoemId?: string;
  firstSeenAt?: string;
  lastSeenAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AnalyticsPoemViewRecord {
  viewKey: string;
  visitorId: string;
  poemId: string;
  viewCount: number;
  readSeconds: number;
  isReturningVisitor: boolean;
  returnVisits: number;
  isSharedArrival: boolean;
  lastViewedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AnalyticsDailyRecord {
  dayKey: string;
  siteVisits: number;
  poemViews: number;
  readSeconds: number;
  shareCount: number;
  uniqueSessions: number;
  returningVisits: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorAnalyticsPayload {
  visitors: AnalyticsVisitorRecord[];
  poemViews: AnalyticsPoemViewRecord[];
  daily: AnalyticsDailyRecord[];
  poems: Poem[];
}

export type RouteView =
  | { name: 'home' }
  | { name: 'explore'; category?: string; query?: string }
  | { name: 'read'; slug?: string; collectionId?: string }
  | { name: 'poem'; slug: string }
  | { name: 'collections' }
  | { name: 'collection'; collectionId: string }
  | { name: 'authors' }
  | { name: 'author'; username: string }
  | { name: 'categories' }
  | { name: 'daily' }
  | { name: 'about' }
  | { name: 'contact' }
  | { name: 'legal'; doc: 'privacy' | 'terms' | 'copyright' | 'guidelines' }
  | { name: 'auth'; mode?: 'login' | 'register' | 'author-apply' }
  | { name: 'reader'; tab?: string }
  | { name: 'studio'; tab?: string }
  | { name: 'admin'; tab?: string };
