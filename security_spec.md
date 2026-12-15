# QEngine Firestore Security Specification

## 1. Data Invariants
- A `GameProject` at `/games/{gameId}` must always have a verified authenticated `ownerId` equal to `request.auth.uid`, valid bounded field sizes, and server-enforced `createdAt`/`updatedAt == request.time`.
- Private `GameProject` documents (`isPublic == false`) are readable (`get` and `list`) ONLY by their `ownerId`.
- Public `GameProject` documents (`isPublic == true`) are readable in the Community Arcade, but mutable/deletable ONLY by their `ownerId`.
- A `ScoreEntry` at `/games/{gameId}/scores/{userId}` cannot exist without an existing parent `/games/{gameId}` document that is either public (`isPublic == true`) or owned by `request.auth.uid`, and `userId == request.auth.uid == playerId`.
- No PII (`email`, `phone`, `address`) is stored in `/games` or `/games/{gameId}/scores`.
- `/users/{userId}` (containing `email`, `displayName`, `photoURL`) is strictly owner-only (`get`, `create`, `update`, `delete` where `userId == request.auth.uid`); `list` is denied.
- `/userApiKeys/{userId}` stores ONLY SHA-256/HMAC hashed API keys (`hashedApiKey` matching `^[a-f0-9]{64}$`), never plaintext keys, and is strictly owner-only (`userId == request.auth.uid`); `list` is denied.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/games/g1`.
2. Unverified email user (`email_verified == false`) creating `/games/g1` or `/userApiKeys/{uid}`.
3. Identity spoofing: user A creating `/games/g1` with `ownerId: "userB"` or `/userApiKeys/alice` with `uid: "bob"`.
4. Shadow field injection: creating `/games/g1` with `isFeatured: true` or `/users/alice` with `role: "admin"`.
5. Oversized ID poisoning: creating `/games/${"a".repeat(200)}`.
6. Oversized payload DoW: `htmlGame` > 180,000 chars or `godotModules` > 16 items.
7. Client timestamp forgery: `createdAt` != `request.time`.
8. Unauthorized update: user B updating user A's `/games/g1`, `/users/alice`, or `/userApiKeys/alice`.
9. Immutable field tampering: owner updating `ownerId` or `createdAt` on `/games/g1`, or `uid`/`createdAt` on `/userApiKeys/alice`.
10. Private game & PII scraping: user B listing or getting `/games/g1` (`isPublic == false`), `/users/alice`, or listing `/userApiKeys`.
11. Plaintext API key persistence attempt: writing `hashedApiKey: "qe_live_plaintext..."` instead of 64-char hex digest.
12. Score spoofing & orphan score: writing `/games/nonexistent/scores/userA` or `score: -50` or `playerId: "userB"`.

## 3. Firebase Storage Invariants (`storage.rules`)
- Global default-deny (`allow read, write: if false`) on all unspecified paths.
- Private project & asset paths (`/users/{userId}/projects/{projectId}/{fileName}`, `/users/{userId}/assets/{fileName}`) allow read, write, and delete ONLY when `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
- Uploads enforce bounded payload size (`<= 15 MiB`), safe segment validation (`..` blocked), and explicit media/model/JSON/ZIP content-type allowlist (blocking HTML/JS active script uploads).
