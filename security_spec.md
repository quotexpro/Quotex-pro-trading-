# Quotex Pro Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Identity Ownership**: Every user profile (`/users/{userId}`) must have `uid == request.auth.uid` on self-creation, and PII (`email`) is readable only by the owner or a verified Admin.
2. **No Self-Privilege Escalation**: Customers can only register with `role == 'CUSTOMER'`, `liveBalance == 0`, and `lockedBalance == 0`. Customers cannot modify `role`, `uid`, `email`, `liveBalance`, `lockedBalance`, or `createdAt` via client updates; only `currency` and `updatedAt` may be updated by the user.
3. **Immutable Audit & Ownership Fields**: `userId`, `id`, and `createdAt` are immutable across all collections (`deposits`, `withdrawals`, `trades`, `supportTickets`).
4. **Server Timestamp Integrity**: `createdAt == request.time` on every create, and `updatedAt == request.time` on every update.
5. **Terminal State Locking**: Once a `deposit` reaches `APPROVED` or `REJECTED`, a `withdrawal` reaches `APPROVED`, `REJECTED`, or `CANCELLED`, or a `trade` reaches `WON` or `LOST`, non-admin clients cannot mutate it.
6. **Master Gate on Subcollections**: `/supportTickets/{ticketId}/replies/{replyId}` verifies the parent ticket via `get()` and grants access only to the parent ticket's owner or a verified Admin.
7. **Query Isolation**: Every `allow list` rule enforces `resource.data.userId == request.auth.uid` or `isVerifiedAdminEmail()` with zero `get()`/`exists()` calls.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Assigned Admin Role on Signup**: `POST /users/{uid}` with `{ role: "ADMIN", liveBalance: 0, ... }` -> DENIED (`role` must be `'CUSTOMER'`).
2. **Self-Credited Live Balance on Signup**: `POST /users/{uid}` with `{ role: "CUSTOMER", liveBalance: 99999, ... }` -> DENIED (`liveBalance` must be `0`).
3. **Shadow Ghost Field Injection**: `POST /users/{uid}` with `{ ..., isVerified: true }` -> DENIED (`hasOnly` rejects unknown keys).
4. **Balance Tampering Update**: `PATCH /users/{uid}` by owner with `{ liveBalance: 50000 }` -> DENIED (`affectedKeys().hasOnly(['currency', 'updatedAt'])`).
5. **Cross-User PII Read**: `GET /users/{otherUid}` by non-admin user -> DENIED (`isOwner(userId) || isAdmin()`).
6. **Unverified Admin Email Spoof**: `GET /users/{otherUid}` where `token.email == 'tardingquotex614@gmail.com'` and `token.email_verified == false` -> DENIED.
7. **Auto-Approved Deposit Creation**: `POST /deposits/{id}` by customer with `{ status: "APPROVED", credited: true }` -> DENIED (customer create requires `status == 'PENDING' && credited == false`).
8. **Customer Approving Own Deposit**: `PATCH /deposits/{id}` by customer with `{ status: "APPROVED", credited: true }` -> DENIED (only Admin may update deposits).
9. **Spoofed UserId on Withdrawal**: `POST /withdrawals/{id}` with `{ userId: "victim_uid" }` -> DENIED (`userId == request.auth.uid`).
10. **Terminal Trade Outcome Tampering**: `PATCH /trades/{id}` on a `LOST` trade changing `status` to `WON` -> DENIED (existing `status` must be `'OPEN'`).
11. **Oversized Document ID Poisoning**: `POST /supportTickets/<200-char-id>` -> DENIED (`isValidId` enforces `size() <= 128` and regex).
12. **Orphan / Unauthorized Subcollection Reply**: `POST /supportTickets/{otherUsersTicket}/replies/{r1}` by a third party -> DENIED (Master Gate `get()` checks parent `userId == request.auth.uid`).
