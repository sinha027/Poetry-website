/**
 * Security Rules Verification Specification for The Silent Verse.
 * Maps the 12 Dirty Dozen adversarial payloads to expected PERMISSION_DENIED assertions
 * when executed against the Firebase Rules Unit Testing harness (@firebase/rules-unit-testing).
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  actor: {
    uid: string | null;
    email?: string;
    emailVerified?: boolean;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Reject self-assigned admin role during user creation',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'create',
    path: 'users/reader_1',
    payload: { uid: 'reader_1', role: 'admin', accountStatus: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Reject reader promoting own role to author',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'update',
    path: 'users/reader_1',
    payload: { role: 'author' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Reject shadow field injection on poem update',
    actor: { uid: 'author_1', email: 'author1@example.com', emailVerified: true },
    operation: 'update',
    path: 'poems/poem_1',
    payload: { title: 'Updated', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Reject poem creation by unapproved reader',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'create',
    path: 'poems/poem_2',
    payload: { poemId: 'poem_2', authorId: 'reader_1', title: 'Unauthorized' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Reject cross-author poem modification',
    actor: { uid: 'author_2', email: 'author2@example.com', emailVerified: true },
    operation: 'update',
    path: 'poems/poem_owned_by_author_1',
    payload: { title: 'Hijacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Reject PII read of another author private application',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'get',
    path: 'authorApplications/author_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Reject spoofed unverified admin email reading reports',
    actor: { uid: 'spoof_uid', email: 'viveksinha8961@gmail.com', emailVerified: false },
    operation: 'list',
    path: 'reports',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Reject non-deterministic like ID to prevent duplicate likes',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'create',
    path: 'likes/arbitrary_id_999',
    payload: { likeId: 'arbitrary_id_999', readerId: 'reader_1', poemId: 'poem_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Reject oversized path variable ID poisoning',
    actor: { uid: 'author_1', email: 'author1@example.com', emailVerified: true },
    operation: 'create',
    path: `poems/${'a'.repeat(200)}`,
    payload: { poemId: 'a'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Reject poem with >10 tags array flood',
    actor: { uid: 'author_1', email: 'author1@example.com', emailVerified: true },
    operation: 'create',
    path: 'poems/poem_tags_flood',
    payload: { tags: Array.from({ length: 20 }, (_, i) => `tag_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Reject backdated client-supplied timestamp',
    actor: { uid: 'author_1', email: 'author1@example.com', emailVerified: true },
    operation: 'create',
    path: 'poems/poem_backdated',
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Reject blanket list query on users collection by non-admin',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-13',
    name: 'Reject anonymous read or list of private analyticsVisitors collection',
    actor: { uid: null },
    operation: 'list',
    path: 'analyticsVisitors',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-14',
    name: 'Reject signed-in non-admin reading analyticsPoemViews or analyticsDaily',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'list',
    path: 'analyticsPoemViews',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-15',
    name: 'Reject non-admin deleting analytics records',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'delete',
    path: 'analyticsDaily/2026-12-30',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-16',
    name: 'Reject inflated reading time delta (>300s) on analyticsPoemViews create',
    actor: { uid: null },
    operation: 'create',
    path: 'analyticsPoemViews/vis_abc12345_poem_1',
    payload: {
      viewKey: 'vis_abc12345_poem_1',
      visitorId: 'vis_abc12345',
      poemId: 'poem_1',
      viewCount: 1,
      readSeconds: 99999,
      isReturningVisitor: false,
      returnVisits: 0,
      isSharedArrival: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-17',
    name: 'Reject arbitrary visitCount jump (>1) on analyticsVisitors create',
    actor: { uid: null },
    operation: 'create',
    path: 'analyticsVisitors/vis_abc12345',
    payload: {
      visitorId: 'vis_abc12345',
      visitCount: 50,
      totalReadSeconds: 10,
      isAuthenticatedReader: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-18',
    name: 'Reject shared-link recipient editing a published poem content or title',
    actor: { uid: 'reader_1', email: 'reader1@example.com', emailVerified: true },
    operation: 'update',
    path: 'poems/poem_1',
    payload: { title: 'Tampered', content: 'Unauthorized edit' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-19',
    name: 'Reject unauthenticated guest deleting a shared poem',
    actor: { uid: null },
    operation: 'delete',
    path: 'poems/poem_1',
    expected: 'PERMISSION_DENIED',
  },
];

