import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { OpponentMode, SportId } from '../data/sports';

// Constants synchronized verbatim with firebase-blueprint.json
export const VALID_SPORTS: SportId[] = [
  'football',
  'cricket',
  'basketball',
  'motorsport',
  'american_football',
  'baseball',
  'kabaddi',
  'ice_hockey',
  'tennis',
  'esports',
];
export const VALID_MODES: OpponentMode[] = ['rival', 'other', 'random'];
export const VALID_REPORT_REASONS = [
  'harassment',
  'inappropriate_video',
  'hate_speech',
  'spam',
  'other',
] as const;
export type ReportReason = (typeof VALID_REPORT_REASONS)[number];

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const TEAM_ID_PATTERN = /^[a-z0-9_-]+$/;
export const COUNTRY_CODE_PATTERN = /^[A-Z]{2,3}$/;
export const COUNTRY_FILTER_PATTERN = /^(WORLDWIDE|[A-Z]{2,3})$/;

export interface UserProfile {
  uid: string;
  displayName: string;
  favoriteSportId: SportId;
  favoriteTeamId: string;
  countryCode: string;
  defaultOpponentMode: OpponentMode;
  defaultCountryFilter: string;
  startWithVideo: boolean;
  startWithAudio: boolean;
  autoSkipOnDisconnect: boolean;
  bio: string;
  totalMatches: number;
  rivalsMet: number;
  totalMinutes: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MatchRecord {
  id: string;
  ownerId: string;
  roomId: string;
  opponentName: string;
  opponentTeamId: string;
  opponentSportId: SportId;
  opponentCountry: string;
  myTeamId: string;
  mySportId: SportId;
  matchType: OpponentMode;
  durationSeconds: number;
  messagesCount: number;
  outcome: 'completed' | 'skipped' | 'reported';
  createdAt?: Timestamp | null;
}

export interface BlockedFan {
  id: string;
  ownerId: string;
  blockedTargetId: string;
  blockedName: string;
  blockedTeamId: string;
  reason: string;
  createdAt?: Timestamp | null;
}

function clampString(value: string, min: number, max: number, fallback: string): string {
  const cleaned = value.trim().slice(0, max);
  if (cleaned.length < min) return fallback.slice(0, max);
  return cleaned;
}

function sanitizeId(value: string, fallback: string, maxLen = 128): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned.length > 0 && ID_PATTERN.test(cleaned) ? cleaned : fallback;
}

function sanitizeTeamId(value: string, fallback = 'real-madrid'): string {
  const cleaned = value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
  return cleaned.length >= 2 && TEAM_ID_PATTERN.test(cleaned) ? cleaned : fallback;
}

function sanitizeCountryCode(value: string, fallback = 'US'): string {
  const upper = value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
  return COUNTRY_CODE_PATTERN.test(upper) ? upper : fallback;
}

