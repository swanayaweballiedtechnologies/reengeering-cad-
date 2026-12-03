# REACH MODA Security Rules Specification

## 1. Data Invariants
- Users cannot self-assign privileged roles (`Super Admin`, `License Manager`, `Institution Admin`, `Teacher / Instructor`, `Enterprise Team Member`) during client-side registration.
- User PII (`email`, `emailVerified`) is isolated in `/users/{userId}/private/{infoId}` and readable only by the document owner or a verified Super Admin.
- Every organization-scoped resource enforces tenant isolation (`organizationId`) and verifies `request.auth.token.email_verified == true`.
- Registered devices under `/licenses/{licenseId}/devices/{deviceId}` verify parent license ownership and enforce immutable `ownerUid`, `licenseId`, and `createdAt` fields.
- Audit log records in `/auditLogs/{logId}` are append-only (`allow update, delete: if false`).
- All server timestamps (`createdAt`, `updatedAt`) are strictly checked against `request.time`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Self-escalation: Creating `/users/{uid}` with `role: "Super Admin"` as a non-admin user -> `PERMISSION_DENIED`.
2. Privilege update: Updating `/users/{uid}` `role` or `status` as the user themselves -> `PERMISSION_DENIED`.
3. Ghost field injection: Creating `/users/{uid}` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
4. Unverified email spoof: Writing with matching admin email when `email_verified: false` -> `PERMISSION_DENIED`.
5. PII cross-read: Reading `/users/{otherUid}/private/info` as another non-admin user -> `PERMISSION_DENIED`.
6. Oversized ID poisoning: Creating `/organizations/{1500-char-id}` -> `PERMISSION_DENIED`.
7. Timestamp spoofing: Creating `/auditLogs/{id}` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
8. Audit tampering: Updating or deleting an existing `/auditLogs/{id}` document -> `PERMISSION_DENIED`.
9. Orphaned device write: Creating `/licenses/nonexistent/devices/dev1` -> `PERMISSION_DENIED`.
10. Cross-tenant device hijack: Creating a device under another user's license -> `PERMISSION_DENIED`.
11. Terminal state mutation: Updating a `revoked` license as a non-admin -> `PERMISSION_DENIED`.
12. Blanket list scraping: Listing `/users` or `/auditLogs` as a standard student/professional -> `PERMISSION_DENIED`.
