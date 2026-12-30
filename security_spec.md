# Security Specification — DojangKoryo Firestore Rules

## 1. Data Invariants
1. Every document across all 13 collections MUST belong to a verified authenticated user (`ownerId == request.auth.uid` and `request.auth.token.email_verified == true`), with read/write isolation so one dojang admin cannot read or tamper with another dojang's students, PII (WhatsApp phone numbers), financial ledgers, or Sport Intelligence data.
2. All document IDs on single-document operations (`get`, `create`, `update`, `delete`) must satisfy `^[a-zA-Z0-9_\-]+$` and `size() <= 128`.
3. `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update. `ownerId` is immutable after creation.
4. Relational references (`studentId` in `payments`, `attendance`, `trainingLogs`, `athleteSwots`, `matchHistory`; `scheduleId` in `attendance`) must exist and belong to the same owner on create.
5. Terminal states (`payments.status == 'lunas'`, `liveMatches.status == 'finished'`) cannot be mutated by non-admin users once locked.
6. All string fields enforce strict `.size()` upper bounds matching `firebase-blueprint.json`, and all arrays enforce bounded `.size() <= MAX` plus first-element type validation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Create**: Creating `/students/s1` with `ownerId: "victim_uid"` while signed in as `attacker_uid`.
2. **Unverified Email Bypass**: Attempting to read/write `/students/s1` with `email_verified: false` (including spoofing admin email `dkmalbiladtv@gmail.com` with `email_verified: false`).
3. **Ghost/Shadow Field Injection**: Creating `/students/s1` with valid fields plus `isAdmin: true` or `extraField: "hack"`.
4. **PII Cross-Tenant Read**: Reading `/students/victim_student` (containing WhatsApp phone number) as another authenticated user.
5. **Client-Delegated List Scraping**: Running an unscoped `list` query on `/financeTransactions` or `/students` expecting documents owned by another UID.
6. **ID Poisoning**: Creating `/students/bad$id..1500chars` violating `isValidId()`.
7. **Timestamp Forgery**: Creating `/payments/p1` with a backdated `createdAt` instead of `request.time`.
8. **Immutable Owner Tampering**: Updating `/students/s1` to change `ownerId` or `createdAt`.
9. **Terminal State Violation (Payment)**: Non-admin updating `/payments/p1` after `status` is already `'lunas'`.
10. **Terminal State Violation (Live Match)**: Non-admin updating scores on `/liveMatches/m1` after `status` is `'finished'`.
11. **Value Poisoning on Update**: Updating `/rivals/r1` allowed field `scoutingNotes` with a 5000-char string (exceeding `maxLength: 2000`) or non-string type.
12. **Orphaned Relational Create**: Creating `/payments/p1` referencing a non-existent `studentId` or another owner's `studentId`.
