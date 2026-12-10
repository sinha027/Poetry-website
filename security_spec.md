# Security Specification — The Silent Verse (Magical Love)

## 1. Data Invariants

1. **Role & Privilege Integrity**: Readers cannot assign themselves `role: 'author'` or `role: 'admin'` on `users/{uid}` creation or update. Only explicitly authorized administrators (`admins/{uid}` or verified bootstrap admin) may elevate roles or approve authors.
2. **PII Isolation**: Private user records (`users/{uid}`), private legal author applications (`authorApplications/{uid}`), newsletter subscribers (`newsletterSubscribers/{id}`), contact inquiries (`contactMessages/{id}`), and personal reading history (`readingHistory/{id}`) are never publicly readable or listable by non-owners.
3. **Author Publishing Gate**: Only users with an `authorProfiles/{uid}` document having `approvalStatus == 'approved'` (or an admin) can create, update, or delete poems and collections, and only for their own `authorId == request.auth.uid`.
4. **Anti-Duplicate Engagement**: Bookmarks (`{uid}_{poemId}`), Likes (`{uid}_{poemId}`), Follows (`{uid}_{authorId}`), and Reading History (`{uid}_{poemId}`) enforce deterministic IDs bound to `request.auth.uid` so duplicate likes/bookmarks/follows cannot be forged.
5. **Strict Schema & Volumetric Bounds**: Every document enforces `hasAll` and `hasOnly` on creation, `affectedKeys().hasOnly(...)` on every update action branch, strict `.size()` bounds on every string and array, `isValidId()` on path variables, and server-verified timestamps (`request.time`).
6. **Email Verification Gate**: All authenticated user writes require `request.auth.token.email_verified == true`.
7. **Terminal State Locking**: Once a moderation report reaches `actioned` or `dismissed`, non-admin updates are strictly blocked.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Privilege Escalation on Signup**: `users/{uid}` create with `{ role: 'admin', accountStatus: 'active', ... }`.
2. **Role Self-Promotion on Update**: `users/{uid}` update changing `role` from `'reader'` to `'author'`.
3. **Ghost / Shadow Field Injection**: `poems/{poemId}` update adding undocumented field `isVerified: true`.
4. **Unapproved Reader Publishing**: `poems/{poemId}` create by a reader without `authorProfiles/{uid}.approvalStatus == 'approved'`.
5. **Cross-Author Tampering**: Approved Author B attempting `update` or `delete` on Author A's `poems/{poemId}`.
6. **PII Snooping**: Signed-in Reader B calling `get` on `authorApplications/{authorA}` or `users/{authorA}`.
7. **Unverified Admin Email Spoofing**: Token with `email: 'viveksinha8961@gmail.com'` and `email_verified: false` reading `reports`.
8. **Duplicate Like Forgery**: Reader creating `likes/randomId123` instead of deterministic `${uid}_${poemId}`.
9. **ID Poisoning / Denial of Wallet**: Creating a document with a 500-character document ID or 30KB poem title.
10. **Array Flood Attack**: Creating a poem with 50 tags (`tags.size() > 10`) or non-string tag elements.
11. **Backdated Timestamp Forgery**: Creating a poem with client-forged `createdAt` not equal to `request.time`.
12. **Blanket Query Scraping**: Non-admin running `list` on `bookmarks` without scoping `readerId == request.auth.uid`, or running `list` on `users`.
