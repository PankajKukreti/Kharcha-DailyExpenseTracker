# Kharcha v11 Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}` and `/users/{userId}/expenses/{expenseId}` is strictly private to `request.auth.uid == userId`.
2. Listing `/users` is forbidden; listing `/users/{userId}/expenses` requires `isOwner(userId) && resource.data.ownerId == request.auth.uid`.
3. All document IDs (`userId`, `expenseId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
4. Every write requires `request.auth.token.email_verified == true` and strict server timestamp `updatedAt == request.time`.
5. No shadow fields allowed on create (`keys().hasAll(...) && keys().hasOnly(...)`) or update (`affectedKeys().hasOnly(...)`).
6. Every expense must have `type == 'expense'`, `0 < amount <= 100000000`, valid category enum, `date` matching `YYYY-MM-DD`, and `note.size() <= 80`.
7. `ownerId`, `uid`, and `createdAt` are immutable on update.
8. `selectedInterests` is bounded to `<= 15` items and validates element type when non-empty.

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Cross-user read on `/users/{otherUid}/expenses/{id}`.
2. Cross-user create with `ownerId: "victimUid"`.
3. Unverified email write (`email_verified: false`).
4. Shadow field injection (`{ ..., isAdmin: true }`).
5. Negative or zero expense (`amount: -50` or `amount: 0`).
6. Invalid type (`type: "income"`).
7. Poisoned document ID (`expenseId` length > 128 or containing spaces/symbols).
8. Forged `updatedAt` timestamp (client Date instead of `request.time`).
9. Oversized `note` string (> 80 chars).
10. Invalid `date` format (`"22-12-2026"` instead of `"YYYY-MM-DD"`).
11. Mutating `ownerId` or `createdAt` during update.
12. Listing `/users` collection or listing another user's `/expenses`.
