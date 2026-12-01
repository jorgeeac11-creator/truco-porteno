# Security Specification — Truco Porteño

## 1. Data Invariants
1. **PII Isolation**: User email addresses and personal preferences live strictly in `/userPrivate/{userId}`, readable and writable exclusively by the authenticated owner (`request.auth.uid == userId`). Public leaderboard documents in `/playerProfiles/{userId}` never store PII.
2. **Identity Integrity**: Every `PlayerProfile`, `UserPrivate`, and `MatchRecord` document must have its ownership field (`uid` or `userId`) strictly match `request.auth.uid` and require `request.auth.token.email_verified == true` for all writes.
3. **Referential Integrity**: A `MatchRecord` in `/matchHistory/{matchId}` can only be created if the player's `/playerProfiles/{request.auth.uid}` document already exists.
4. **Immutability & Temporal Integrity**: `createdAt` and owner IDs (`uid`, `userId`, `matchId`) are immutable after creation. All `createdAt` and `updatedAt` timestamps must equal `request.time`. Completed `MatchRecord` documents are immutable (no update or delete).
5. **Bounded Payloads**: All strings have explicit `.size()` caps, IDs match `^[a-zA-Z0-9_\-]+$`, `achievements` array is strictly bounded (`<= 20`) with element type checks, and stat updates prevent shadow fields via `affectedKeys().hasOnly(...)`.
6. **Secure List Queries**: `/playerProfiles` list queries strictly require `resource.data.isPublic == true`. `/matchHistory` list queries strictly require `resource.data.userId == request.auth.uid`. `/userPrivate` forbids `list` entirely.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Profile Create**: Creating `/playerProfiles/victimUid` as `attackerUid` with `uid: "victimUid"`.
2. **Shadow Field Injection on Create**: Creating `/playerProfiles/{uid}` with extra field `isAdmin: true`.
3. **Shadow Field Injection on Update**: Updating `/playerProfiles/{uid}` with `affectedKeys` including `role: "admin"`.
4. **Value Poisoning on Update**: Updating `favoriteDeck` to `"invalid_deck"` or a 10KB string.
5. **PII Blanket Read**: Authenticated user B attempting `get` on `/userPrivate/{userA}`.
6. **PII Collection Scrape**: Authenticated user attempting `list` on `/userPrivate`.
7. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a profile or match record.
8. **Client Timestamp Forgery**: Creating a `MatchRecord` with a client-supplied past timestamp instead of `request.time`.
9. **Immutable Field Tampering**: Updating `createdAt` or `uid` on an existing `/playerProfiles/{uid}`.
10. **Match History Tampering**: Updating or deleting an existing `/matchHistory/{matchId}` to erase a loss.
11. **Orphaned Match Record**: Creating `/matchHistory/{matchId}` before `/playerProfiles/{uid}` exists.
12. **Resource Poisoning via Oversized ID / Array**: Creating a document with a 500-char ID or 25-element `achievements` array.