function sanitizeCountryFilter(value: string): string {
  const upper = value.toUpperCase().trim();
  return COUNTRY_FILTER_PATTERN.test(upper) ? upper : 'WORLDWIDE';
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createDefaultUserProfile(
  uid: string,
  initialName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const displayName = clampString(initialName || 'Sports Fan', 2, 40, 'Sports Fan');

  const payload = {
    uid,
    displayName,
    favoriteSportId: 'football' as SportId,
    favoriteTeamId: 'real-madrid',
    countryCode: 'US',
    defaultOpponentMode: 'rival' as OpponentMode,
    defaultCountryFilter: 'WORLDWIDE',
    startWithVideo: true,
    startWithAudio: true,
    autoSkipOnDisconnect: false,
    bio: 'Ready to debate matchday tactics and rivalries.',
    totalMatches: 0,
    rivalsMet: 0,
    totalMinutes: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), payload);
    const fresh = await getDoc(doc(db, 'users', uid));
    return (fresh.exists() ? fresh.data() : payload) as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface ProfileSettingsPatch {
  displayName: string;
  favoriteSportId: SportId;
  favoriteTeamId: string;
  countryCode: string;
  defaultOpponentMode: OpponentMode;
  defaultCountryFilter: string;
  startWithVideo: boolean;
  startWithAudio: boolean;
  autoSkipOnDisconnect: boolean;
  bio: string;
}

export async function updateUserProfileSettings(
  uid: string,
  patch: ProfileSettingsPatch
): Promise<void> {
  const path = `users/${uid}`;
  const sanitized = {
    displayName: clampString(patch.displayName, 2, 40, 'Sports Fan'),
    favoriteSportId: VALID_SPORTS.includes(patch.favoriteSportId)
      ? patch.favoriteSportId
      : 'football',
    favoriteTeamId: sanitizeTeamId(patch.favoriteTeamId, 'real-madrid'),
    countryCode: sanitizeCountryCode(patch.countryCode, 'US'),
    defaultOpponentMode: VALID_MODES.includes(patch.defaultOpponentMode)
      ? patch.defaultOpponentMode
      : 'rival',
    defaultCountryFilter: sanitizeCountryFilter(patch.defaultCountryFilter),
    startWithVideo: Boolean(patch.startWithVideo),
    startWithAudio: Boolean(patch.startWithAudio),
    autoSkipOnDisconnect: Boolean(patch.autoSkipOnDisconnect),
    bio: patch.bio.trim().slice(0, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', uid), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordCompletedMatch(
  uid: string,
  currentStats: { totalMatches: number; rivalsMet: number; totalMinutes: number },
  entry: Omit<MatchRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<MatchRecord> {
  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const matchPath = `users/${uid}/matches/${matchId}`;

  const durationSeconds = Math.max(0, Math.min(86400, Math.round(entry.durationSeconds)));
  const messagesCount = Math.max(0, Math.min(10000, Math.round(entry.messagesCount)));
  const matchType: OpponentMode = VALID_MODES.includes(entry.matchType) ? entry.matchType : 'random';

  const recordPayload = {
    ownerId: uid,
    roomId: sanitizeId(entry.roomId, `room-${Date.now()}`, 64),
    opponentName: clampString(entry.opponentName, 1, 40, 'Sports Fan'),
    opponentTeamId: sanitizeTeamId(entry.opponentTeamId, 'barcelona'),
    opponentSportId: VALID_SPORTS.includes(entry.opponentSportId)
      ? entry.opponentSportId
      : 'football',
    opponentCountry: sanitizeCountryCode(entry.opponentCountry, 'US'),
    myTeamId: sanitizeTeamId(entry.myTeamId, 'real-madrid'),
    mySportId: VALID_SPORTS.includes(entry.mySportId) ? entry.mySportId : 'football',
    matchType,
    durationSeconds,
    messagesCount,
    outcome: entry.outcome,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'matches', matchId), recordPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, matchPath);
  }

  const nextTotalMatches = Math.min(1000000, Math.max(0, currentStats.totalMatches + 1));
  const nextRivalsMet = Math.min(
    1000000,
    Math.max(0, currentStats.rivalsMet + (matchType === 'rival' ? 1 : 0))
  );
  const addedMinutes = Math.max(1, Math.round(durationSeconds / 60));
  const nextTotalMinutes = Math.min(10000000, Math.max(0, currentStats.totalMinutes + addedMinutes));

  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      totalMatches: nextTotalMatches,
      rivalsMet: nextRivalsMet,
      totalMinutes: nextTotalMinutes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return {
    id: matchId,
    ...recordPayload,
    createdAt: Timestamp.now(),
  };
}

export async function listUserMatches(uid: string): Promise<MatchRecord[]> {
  const path = `users/${uid}/matches`;
  try {
    const q = query(
      collection(db, 'users', uid, 'matches'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MatchRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteMatchRecord(uid: string, matchId: string): Promise<void> {
  const path = `users/${uid}/matches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listBlockedFans(uid: string): Promise<BlockedFan[]> {
  const path = `users/${uid}/blocked`;
  try {
    const q = query(
      collection(db, 'users', uid, 'blocked'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BlockedFan, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function blockFan(
  uid: string,
  target: { targetId: string; name: string; teamId: string; reason: string }
): Promise<BlockedFan> {
  const safeTargetId = sanitizeId(target.targetId, `peer-${Date.now()}`, 128);
  const blockDocId = sanitizeId(`blk_${safeTargetId}`, `blk_${Date.now()}`, 128);
  const path = `users/${uid}/blocked/${blockDocId}`;

  const payload = {
    ownerId: uid,
    blockedTargetId: safeTargetId,
    blockedName: clampString(target.name, 1, 40, 'Fan'),
    blockedTeamId: sanitizeTeamId(target.teamId, 'real-madrid'),
    reason: clampString(target.reason, 1, 120, 'Blocked during video session'),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'blocked', blockDocId), payload);
    return { id: blockDocId, ...payload, createdAt: Timestamp.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unblockFan(uid: string, blockedDocId: string): Promise<void> {
  const path = `users/${uid}/blocked/${blockedDocId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'blocked', blockedDocId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitSafetyReport(
  uid: string,
  input: {
    reportedTargetId: string;
    reportedName: string;
    roomId: string;
    reason: ReportReason;
    details: string;
  }
): Promise<void> {
  const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `reports/${reportId}`;

  const payload = {
    reporterId: uid,
    reportedTargetId: sanitizeId(input.reportedTargetId, `peer-${Date.now()}`, 128),
    reportedName: clampString(input.reportedName, 1, 40, 'Fan'),
    roomId: sanitizeId(input.roomId, `room-${Date.now()}`, 64),
    reason: VALID_REPORT_REASONS.includes(input.reason) ? input.reason : 'other',
    details: input.details.trim().slice(0, 400),
    status: 'submitted' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reports', reportId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
