# NAKSH AI Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Only Isolation**: Every user document and subcollection under `/users/{userId}/...` can only be read or mutated by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/account` and never placed on `/users/{userId}` or any shared path.
3. **Immutable Ownership & Timestamps**: `uid` must equal `request.auth.uid` on creation and cannot be modified on update. `createdAt` must equal `request.time` on creation and remain immutable. `updatedAt` must equal `request.time` on every write.
4. **Strict Field Allowlisting & Type/Size Bounds**: Every document enforces `keys().hasAll(...)` and `keys().hasOnly(...)`, and every string and array has explicit length bounds to prevent shadow fields and resource exhaustion.
5. **Terminal State Integrity**: Completed roadmaps (`status == 'completed'`) and completed quests (`status == 'completed'`) cannot be mutated back or exploited for duplicate XP claims unless explicitly reactivated via valid state transitions (quests lock once completed).
6. **Path Variable Hardening**: Every single-document `get`, `create`, `update`, and `delete` validates `isValidId()` on all path ID variables.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Profile Hijack**: Authenticated User A attempts to create `/users/userB` with `uid: "userA"` -> Rejected by `isOwner(userId)`.
2. **Shadow Field Injection**: User A attempts to add `isAdmin: true` or `role: "superadmin"` onto `/users/userA` -> Rejected by `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
3. **Unverified Email Bypass**: User A with `email_verified: false` attempts to write to `/users/userA` -> Rejected by `isVerifiedUser()`.
4. **PII Cross-Read**: Authenticated User B attempts `get` on `/users/userA/private/account` -> Rejected by `isOwner(userId)`.
5. **Client Timestamp Forgery**: User A sends `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> Rejected by `incoming().createdAt == request.time`.
6. **UID Ownership Spoofing in Subcollection**: User A creates `/users/userA/roadmaps/r1` with `uid: "userB"` -> Rejected by `data.uid == request.auth.uid`.
7. **ID Poisoning Attack**: User A attempts to write `/users/userA/roadmaps/../../other` or a 500-char doc ID -> Rejected by `isValidId(roadmapId)`.
8. **Unbounded String Exhaustion**: User A submits a 50,000-char `careerAmbitions` string -> Rejected by `data.careerAmbitions.size() <= 600`.
9. **Unbounded Array Exhaustion**: User A submits 500 `existingSkills` items -> Rejected by `data.existingSkills.size() <= 40`.
10. **Array Element Type Poisoning**: User A submits `existingSkills: [12345]` instead of strings -> Rejected by `data.existingSkills[0] is string`.
11. **Quest Replay XP Exploit**: User A attempts to update an already `completed` quest in `/users/userA/quests/q1` -> Rejected by terminal state lock (`existing().status != 'completed'`).
12. **Unscoped List Scraping**: User B attempts `list` on `/users/userA/scheduleTasks` or `/users` -> Rejected by `isOwner(userId) && resource.data.uid == request.auth.uid` (and `/users` denies `list`).
