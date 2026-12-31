import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Edit3,
  Eye,
  Feather,
  FileText,
  Linkedin,
  Plus,
  Shield,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatUserFirestoreError } from '../lib/firebase';
import {
  AUTHOR_IMAGE_URL_MAX_LENGTH,
  compressPortraitImage,
  isDataImageUrl,
  slugify,
} from '../lib/utils';
import {
  deletePoemInDb,
  saveCollectionInDb,
  savePoemInDb,
  updateAuthorProfileInDb,
} from '../services/firestoreService';
import { DEFAULT_AUTHOR_IMAGE } from '../data/demoCatalog';
import type { Poem, PoetryCollection } from '../types';
import { AuthorAnalyticsDashboard } from '../components/AuthorAnalyticsDashboard';
import { AdminDashboardPage } from './AdminDashboardPage';

type StudioTab = 'overview' | 'compose' | 'poems' | 'collections' | 'book' | 'admin' | 'profile';

const VALID_STUDIO_TABS: StudioTab[] = [
  'overview',
  'compose',
  'poems',
  'collections',
  'book',
  'admin',
  'profile',
];

export function AuthorStudioPage({ initialTab = 'overview' }: { initialTab?: string }) {
  const {
    firebaseUser,
    userProfile,
    authorProfile,
    setAuthorProfile,
    isAdmin,
    authorMode,
    setAuthorMode,
    myAuthorPoems,
    myAuthorCollections,
    categories,
    notifications,
    bookSettings,
    updateBookSettings,
    refreshLibrary,
    refreshUserActivity,
    navigate,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<StudioTab>(
    (VALID_STUDIO_TABS.includes(initialTab as StudioTab) ? initialTab : 'overview') as StudioTab
  );

  useEffect(() => {
    if (VALID_STUDIO_TABS.includes(initialTab as StudioTab)) {
      setTab(initialTab as StudioTab);
    }
  }, [initialTab]);

  // Poem composer state
  const [editingPoemId, setEditingPoemId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [content, setContent] = useState('');
  const [intro, setIntro] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [category, setCategory] = useState('Love');
  const [tagsText, setTagsText] = useState('');
  const [language, setLanguage] = useState('English');
  const [collectionId, setCollectionId] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState<Poem['status']>('published');
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [copyrightDeclaration, setCopyrightDeclaration] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);
  const [savingPoem, setSavingPoem] = useState(false);
  const [deletingPoemId, setDeletingPoemId] = useState<string | null>(null);

  // Collection form state
  const [editingColId, setEditingColId] = useState<string | undefined>(undefined);
  const [colTitle, setColTitle] = useState('');
  const [colSubtitle, setColSubtitle] = useState('');
  const [colDescription, setColDescription] = useState('');
  const [colCover, setColCover] = useState('');
  const [colGenre, setColGenre] = useState('Love');
  const [colLanguage, setColLanguage] = useState('English');
  const [colStatus, setColStatus] = useState<PoetryCollection['status']>('published');
  const [colPoemIds, setColPoemIds] = useState<string[]>([]);
  const [savingCol, setSavingCol] = useState(false);

  // Author profile edit state
  const [penName, setPenName] = useState(authorProfile?.penName || userProfile?.displayName || '');
  const [bio, setBio] = useState(authorProfile?.biography || '');
  const [country, setCountry] = useState(authorProfile?.country || '');
  const [authorLang, setAuthorLang] = useState(authorProfile?.language || 'English');
  const [authorImg, setAuthorImg] = useState(authorProfile?.profileImage || '');
  const [authorWebsite, setAuthorWebsite] = useState(authorProfile?.website || '');
  const [authorInsta, setAuthorInsta] = useState(authorProfile?.socialLinks?.instagram || '');
  const [savingAuthorProfile, setSavingAuthorProfile] = useState(false);

  // Editable Book & About Me state (persisted to Firestore siteSettings/book)
  const [bookAuthorName, setBookAuthorName] = useState(bookSettings.authorName);
  const [bookAuthorSubtitle, setBookAuthorSubtitle] = useState(bookSettings.authorSubtitle);
  const [bookAuthorImage, setBookAuthorImage] = useState(bookSettings.authorImage || DEFAULT_AUTHOR_IMAGE);
  const [bookAboutHeading, setBookAboutHeading] = useState(bookSettings.aboutHeading);
  const [bookAboutBio, setBookAboutBio] = useState(bookSettings.aboutBio);
  const [bookBrief, setBookBrief] = useState(bookSettings.bookBrief);
  const [bookLinkedinUrl, setBookLinkedinUrl] = useState(bookSettings.linkedinUrl);
  const [savingBookSettings, setSavingBookSettings] = useState(false);
  const [processingPortrait, setProcessingPortrait] = useState(false);
  const [portraitUploadNote, setPortraitUploadNote] = useState<string | null>(null);
  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const portraitFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBookAuthorName(bookSettings.authorName);
    setBookAuthorSubtitle(bookSettings.authorSubtitle);
    setBookAuthorImage(bookSettings.authorImage || DEFAULT_AUTHOR_IMAGE);
    setBookAboutHeading(bookSettings.aboutHeading);
    setBookAboutBio(bookSettings.aboutBio);
    setBookBrief(bookSettings.bookBrief);
    setBookLinkedinUrl(bookSettings.linkedinUrl);
    setPreviewImgFailed(false);
  }, [bookSettings]);

  const isUploadedPortrait = isDataImageUrl(bookAuthorImage);

  const handlePortraitFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessingPortrait(true);
    setPortraitUploadNote(null);
    try {
      const { dataUrl, approxKb } = await compressPortraitImage(file);
      setBookAuthorImage(dataUrl);
      setPreviewImgFailed(false);
      setPortraitUploadNote(`Photo ready (${approxKb} KB). Click "Save Book & About Settings" below to publish it.`);
      showToast(`Photo ready (${approxKb} KB). Click Save to apply.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to process that image file.';
      showToast(message, 'error');
    } finally {
      setProcessingPortrait(false);
    }
  };

  const effectiveAuthor = useMemo(() => {
    if (authorProfile) return authorProfile;
    if (isAdmin && firebaseUser) {
      return {
        uid: firebaseUser.uid,
        penName:
          bookSettings.authorName ||
          userProfile?.displayName ||
          firebaseUser.displayName ||
          'Vivek Sinha',
        username: userProfile?.username || 'author',
        profileImage: userProfile?.profileImage || firebaseUser.photoURL || '',
        biography: bookSettings.aboutBio || 'Author of Magical Love.',
        language: 'English',
        genres: ['Love'],
        approvalStatus: 'approved' as const,
        followerCount: 0,
      };
    }
    return null;
  }, [authorProfile, bookSettings.aboutBio, bookSettings.authorName, firebaseUser, isAdmin, userProfile]);

  if (!firebaseUser || !isAdmin || !authorMode) {
    return null;
  }

  const resetPoemForm = () => {
    setEditingPoemId(undefined);
    setTitle('');
    setSubtitle('');
    setContent('');
    setIntro('');
    setExcerpt('');
    setCategory('Love');
    setTagsText('');
    setLanguage('English');
    setCollectionId('');
    setCoverImage('');
    setSlug('');
    setStatus('published');
    setCommentsEnabled(true);
    setCopyrightDeclaration(true);
    setPreviewMode(false);
  };

  const loadPoemForEdit = (p: Poem) => {
    setEditingPoemId(p.poemId);
    setTitle(p.title);
    setSubtitle(p.subtitle || '');
    setContent(p.content);
    setIntro(p.intro || '');
    setExcerpt(p.excerpt || '');
    setCategory(p.category);
    setTagsText(p.tags.join(', '));
    setLanguage(p.language);
    setCollectionId(p.collectionId || '');
    setCoverImage(p.coverImage || '');
    setSlug(p.slug);
    setStatus(p.status);
    setCommentsEnabled(p.commentsEnabled);
    setCopyrightDeclaration(p.copyrightDeclaration);
    setPreviewMode(false);
    setTab('compose');
  };

  const handleSavePoem = async (e: React.FormEvent, forcedStatus?: Poem['status']) => {
    e.preventDefault();
    if (!effectiveAuthor) return;
    if (!title.trim()) {
      showToast('Please enter a title for your poem.', 'error');
      return;
    }
    if (!content.trim()) {
      showToast('Please write your poem before saving.', 'error');
      return;
    }
    if (!copyrightDeclaration) {
      showToast('Please confirm the copyright declaration before saving.', 'error');
      return;
    }
    setSavingPoem(true);
    try {
      const targetStatus = forcedStatus || status;
      const colMatch = myAuthorCollections.find((c) => c.collectionId === collectionId);
      const parsedTags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);

      await savePoemInDb({
        existingPoemId: editingPoemId,
        author: effectiveAuthor,
        title,
        subtitle,
        content,
        excerpt,
        intro,
        category,
        tags: parsedTags.length > 0 ? parsedTags : [category],
        language,
        collectionId,
        collectionTitle: colMatch?.title || '',
        coverImage,
        slug: slug.trim() ? slugify(slug) : slugify(title),
        status: targetStatus,
        commentsEnabled,
        copyrightDeclaration,
      });

      await Promise.all([refreshUserActivity(), refreshLibrary()]);
      showToast(
        targetStatus === 'published'
          ? 'Poem published to Magical Love.'
          : 'Draft saved in your studio.'
      );
      resetPoemForm();
      setTab('poems');
    } catch (err) {
      showToast(formatUserFirestoreError(err, 'Unable to save poem.'), 'error');
    } finally {
      setSavingPoem(false);
    }
  };

  const handleDeletePoem = async (poemId: string) => {
    try {
      await deletePoemInDb(poemId);
      setDeletingPoemId(null);
      await Promise.all([refreshUserActivity(), refreshLibrary()]);
      showToast('Poem removed from your studio.');
    } catch {
      showToast('Unable to delete poem.', 'error');
    }
  };

  const handleSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAuthor) return;
    setSavingCol(true);
    try {
      await saveCollectionInDb({
        existingId: editingColId,
        author: effectiveAuthor,
        title: colTitle,
        subtitle: colSubtitle,
        description: colDescription,
        coverImage: colCover,
        genre: colGenre,
        language: colLanguage,
        poemIds: colPoemIds,
        status: colStatus,
      });
      await Promise.all([refreshUserActivity(), refreshLibrary()]);
      showToast('Poetry collection saved.');
      setEditingColId(undefined);
      setColTitle('');
      setColSubtitle('');
      setColDescription('');
      setColCover('');
      setColPoemIds([]);
    } catch (err) {
      showToast(formatUserFirestoreError(err, 'Unable to save collection.'), 'error');
    } finally {
      setSavingCol(false);
    }
  };

  const handleSaveAuthorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorProfile) return;
    setSavingAuthorProfile(true);
    try {
      await updateAuthorProfileInDb(authorProfile.uid, {
        penName,
        biography: bio,
        country,
        language: authorLang,
        genres: authorProfile.genres,
        profileImage: authorImg,
        website: authorWebsite,
        instagram: authorInsta,
      });
      setAuthorProfile((prev) =>
        prev
          ? {
              ...prev,
              penName,
              biography: bio,
              country,
              language: authorLang,
              profileImage: authorImg,
              website: authorWebsite,
              socialLinks: { ...prev.socialLinks, instagram: authorInsta },
            }
          : prev
      );
      await refreshLibrary();
      showToast('Author profile updated.');
    } catch {
      showToast('Unable to update author profile.', 'error');
    } finally {
      setSavingAuthorProfile(false);
    }
  };

  const handleSaveBookSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBookSettings(true);
    try {
      await updateBookSettings({
        authorName: bookAuthorName.trim() || bookSettings.authorName,
        authorSubtitle: bookAuthorSubtitle.trim(),
        authorImage: bookAuthorImage.trim() || DEFAULT_AUTHOR_IMAGE,
        aboutHeading: bookAboutHeading.trim() || 'About the Author',
        aboutBio: bookAboutBio.trim(),
        bookBrief: bookBrief.trim(),
        linkedinUrl: bookLinkedinUrl.trim() || 'https://www.linkedin.com',
      });
      setPortraitUploadNote(null);
      showToast('Book settings, About Me, and LinkedIn updated.');
    } catch (err) {
      showToast(formatUserFirestoreError(err, 'Unable to save book settings.'), 'error');
    } finally {
      setSavingBookSettings(false);
    }
  };

  return (
    <main className="max-w-[1240px] mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E5DDD0] dark:border-[#2B2622] mb-10">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Independent Publishing Studio
          </p>
          <h1 className="font-editorial text-4xl text-[#1F1B18] dark:text-[#EFEAE2]">
            {effectiveAuthor?.penName}’s Desk
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setAuthorMode(false)}
            className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 text-sm rounded-full border border-[#DFD6C7] dark:border-[#2E2924] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#B49A68] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] transition-colors cursor-pointer"
          >
            Exit Author Mode
          </button>
          <button
            type="button"
            onClick={() => {
              resetPoemForm();
              setTab('compose');
            }}
            className="btn-luxury inline-flex items-center gap-2 px-6 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Write New Poem
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <aside className="lg:col-span-3">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
            {(
              [
                { id: 'overview' as const, label: 'Studio Analytics', icon: <BarChart3 className="w-4 h-4" /> },
                { id: 'compose' as const, label: editingPoemId ? 'Edit Poem' : 'Compose Poem', icon: <Edit3 className="w-4 h-4" /> },
                { id: 'poems' as const, label: `My Poems (${myAuthorPoems.length})`, icon: <FileText className="w-4 h-4" /> },
                { id: 'collections' as const, label: `Collections (${myAuthorCollections.length})`, icon: <BookMarked className="w-4 h-4" /> },
                { id: 'book' as const, label: 'Book, About & LinkedIn', icon: <BookOpen className="w-4 h-4" /> },
                ...(isAdmin
                  ? [{ id: 'admin' as const, label: 'Admin Controls', icon: <Shield className="w-4 h-4" /> }]
                  : []),
                { id: 'profile' as const, label: 'Author Profile', icon: <User className="w-4 h-4" /> },
              ]
            ).map((item) => (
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

        <section className="lg:col-span-9 min-w-0">
          {tab === 'overview' && (
            <AuthorAnalyticsDashboard
              poems={myAuthorPoems}
              notifications={notifications}
              followers={effectiveAuthor?.followerCount || 0}
              onEditPoem={(p) => loadPoemForEdit(p)}
              onViewPoem={(poemSlug) => navigate({ name: 'poem', slug: poemSlug })}
              onComposePoem={() => {
                resetPoemForm();
                setTab('compose');
              }}
            />
          )}

          {tab === 'compose' && (
            <div>
              <div className="flex items-center justify-between gap-4 mb-6">
                <h2 className="font-editorial text-2xl">
                  {editingPoemId ? 'Edit Manuscript' : 'Compose New Poem'}
                </h2>
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="btn-luxury inline-flex items-center gap-2 px-5 py-2 text-xs rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {previewMode ? 'Back to Editor' : 'Preview Poem'}
                </button>
              </div>

              {previewMode ? (
                <div className="py-10 border-t border-b border-[#E5DDD0] dark:border-[#2B2622]">
                  <p className="text-xs text-[#8C3B2B] dark:text-[#C9735B] mb-2">
                    {category} · {language}
                  </p>
                  <h3 className="font-editorial text-4xl mb-2">{title || 'Untitled Poem'}</h3>
                  {subtitle && (
                    <p className="font-poetry italic text-xl text-[#7A6F64] mb-6">{subtitle}</p>
                  )}
                  <pre className="font-poetry text-2xl leading-[1.9] whitespace-pre-wrap my-8">
                    {content || 'Your stanza formatting and exact line breaks will appear here...'}
                  </pre>
                  <p className="text-sm text-[#7A6F64]">— {effectiveAuthor?.penName}</p>
                </div>
              ) : (
                <form onSubmit={(e) => handleSavePoem(e)} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Poem Title *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={160}
                        value={title}
                        onChange={(e) => {
                          setTitle(e.target.value);
                          if (!editingPoemId) setSlug(slugify(e.target.value));
                        }}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Subtitle (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                      Full Poem Content (All line breaks, indentation, and stanzas are preserved verbatim) *
                    </label>
                    <textarea
                      required
                      minLength={1}
                      maxLength={25000}
                      rows={14}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Write your poem here..."
                      className="w-full px-4 py-3 text-lg font-poetry leading-relaxed rounded-2xl bg-[#FAF7F2] dark:bg-[#161412] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Emotion Category *
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622]"
                      >
                        {categories.map((c) => (
                          <option key={c.categoryId} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Language
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Poetry Collection (Optional)
                      </label>
                      <select
                        value={collectionId}
                        onChange={(e) => setCollectionId(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622]"
                      >
                        <option value="">Standalone Poem</option>
                        {myAuthorCollections.map((c) => (
                          <option key={c.collectionId} value={c.collectionId}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Emotion Tags (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={tagsText}
                        onChange={(e) => setTagsText(e.target.value)}
                        placeholder="Longing, Autumn, Devotion"
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Permanent SEO URL Slug
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={slug}
                        onChange={(e) =>
                          setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                        }
                        placeholder="auto-generated-from-title"
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Featured Excerpt (for cards &amp; postcards)
                      </label>
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={excerpt}
                        onChange={(e) => setExcerpt(e.target.value)}
                        placeholder="Optional 2–4 signature lines..."
                        className="w-full px-4 py-2.5 text-sm font-poetry rounded-2xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Short Author Note / Introduction
                      </label>
                      <textarea
                        rows={3}
                        maxLength={800}
                        value={intro}
                        onChange={(e) => setIntro(e.target.value)}
                        placeholder="Optional backstory behind this poem..."
                        className="w-full px-4 py-2.5 text-sm rounded-2xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Cover / Atmosphere Image URL (Optional)
                      </label>
                      <input
                        type="url"
                        maxLength={1000}
                        value={coverImage}
                        onChange={(e) => setCoverImage(e.target.value)}
                        placeholder="https://..."
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                        Publication Status
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as Poem['status'])}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622]"
                      >
                        <option value="published">Published (Live in Public Library)</option>
                        <option value="draft">Draft (Private in Studio)</option>
                        <option value="unpublished">Unpublished</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={commentsEnabled}
                        onChange={(e) => setCommentsEnabled(e.target.checked)}
                        className="accent-[#8C3B2B]"
                      />
                      Enable reader reflections (comments) on this poem
                    </label>
                    <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={copyrightDeclaration}
                        onChange={(e) => setCopyrightDeclaration(e.target.checked)}
                        className="accent-[#8C3B2B]"
                      />
                      I declare that this poem is my original work and holds no copyright conflicts.
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-4">
                    <button
                      type="submit"
                      disabled={savingPoem}
                      className="btn-luxury px-7 py-3 text-sm rounded-full font-medium bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-50 cursor-pointer"
                    >
                      {savingPoem
                        ? 'Saving...'
                        : editingPoemId
                          ? 'Update Poem'
                          : status === 'published'
                            ? 'Publish Poem'
                            : 'Save Draft'}
                    </button>
                    <button
                      type="button"
                      disabled={savingPoem}
                      onClick={(e) => handleSavePoem(e, 'draft')}
                      className="btn-luxury px-6 py-3 text-sm rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] cursor-pointer"
                    >
                      Save as Draft
                    </button>
                    {editingPoemId && (
                      <button
                        type="button"
                        onClick={resetPoemForm}
                        className="px-4 py-3 text-xs text-[#7A6F64] hover:underline cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

          {tab === 'poems' && (
            <div>
              <h2 className="font-editorial text-2xl mb-6">Your Manuscripts</h2>
              {myAuthorPoems.length === 0 ? (
                <div className="luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-10 text-center">
                  <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-5">
                    Your studio desk is clear. Compose your first poem to publish it to the library.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('compose')}
                    className="btn-luxury px-6 py-2.5 text-xs rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
                  >
                    Compose First Poem
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myAuthorPoems.map((p) => (
                    <div
                      key={p.poemId}
                      className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1">
                          <span className="capitalize font-medium text-[#8C3B2B] dark:text-[#C9735B]">
                            {p.status}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{p.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">
                            {p.viewCount} views · {p.likeCount} likes
                          </span>
                        </div>
                        <p className="font-poetry text-2xl">{p.title}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {p.status === 'published' && (
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'poem', slug: p.slug })}
                            className="btn-luxury px-3.5 py-1.5 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                          >
                            View Live
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => loadPoemForEdit(p)}
                          className="btn-luxury px-3.5 py-1.5 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                        >
                          Edit
                        </button>
                        {deletingPoemId === p.poemId ? (
                          <button
                            type="button"
                            onClick={() => handleDeletePoem(p.poemId)}
                            className="btn-luxury px-3.5 py-1.5 text-xs rounded-full bg-red-700 text-white cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label="Delete poem"
                            onClick={() => setDeletingPoemId(p.poemId)}
                            className="p-2 rounded-full text-[#7A6F64] hover:text-red-700 hover:bg-red-700/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'collections' && (
            <div className="space-y-12">
              <form
                onSubmit={handleSaveCollection}
                className="luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-7 space-y-4"
              >
                <h2 className="font-editorial text-2xl">
                  {editingColId ? 'Edit Poetry Collection' : 'Create a Poetry Book Collection'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    maxLength={160}
                    placeholder="Book Title *"
                    value={colTitle}
                    onChange={(e) => setColTitle(e.target.value)}
                    className="px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    placeholder="Book Subtitle"
                    value={colSubtitle}
                    onChange={(e) => setColSubtitle(e.target.value)}
                    className="px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                  />
                </div>
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={3}
                  placeholder="Book Description *"
                  value={colDescription}
                  onChange={(e) => setColDescription(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-2xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <select
                    value={colGenre}
                    onChange={(e) => setColGenre(e.target.value)}
                    className="px-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622]"
                  >
                    {categories.map((c) => (
                      <option key={c.categoryId} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={colLanguage}
                    onChange={(e) => setColLanguage(e.target.value)}
                    placeholder="Language"
                    className="px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                  />
                  <select
                    value={colStatus}
                    onChange={(e) => setColStatus(e.target.value as PoetryCollection['status'])}
                    className="px-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622]"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <input
                  type="url"
                  maxLength={1000}
                  placeholder="Cover Image URL (Optional — bespoke typographic cover generated if blank)"
                  value={colCover}
                  onChange={(e) => setColCover(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />

                {myAuthorPoems.length > 0 && (
                  <div>
                    <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
                      Select Poems Included (Reading Order):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {myAuthorPoems.map((p) => {
                        const included = colPoemIds.includes(p.poemId);
                        return (
                          <button
                            key={p.poemId}
                            type="button"
                            onClick={() =>
                              setColPoemIds((prev) =>
                                prev.includes(p.poemId)
                                  ? prev.filter((id) => id !== p.poemId)
                                  : [...prev, p.poemId]
                              )
                            }
                            className={`btn-luxury px-3.5 py-1.5 text-xs rounded-full border transition-colors cursor-pointer ${
                              included
                                ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                                : 'border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68]'
                            }`}
                          >
                            {included ? `${colPoemIds.indexOf(p.poemId) + 1}. ` : ''}
                            {p.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingCol}
                  className="btn-luxury px-7 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] disabled:opacity-50 cursor-pointer"
                >
                  {savingCol ? 'Saving...' : editingColId ? 'Update Collection' : 'Publish Collection'}
                </button>
              </form>

              {myAuthorCollections.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-editorial text-xl">Your Collections</h3>
                  {myAuthorCollections.map((c) => (
                    <div
                      key={c.collectionId}
                      className="luxe-surface rounded-2xl p-5 border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-editorial text-xl">{c.title}</p>
                        <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
                          {c.status} · {c.genre} · {c.poemIds.length} poems
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate({ name: 'collection', collectionId: c.collectionId })}
                        className="text-xs text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
                      >
                        Open Book →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'book' && (
            <form onSubmit={handleSaveBookSettings} className="max-w-2xl space-y-6">
              <div className="pb-4 border-b border-[#E5DDD0] dark:border-[#2B2622]">
                <p className="text-xs tracking-[0.18em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-1">
                  Live Book Settings
                </p>
                <h2 className="font-editorial text-2xl text-[#1F1B18] dark:text-[#EFEAE2]">
                  Edit About Me, Footer Note &amp; LinkedIn
                </h2>
                <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mt-1 leading-relaxed">
                  Changes saved here update the front-page About section, the About Us page, the
                  footer Book Note, and the header LinkedIn link immediately across Magical Love.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                    Author Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={bookAuthorName}
                    onChange={(e) => setBookAuthorName(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                    Author Subtitle (Degree / Role)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={bookAuthorSubtitle}
                    onChange={(e) => setBookAuthorSubtitle(e.target.value)}
                    placeholder="B.Tech in Computer Science & Engineering · Poet"
                    className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-1">
                <div className="w-20 h-24 rounded-2xl overflow-hidden border border-[#DFD6C7] dark:border-[#2E2924] bg-[#F2ECE1] dark:bg-[#1E1A17] shrink-0 flex items-center justify-center">
                  {!previewImgFailed ? (
                    <img
                      src={bookAuthorImage || DEFAULT_AUTHOR_IMAGE}
                      alt="Author portrait preview"
                      referrerPolicy="no-referrer"
                      onError={() => setPreviewImgFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <User className="w-7 h-7 text-[#8C3B2B]/70 dark:text-[#C9AF7C]/70" />
                  )}
                </div>
                <div className="flex-1 w-full min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={portraitFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePortraitFileChange}
                      className="hidden"
                      aria-label="Upload author portrait photo"
                    />
                    <button
                      type="button"
                      disabled={processingPortrait}
                      onClick={() => portraitFileInputRef.current?.click()}
                      className="btn-luxury inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {processingPortrait
                        ? 'Processing...'
                        : isUploadedPortrait
                          ? 'Replace Photo'
                          : 'Upload Photo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBookAuthorImage(DEFAULT_AUTHOR_IMAGE);
                        setPreviewImgFailed(false);
                        setPortraitUploadNote(null);
                      }}
                      className="px-3 py-2 text-xs rounded-full border border-[#DFD6C7] dark:border-[#2E2924] text-[#8C3B2B] dark:text-[#C9735B] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] transition-colors cursor-pointer"
                    >
                      Use Default Portrait
                    </button>
                  </div>

                  {isUploadedPortrait ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FAF7F2] dark:bg-[#161412] text-xs text-[#4F473F] dark:text-[#CFC4B6]">
                      <span>Custom uploaded photo selected (JPG, automatically resized for fast loading).</span>
                      <button
                        type="button"
                        onClick={() => {
                          setBookAuthorImage('');
                          setPreviewImgFailed(false);
                          setPortraitUploadNote(null);
                        }}
                        className="text-[#8C3B2B] dark:text-[#C9735B] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Use Link Instead
                      </button>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] text-[#7A6F64] dark:text-[#9C9185] mb-1">
                        Or paste an image URL (JPG, PNG, or WebP)
                      </label>
                      <input
                        type="text"
                        maxLength={AUTHOR_IMAGE_URL_MAX_LENGTH}
                        value={bookAuthorImage}
                        onChange={(e) => {
                          setBookAuthorImage(e.target.value);
                          setPreviewImgFailed(false);
                          setPortraitUploadNote(null);
                        }}
                        placeholder="https://... or /src/assets/images/..."
                        className="w-full px-4 py-2 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                      />
                    </div>
                  )}

                  <p className="text-[11px] text-[#7A6F64] dark:text-[#9C9185]">
                    {portraitUploadNote ? (
                      <span className="text-[#8C3B2B] dark:text-[#C9735B] font-medium">
                        {portraitUploadNote}
                      </span>
                    ) : (
                      'Accepts JPG, PNG, or WebP up to 15 MB. Automatically compressed and displayed in the About section.'
                    )}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  About Section Heading *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={bookAboutHeading}
                  onChange={(e) => setBookAboutHeading(e.target.value)}
                  placeholder="Engineer by Training, Poet by Heart"
                  className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  About Me Biography (separate paragraphs with a blank line) *
                </label>
                <textarea
                  rows={8}
                  required
                  minLength={10}
                  maxLength={3000}
                  value={bookAboutBio}
                  onChange={(e) => setBookAboutBio(e.target.value)}
                  className="w-full px-4 py-3 text-sm leading-relaxed rounded-2xl bg-[#FAF7F2] dark:bg-[#161412] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  Footer Book Note (Brief description of Magical Love) *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  maxLength={800}
                  value={bookBrief}
                  onChange={(e) => setBookBrief(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm leading-relaxed rounded-2xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                  <Linkedin className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
                  Your LinkedIn Profile URL *
                </label>
                <input
                  type="url"
                  required
                  maxLength={300}
                  value={bookLinkedinUrl}
                  onChange={(e) => setBookLinkedinUrl(e.target.value)}
                  placeholder="https://www.linkedin.com/in/your-handle"
                  className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
                />
                <p className="text-[11px] text-[#7A6F64] dark:text-[#9C9185] mt-1">
                  Used for the LinkedIn button in the top-right header, About section, and footer.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingBookSettings}
                  className="btn-luxury px-7 py-2.5 text-sm rounded-full font-medium bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {savingBookSettings ? 'Saving...' : 'Save Book & About Settings'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigate({ name: 'home' });
                    window.setTimeout(() => {
                      document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
                    }, 120);
                  }}
                  className="btn-luxury px-6 py-2.5 text-sm rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] cursor-pointer"
                >
                  Preview on Front Page
                </button>
              </div>
            </form>
          )}

          {tab === 'admin' && isAdmin && <AdminDashboardPage embedded />}

          {tab === 'profile' && (
            <form onSubmit={handleSaveAuthorProfile} className="max-w-xl space-y-5">
              <h2 className="font-editorial text-2xl">Public Author Profile</h2>
              {!authorProfile ? (
                <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
                  Submit an author profile application first to customize your public poet folio.
                </p>
              ) : (
                <>
                  <div>
                    <label className="block text-xs text-[#7A6F64] mb-1.5">Pen Name</label>
                    <input
                      type="text"
                      required
                      value={penName}
                      onChange={(e) => setPenName(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#7A6F64] mb-1.5">Biography</label>
                    <textarea
                      rows={4}
                      required
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm rounded-2xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#7A6F64] mb-1.5">Country</label>
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] mb-1.5">Language</label>
                      <input
                        type="text"
                        value={authorLang}
                        onChange={(e) => setAuthorLang(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#7A6F64] mb-1.5">Portrait URL</label>
                      <input
                        type="url"
                        value={authorImg}
                        onChange={(e) => setAuthorImg(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7A6F64] mb-1.5">Instagram</label>
                      <input
                        type="text"
                        value={authorInsta}
                        onChange={(e) => setAuthorInsta(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#7A6F64] mb-1.5">Website</label>
                    <input
                      type="url"
                      value={authorWebsite}
                      onChange={(e) => setAuthorWebsite(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingAuthorProfile}
                    className="btn-luxury px-7 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
                  >
                    {savingAuthorProfile ? 'Saving...' : 'Save Author Profile'}
                  </button>
                </>
              )}
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
