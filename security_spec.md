# QEngine Firestore Security Specification

## 1. Data Invariants
- A `GameProject` at `/games/{gameId}` must always have a verified authenticated `ownerId` equal to `request.auth.uid`, valid bounded field sizes, and server-enforced `createdAt`/`updatedAt == request.time`.
- Private `GameProject` documents (`isPublic == false`) are readable (`get` and `list`) ONLY by their `ownerId`.
- Public `GameProject` documents (`isPublic == true`) are readable in the Community Arcade, but mutable/deletable ONLY by their `ownerId`.
- A `ScoreEntry` at `/games/{gameId}/scores/{userId}` cannot exist without an existing parent `/games/{gameId}` document that is either public (`isPublic == true`) or owned by `request.auth.uid`, and `userId == request.auth.uid == playerId`.
- No PII (`email`, `phone`, `address`) is stored in `/games` or `/games/{gameId}/scores`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/games/g1`.
2. Unverified email user (`email_verified == false`) creating `/games/g1`.
3. Identity spoofing: user A creating `/games/g1` with `ownerId: "userB"`.
4. Shadow field injection: creating `/games/g1` with an extra key `isFeatured: true`.
5. Oversized ID poisoning: creating `/games/${"a".repeat(200)}`.
6. Oversized payload DoW: `htmlGame` > 180,000 chars or `godotModules` > 12 items.
7. Client timestamp forgery: `createdAt` != `request.time`.
8. Unauthorized update: user B updating user A's `/games/g1` `title` or `isPublic`.
9. Immutable field tampering: owner updating `ownerId` or `createdAt` on `/games/g1`.
10. Private game scraping: user B listing or getting `/games/g1` where `isPublic == false`.
11. Orphaned score write: creating `/games/nonexistent/scores/userA`.
12. Score spoofing: user A writing `/games/g1/scores/userB` or `score: -50` or `playerId: "userB"`.
