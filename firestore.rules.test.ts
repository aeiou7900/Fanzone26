/**
 * FanZone26 Firestore Security Rules Verification Specification
 *
 * Documents the 12 "Dirty Dozen" adversarial test cases expected to return
 * PERMISSION_DENIED under the hardened firestore.rules ruleset.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Profile Create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userB', displayName: 'Spoofer' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection (isAdmin)',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { displayName: 'ValidName', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userUnverified',
    auth: { uid: 'userUnverified', email_verified: false },
    payload: { uid: 'userUnverified', displayName: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User Profile Read (PII Isolation)',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Users Collection Directory Scrape',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable createdAt Tampering',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Forged Client Timestamp on Match Create',
    operation: 'create',
    path: '/users/userA/matches/m_fake_ts',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value Poisoning on displayName',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { displayName: 'X'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: '/users/userA/matches/invalid$id!@#',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned Subcollection Write Without Parent Profile',
    operation: 'create',
    path: '/users/userNoProfile/matches/m_orphan',
    auth: { uid: 'userNoProfile', email_verified: true },
    payload: { ownerId: 'userNoProfile' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Safety Report Terminal State Tampering',
    operation: 'create',
    path: '/reports/rep_bad',
    auth: { uid: 'userA', email_verified: true },
    payload: { reporterId: 'userA', status: 'resolved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-User Report List Query',
    operation: 'list',
    path: '/reports',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
