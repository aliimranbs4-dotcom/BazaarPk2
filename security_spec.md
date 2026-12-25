# BazarPk Security Specification (Payload-First TDD)

## 1. Data Invariants
1. A public `/users/{uid}` document never contains `email`, `phone`, `cnic`, `address`, or `walletBalancePkr`.
2. A private `/users_private/{uid}` document is readable only by its owner (`request.auth.uid == uid`) or a verified admin (`isAdmin()`).
3. Users cannot self-assign `kycStatus: 'verified'`, `role: 'super_admin'`, or modify `walletBalancePkr` directly without admin approval.
4. A listing's `sellerId` must match `request.auth.uid` on create and is immutable on update.
5. An auction bid must belong to an existing live auction, `bidderId == request.auth.uid`, `bidderId != listing.sellerId`, and `amountPkr > currentBidPkr` (or `>= startingBidPkr` for first bid).
6. Orders are visible only to `buyerId`, `sellerId`, or admins; `buyerId`, `sellerId`, `listingId`, and `totalPkr` are immutable after create.
7. Chat threads and messages are accessible only to `buyerId`, `sellerId`, or admins; senders cannot spoof `senderId`.
8. `announcements`, `settings`, and `audit_logs` mutations are restricted exclusively to verified admins.
9. `moderation_incidents` can be created by the authenticated sender (or admins) when a message is blocked, and users can only update `appealStatus` / `appealNote`.
10. Document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and all strings/arrays enforce explicit size limits.
11. All email-based admin checks verify `request.auth.token.email_verified == true`.
12. All `createdAt` / `updatedAt` timestamps on write validate strictly against `request.time`.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **PII Leak Attempt**: Non-owner `GET /users_private/victimUid`.
2. **Self-Verified KYC Escalation**: Owner `UPDATE /users/uid` with `{ kycStatus: 'verified' }`.
3. **Admin Role Spoof**: Attacker `CREATE /admins/attackerUid` with `{ role: 'super_admin', email: 'evil@test.com' }`.
4. **Unverified Admin Email Spoof**: Token `{ email: 'aliimranbs4@gmail.com', email_verified: false }` trying `WRITE /settings/platform`.
5. **Shadow Ghost Field Injection**: Seller `CREATE /listings/abc` with extra field `{ isFeaturedBySystem: true }`.
6. **Self-Bid Fraud**: Seller `CREATE /listings/item1/bids/b1` where `bidderId == sellerId`.
7. **Lower Bid Manipulation**: Buyer `CREATE /listings/item1/bids/b2` with `amountPkr <= currentBidPkr`.
8. **Order Spoofing**: Attacker `GET /orders/order1` where `attackerUid != buyerId && attackerUid != sellerId`.
9. **Chat Impersonation**: Buyer `CREATE /threads/t1/messages/m1` with `senderId: 'otherUser'`.
10. **Wallet Self-Credit**: User `UPDATE /users_private/uid` attempting to set `{ walletBalancePkr: 999999 }`.
11. **Oversized ID Poisoning**: `CREATE /listings/` with 200-char ID containing invalid characters.
12. **Audit Log Deletion**: Even signed-in user attempting `DELETE /audit_logs/log1`.
