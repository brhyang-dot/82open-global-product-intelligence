# 82SHOPS Open Global Product Intelligence Security Specification

## 1. Data Invariants

1. **Public Read Without Login, Verified Write Integrity**: Anyone can read `products` and `reports` without authentication, while creating/modifying records requires verified Google authentication (`email_verified == true`) and strict UID matching (`contributorId == request.auth.uid`).
2. **Trust Tier Anti-Escalation**: Non-admin contributors may only create dossiers with `infoStatus` set to `'public_source'`, `'community_reported'`, or `'unverified'`. Official `'manufacturer_provided'` or `'official_verified'` badges cannot be self-assigned by arbitrary clients.
3. **PII Isolation**: Corporate contact emails in `claims/{claimId}` and private bookmarks in `users/{userId}/saved/{productId}` are strictly restricted to the originating user (`claimantId == request.auth.uid` / `userId == request.auth.uid`) or verified admins (`slynderk@gmail.com`). No PII is stored in `products` or `reports`.
4. **Path & Payload Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string has explicit `.size()` bounds, arrays have `.size()` caps and first-element type validation, and `createdAt`/`updatedAt` strictly equal `request.time`.
5. **Immutable Provenance**: `id`, `contributorId`, `createdAt`, `reporterId`, and `claimantId` cannot be reassigned after creation.

## 2. The "Dirty Dozen" Malicious Payloads

All 12 payloads below must return `PERMISSION_DENIED`:

1. Unauthenticated creation on `/products/test-1`.
2. Spoofed `contributorId` (`contributorId != request.auth.uid`) on `/products/test-2`.
3. Self-assigned official status (`infoStatus: "manufacturer_provided"`) by a non-admin user on `/products/test-3`.
4. Shadow field injection (`{ ..., isVerifiedOfficial: true }`) on `/products/test-4`.
5. Client-forged `createdAt` timestamp (`createdAt != request.time`) on `/products/test-5`.
6. Oversized payload (`summaryEn` > 3000 chars or `specs.size()` > 25) on `/products/test-6`.
7. Invalid path ID (`../admin` or 200-char string) on `/products/{productId}`.
8. Non-owner overwriting another contributor's dossier via `update` on `/products/{productId}`.
9. Non-admin reading another user's `claims/{claimId}` containing `contactEmail` PII.
10. Non-admin resolving or dismissing a `reports/{reportId}` document.
11. Unverified-email user (`email_verified: false`) writing to `products`, `reports`, or `claims`.
12. Accessing or writing another user's `users/{otherUid}/saved/{productId}` bookmarks.
