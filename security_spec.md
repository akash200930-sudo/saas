# BillFlow AI — Security Specification

## Data Invariants
1. Every client, invoice, member, and subscription document belongs strictly to a parent `/organizations/{orgId}`.
2. User profile documents (`/users/{userId}`) contain PII and are readable/writable solely by the owning `request.auth.uid`.
3. Only organization members verified through `/organizations/{orgId}/members/{uid}` or `ownerId` may read/write organization records.
4. Organization creation locks `planId` to `'free'` on the client SDK; paid subscription records cannot claim verified payment confirmation (`status` restricted to `active_free`, `pending_gateway`, `cancelled`, `failed_demo`).
5. All string fields enforce explicit `size()` caps; `lineItems` capped at 30 entries and `warnings` capped at 15 string entries; no base64 file payloads are stored in Firestore.
6. Immutable ownership and timestamp fields (`id`, `orgId`, `ownerId`, `uploadedBy`, `createdBy`, `createdAt`) cannot be modified on update.
7. Updates enforce `request.resource.data.updatedAt == request.time` and explicit `affectedKeys().hasOnly(...)` allowlists.

## Adversarial Test Cases Blocked
1. Unauthenticated read/write to any collection -> `PERMISSION_DENIED`.
2. Cross-tenant read of `/organizations/orgB/invoices/inv1` by user of `orgA` -> `PERMISSION_DENIED`.
3. Reading another user's `/users/otherUid` profile -> `PERMISSION_DENIED`.
4. Listing `/users` collection -> `PERMISSION_DENIED`.
5. Creating an organization with `planId: "firm"` directly from client -> `PERMISSION_DENIED`.
6. Injecting shadow field `isVerified: true` on invoice update -> `PERMISSION_DENIED`.
7. Setting `uploadedBy` to another UID during invoice creation -> `PERMISSION_DENIED`.
8. Overwriting `orgId` or `createdAt` during client/invoice update -> `PERMISSION_DENIED`.
9. Injecting a 2,000-character document ID -> `PERMISSION_DENIED`.
10. Updating `members/{ownerUid}` to delete the org owner -> `PERMISSION_DENIED`.
11. Mutating an immutable subscription history record -> `PERMISSION_DENIED`.
12. Passing a forged future timestamp in `createdAt` -> `PERMISSION_DENIED`.
