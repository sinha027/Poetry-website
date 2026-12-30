import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Flag,
  FolderPlus,
  RefreshCw,
  Shield,
  Star,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  adminCreateCategory,
  adminResolveReport,
  adminReviewAuthorApplication,
  adminToggleFeaturedAuthor,
  adminToggleUserSuspension,
  adminUpdatePoemFlags,
  deletePoemInDb,
  fetchAdminDashboardData,
} from '../services/firestoreService';
import type {
  AuthorApplicationPrivate,
  AuthorProfile,
  ModerationReport,
  Poem,
  PoetryCategory,
  PoetryCollection,
  UserProfile,
} from '../types';

type AdminTab = 'overview' | 'applications' | 'poems' | 'users' | 'reports' | 'categories';

export function AdminDashboardPage({
  initialTab = 'overview',
  embedded = false,
}: {
  initialTab?: string;
  embedded?: boolean;
}) {
  const { isAdmin, firebaseUser, navigate, refreshLibrary, showToast } = useApp();
  const [tab, setTab] = useState<AdminTab>(
    (['overview', 'applications', 'poems', 'users', 'reports', 'categories'].includes(initialTab)
      ? initialTab
      : 'overview') as AdminTab
  );

  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [authors, setAuthors] = useState<AuthorProfile[]>([]);
  const [applications, setApplications] = useState<AuthorApplicationPrivate[]>([]);
  const [poems, setPoems] = useState<Poem[]>([]);
  const [collections, setCollections] = useState<PoetryCollection[]>([]);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [categories, setCategories] = useState<PoetryCategory[]>([]);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await fetchAdminDashboardData();
      setUsers(data.users);
      setAuthors(data.authors);
      setApplications(data.applications);
      setPoems(data.poems);
      setCollections(data.collections);
      setReports(data.reports);
      setCategories(data.categories);
    } catch {
      showToast('Unable to load administrator records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!firebaseUser || !isAdmin) {
    return (
      <main className="max-w-[600px] mx-auto px-6 py-24 text-center">
        <Shield className="w-7 h-7 text-[#8C3B2B] dark:text-[#C9735B] mx-auto mb-4" />
        <h1 className="font-editorial text-3xl mb-3">Administrator Access Restricted</h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-7">
          This moderation console is restricted strictly to explicitly authorized administrators.
        </p>
        <button
          type="button"
          onClick={() => navigate({ name: 'home' })}
          className="btn-luxury px-7 py-2.5 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
        >
          Return Home
        </button>
      </main>
    );
  }

  const pendingAuthors = authors.filter((a) => a.approvalStatus === 'pending');
  const openReports = reports.filter((r) => r.status === 'open');

  const handleReviewAuthor = async (uid: string, decision: 'approved' | 'rejected') => {
    try {
      await adminReviewAuthorApplication(uid, decision);
      showToast(`Author application ${decision}.`);
      await Promise.all([loadData(), refreshLibrary()]);
    } catch {
      showToast('Unable to process author decision.', 'error');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminCreateCategory({ name: newCatName, description: newCatDesc });
      setNewCatName('');
      setNewCatDesc('');
      showToast('Category created in Firestore.');
      await Promise.all([loadData(), refreshLibrary()]);
    } catch {
      showToast('Unable to create category.', 'error');
    }
  };

  const content = (
    <>
      <div
        className={`flex flex-col md:flex-row md:items-end justify-between gap-4 ${
          embedded
            ? 'pb-5 border-b border-[#E5DDD0] dark:border-[#2B2622] mb-6'
            : 'pb-8 border-b border-[#E5DDD0] dark:border-[#2B2622] mb-10'
        }`}
      >
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Author &amp; Admin Governance
          </p>
          <h2
            className={`font-editorial text-[#1F1B18] dark:text-[#EFEAE2] ${
              embedded ? 'text-2xl' : 'text-4xl'
            }`}
          >
            Admin Controls
          </h2>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="btn-luxury inline-flex items-center gap-2 px-5 py-2 text-xs rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] self-start md:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Records
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-6 mb-6 border-b border-[#E5DDD0] dark:border-[#2B2622]">
        {(
          [
            { id: 'overview', label: 'Platform Overview', icon: <Shield className="w-3.5 h-3.5" /> },
            {
              id: 'applications',
              label: `Author Applications (${pendingAuthors.length})`,
              icon: <UserCheck className="w-3.5 h-3.5" />,
            },
            { id: 'poems', label: `Poems (${poems.length})`, icon: <Star className="w-3.5 h-3.5" /> },
            { id: 'users', label: `Accounts (${users.length})`, icon: <Users className="w-3.5 h-3.5" /> },
            {
              id: 'reports',
              label: `Reports (${openReports.length})`,
              icon: <Flag className="w-3.5 h-3.5" />,
            },
            {
              id: 'categories',
              label: 'Categories',
              icon: <FolderPlus className="w-3.5 h-3.5" />,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`btn-luxury inline-flex items-center gap-2 px-4 py-2 text-xs rounded-full whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#1F1B18] text-[#FAF7F2] border-[#1F1B18] dark:bg-[#EFEAE2] dark:text-[#161412]'
                : 'border-[#E5DDD0] dark:border-[#2B2622] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#B49A68]'
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] py-10">
          Loading Firestore records...
        </p>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
              {[
                { label: 'Registered Readers', value: users.length },
                {
                  label: 'Approved Authors',
                  value: authors.filter((a) => a.approvalStatus === 'approved').length,
                },
                { label: 'Pending Author Applications', value: pendingAuthors.length },
                {
                  label: 'Published Firestore Poems',
                  value: poems.filter((p) => p.status === 'published').length,
                },
                { label: 'Firestore Collections', value: collections.length },
                { label: 'Open Moderation Reports', value: openReports.length },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] p-6"
                >
                  <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">{stat.label}</p>
                  <p className="font-editorial text-4xl tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'applications' && (
            <div className="space-y-4">
              {authors.length === 0 ? (
                <p className="text-sm text-[#7A6F64]">No author applications submitted yet.</p>
              ) : (
                authors.map((a) => {
                  const priv = applications.find((app) => app.uid === a.uid);
                  return (
                    <div
                      key={a.uid}
                      className="luxe-surface rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs uppercase tracking-[0.14em] text-[#8C3B2B] dark:text-[#C9735B] mb-1">
                          Status: {a.approvalStatus}
                        </p>
                        <h3 className="font-editorial text-2xl">{a.penName}</h3>
                        <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mt-1">
                          @{a.username} · {a.language}
                          {priv ? ` · Legal Name: ${priv.fullNamePrivate} (${priv.emailPrivate})` : ''}
                        </p>
                        <p className="text-sm text-[#2F2A25] dark:text-[#E5DED4] mt-2 max-w-2xl">
                          {a.biography}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {a.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleReviewAuthor(a.uid, 'approved')}
                            className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {a.approvalStatus !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleReviewAuthor(a.uid, 'rejected')}
                            className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                        {a.approvalStatus === 'approved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminToggleFeaturedAuthor(a.uid, !a.isFeatured);
                              showToast(
                                a.isFeatured ? 'Removed from Featured Authors.' : 'Marked as Featured Author.'
                              );
                              await Promise.all([loadData(), refreshLibrary()]);
                            }}
                            className="btn-luxury px-4 py-2 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                          >
                            {a.isFeatured ? 'Unfeature' : 'Feature Author'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'poems' && (
            <div className="divide-y divide-[#E5DDD0] dark:divide-[#2B2622] border-t border-b border-[#E5DDD0] dark:border-[#2B2622]">
              {poems.length === 0 ? (
                <p className="py-6 text-sm text-[#7A6F64]">
                  No user-published poems in Firestore yet.
                </p>
              ) : (
                poems.map((p) => (
                  <div
                    key={p.poemId}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
                        {p.status} · {p.category} · by {p.authorPenName}
                        {p.isFeatured ? ' · Featured' : ''}
                        {p.isDailyVerse ? ' · Daily Verse' : ''}
                      </p>
                      <p className="font-poetry text-2xl">{p.title}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdatePoemFlags(p.poemId, { isFeatured: !p.isFeatured });
                          showToast('Updated featured status.');
                          await Promise.all([loadData(), refreshLibrary()]);
                        }}
                        className="btn-luxury px-3.5 py-1.5 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                      >
                        {p.isFeatured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdatePoemFlags(p.poemId, { isDailyVerse: !p.isDailyVerse });
                          showToast('Updated Daily Verse selection.');
                          await Promise.all([loadData(), refreshLibrary()]);
                        }}
                        className="btn-luxury px-3.5 py-1.5 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                      >
                        {p.isDailyVerse ? 'Unset Daily' : 'Set Daily Verse'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdatePoemFlags(p.poemId, {
                            status: p.status === 'published' ? 'unpublished' : 'published',
                          });
                          showToast('Poem visibility updated.');
                          await Promise.all([loadData(), refreshLibrary()]);
                        }}
                        className="btn-luxury px-3.5 py-1.5 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                      >
                        {p.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deletePoemInDb(p.poemId);
                          showToast('Poem removed.');
                          await Promise.all([loadData(), refreshLibrary()]);
                        }}
                        className="btn-luxury px-3.5 py-1.5 text-xs rounded-full border border-red-700/50 text-red-700 dark:text-red-400 hover:bg-red-700/10 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'users' && (
            <div className="divide-y divide-[#E5DDD0] dark:divide-[#2B2622] border-t border-b border-[#E5DDD0] dark:border-[#2B2622]">
              {users.map((u) => (
                <div
                  key={u.uid}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {u.displayName} (@{u.username})
                    </p>
                    <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
                      {u.email} · Role: {u.role} · Status: {u.accountStatus}
                    </p>
                  </div>
                  {u.uid !== firebaseUser.uid && (
                    <button
                      type="button"
                      onClick={async () => {
                        const next = u.accountStatus === 'suspended' ? 'active' : 'suspended';
                        await adminToggleUserSuspension(u.uid, next);
                        showToast(`Account marked ${next}.`);
                        await loadData();
                      }}
                      className="btn-luxury px-4 py-1.5 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                    >
                      {u.accountStatus === 'suspended' ? 'Reinstate Account' : 'Suspend Account'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-4">
              {reports.length === 0 ? (
                <p className="text-sm text-[#7A6F64]">No moderation reports submitted.</p>
              ) : (
                reports.map((r) => (
                  <div
                    key={r.reportId}
                    className="luxe-surface rounded-2xl p-5 border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-[#8C3B2B] dark:text-[#C9735B]">
                        {r.contentType} · {r.status} · Target ID: {r.contentId}
                      </p>
                      <p className="text-sm mt-1">{r.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await adminResolveReport(r.reportId, 'actioned');
                          showToast('Report marked actioned.');
                          await loadData();
                        }}
                        className="btn-luxury px-4 py-1.5 text-xs rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] cursor-pointer"
                      >
                        Mark Actioned
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminResolveReport(r.reportId, 'dismissed');
                          showToast('Report dismissed.');
                          await loadData();
                        }}
                        className="btn-luxury px-4 py-1.5 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] hover:border-[#B49A68] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={handleAddCategory}
                className="lg:col-span-5 luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] p-6 space-y-4 self-start"
              >
                <h2 className="font-editorial text-xl">Add Emotion Category</h2>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  placeholder="Category Name (e.g. Wonder)"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />
                <textarea
                  required
                  minLength={5}
                  maxLength={300}
                  rows={3}
                  placeholder="Editorial description..."
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm rounded-2xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622]"
                />
                <button
                  type="submit"
                  className="btn-luxury px-6 py-2.5 text-xs rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
                >
                  Save Category
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                <h2 className="font-editorial text-xl mb-3">
                  Custom Firestore Categories ({categories.length})
                </h2>
                {categories.length === 0 ? (
                  <p className="text-sm text-[#7A6F64]">
                    Default 12 core emotion categories are active. Add custom categories on the left.
                  </p>
                ) : (
                  categories.map((c) => (
                    <div
                      key={c.categoryId}
                      className="luxe-surface rounded-2xl p-4 border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815]"
                    >
                      <p className="font-poetry text-xl">{c.name}</p>
                      <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">{c.description}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </>
  );

  if (embedded) {
    return <div>{content}</div>;
  }

  return <main className="max-w-[1240px] mx-auto px-6 py-12">{content}</main>;
}
