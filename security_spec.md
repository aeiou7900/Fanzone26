# FanZone26 Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Owner-Isolated Profiles (`/users/{userId}`)**: A user profile document may only be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`. Listing `/users` is strictly denied to prevent user directory scraping.
2. **Identity & Immutability**: `uid` and `createdAt` on `/users/{userId}` are strictly immutable after creation. Every document write enforces `request.time` temporal integrity on `createdAt` (create) and `updatedAt` (create/update).
3. **Master Gate Subcollections (`/users/{userId}/matches/{matchId}`, `/users/{userId}/blocked/{blockedId}`)**: Match history records and blocked fan records can only be created or accessed if the parent `/users/{userId}` document exists, `request.auth.uid == userId`, and `ownerId == request.auth.uid`.
4. **Immutable Safety Audit Trail (`/reports/{reportId}`)**: Authenticated, email-verified users may submit a `SafetyReport` only with `reporterId == request.auth.uid` and `status == 'submitted'`. Reports are strictly immutable (no client updates or deletes) and readable only by the submitting reporter.
5. **Action-Based Updates & Strict Keys**: Every `create` enforces `hasAll` and `hasOnly`. Every `update` invokes `isValidUserProfile(incoming())` first and branches strictly via `affectedKeys().hasOnly(...)` into `profile_settings` or `match_stats`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing on Profile Create**: User A tries to create `/users/userA` with `uid: "userB"`. Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection (Ghost Field)**: User A creates or updates `/users/userA` adding `isAdmin: true`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` tries to create `/users/userA`. Expected: `PERMISSION_DENIED`.
4. **Cross-User Profile Read (PII Isolation)**: User B tries to `get` `/users/userA`. Expected: `PERMISSION_DENIED`.
5. **Directory Scraping (`list /users`)**: Authenticated user calls `list` on `/users`. Expected: `PERMISSION_DENIED`.
6. **Immutable `createdAt` Tampering**: User A updates `/users/userA` attempting to change `createdAt`. Expected: `PERMISSION_DENIED`.
7. **Forged Client Timestamp**: User A creates `/users/userA` with a backdated timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Value Poisoning on Allowed Key**: User A updates `displayName` to a 500-character string or non-string boolean. Expected: `PERMISSION_DENIED`.
9. **Path ID Poisoning**: User A writes to `/users/userA/matches/<200-char-invalid-id!@#>`. Expected: `PERMISSION_DENIED`.
10. **Orphaned Subcollection Write (Master Gate Bypass)**: User C without a `/users/userC` document attempts to create `/users/userC/matches/m1`. Expected: `PERMISSION_DENIED`.
11. **Report State Tampering**: Reporter attempts to create `/reports/r1` with `status: "resolved"` or update an existing report. Expected: `PERMISSION_DENIED`.
12. **Unscoped List Query on Reports**: User B tries to list `/reports` without restricting `reporterId == request.auth.uid`. Expected: `PERMISSION_DENIED`.
