import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  BlockedFan,
  blockFan,
  createDefaultUserProfile,
  deleteMatchRecord,
  getUserProfile,
  listBlockedFans,
  listUserMatches,
  MatchRecord,
  ProfileSettingsPatch,
  recordCompletedMatch,
  ReportReason,
  submitSafetyReport,
  unblockFan,
  updateUserProfileSettings,
  UserProfile,
} from '../lib/firestoreService';

export type SignInOutcome = 'success' | 'cancelled' | 'error';

function formatAuthError(err: unknown): { outcome: 'cancelled' | 'error'; message: string | null } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message = err instanceof Error ? err.message : String(err || '');

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/redirect-cancelled-by-user' ||
    code === 'auth/user-cancelled' ||
    message.includes('popup-closed-by-user') ||
    message.includes('cancelled-popup-request')
  ) {
    return { outcome: 'cancelled', message: null };
  }
  if (code === 'auth/popup-blocked') {
    return {
      outcome: 'error',
      message:
        'Your browser blocked the Google sign-in window. Allow popups for this site or open FanZone26 in a full browser tab and try again.',
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      outcome: 'error',
      message:
        'This app domain is not authorized in Firebase Authentication. Add this domain under Firebase Console → Authentication → Settings → Authorized domains.',
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      outcome: 'error',
      message: 'Google sign-in is not enabled in Firebase Authentication for this project.',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      outcome: 'error',
      message: 'Network error while contacting Google sign-in. Check your connection and try again.',
    };
  }
  return {
    outcome: 'error',
    message: message || 'Google sign-in could not be completed. Please try again.',
  };
}

interface AuthContextValue {
  authReady: boolean;
  signingIn: boolean;
  user: User | null;
  profile: UserProfile | null;
  matches: MatchRecord[];
  blockedFans: BlockedFan[];
  loadingData: boolean;
  authError: string | null;
  activeUserId: string;
  activeDisplayName: string;
  activeBlockedIds: string[];
  signInWithGoogle: () => Promise<SignInOutcome>;
  signOutUser: () => Promise<void>;
  updateSettings: (patch: ProfileSettingsPatch) => Promise<void>;
  saveMatch: (entry: Omit<MatchRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  removeMatch: (matchId: string) => Promise<void>;
  addBlockedFan: (target: {
    targetId: string;
    name: string;
    teamId: string;
    reason: string;
  }) => Promise<void>;
  removeBlockedFan: (blockedDocId: string) => Promise<void>;
  fileReport: (input: {
    reportedTargetId: string;
    reportedName: string;
    roomId: string;
    reason: ReportReason;
    details: string;
  }) => Promise<void>;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [blockedFans, setBlockedFans] = useState<BlockedFan[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadAccountData = useCallback(async (firebaseUser: User) => {
    setLoadingData(true);
    try {
      let existing = await getUserProfile(firebaseUser.uid);
      if (!existing) {
        existing = await createDefaultUserProfile(
          firebaseUser.uid,
          firebaseUser.displayName || 'Sports Fan'
        );
      }
      setProfile(existing);

      const [matchList, blockList] = await Promise.all([
        listUserMatches(firebaseUser.uid),
        listBlockedFans(firebaseUser.uid),
      ]);
      setMatches(matchList);
      setBlockedFans(blockList);
    } catch (err) {
      console.error('Failed to load user account data:', err);
      setAuthError('Unable to load your profile data. Please check your connection.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getRedirectResult(auth)
      .then((result) => {
        if (!active || !result?.user) return;
        setUser(result.user);
        setAuthReady(true);
        setSigningIn(false);
        setAuthError(null);
        void loadAccountData(result.user);
      })
      .catch((err) => {
        if (!active) return;
        const parsed = formatAuthError(err);
        if (parsed.message) {
          setAuthError(parsed.message);
        }
        setSigningIn(false);
      });

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthReady(true);
      setSigningIn(false);
      if (firebaseUser) {
        setAuthError(null);
        void loadAccountData(firebaseUser);
      } else {
        setProfile(null);
        setMatches([]);
        setBlockedFans([]);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [loadAccountData]);

  const signInWithGoogle = useCallback(async (): Promise<SignInOutcome> => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      if (credential.user) {
        setUser(credential.user);
        setAuthReady(true);
        void loadAccountData(credential.user);
      }
      setSigningIn(false);
      return 'success';
    } catch (err) {
      setSigningIn(false);
      const parsed = formatAuthError(err);
      if (parsed.message) {
        setAuthError(parsed.message);
      }
      return parsed.outcome;
    }
  }, [loadAccountData]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setMatches([]);
    setBlockedFans([]);
  }, []);

  const updateSettings = useCallback(
    async (patch: ProfileSettingsPatch) => {
      if (!user || !profile) return;
      await updateUserProfileSettings(user.uid, patch);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              ...patch,
            }
          : prev
      );
    },
    [user, profile]
  );

  const saveMatch = useCallback(
    async (entry: Omit<MatchRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!user || !profile) return;
      const saved = await recordCompletedMatch(
        user.uid,
        {
          totalMatches: profile.totalMatches,
          rivalsMet: profile.rivalsMet,
          totalMinutes: profile.totalMinutes,
        },
        entry
      );
      setMatches((prev) => [saved, ...prev].slice(0, 30));
      setProfile((prev) => {
        if (!prev) return prev;
        const addedMinutes = Math.max(1, Math.round(entry.durationSeconds / 60));
        return {
          ...prev,
          totalMatches: prev.totalMatches + 1,
          rivalsMet: prev.rivalsMet + (entry.matchType === 'rival' ? 1 : 0),
          totalMinutes: prev.totalMinutes + addedMinutes,
        };
      });
    },
    [user, profile]
  );

  const removeMatch = useCallback(
    async (matchId: string) => {
      if (!user) return;
      await deleteMatchRecord(user.uid, matchId);
      setMatches((prev) => prev.filter((m) => m.id !== matchId));
    },
    [user]
  );

  const addBlockedFan = useCallback(
    async (target: { targetId: string; name: string; teamId: string; reason: string }) => {
      if (!user) return;
      const record = await blockFan(user.uid, target);
      setBlockedFans((prev) => [record, ...prev.filter((b) => b.id !== record.id)]);
    },
    [user]
  );

  const removeBlockedFan = useCallback(
    async (blockedDocId: string) => {
      if (!user) return;
      await unblockFan(user.uid, blockedDocId);
      setBlockedFans((prev) => prev.filter((b) => b.id !== blockedDocId));
    },
    [user]
  );

  const fileReport = useCallback(
    async (input: {
      reportedTargetId: string;
      reportedName: string;
      roomId: string;
      reason: ReportReason;
      details: string;
    }) => {
      if (!user) return;
      await submitSafetyReport(user.uid, input);
    },
    [user]
  );

  const refreshUserData = useCallback(async () => {
    if (user) {
      await loadAccountData(user);
    }
  }, [user, loadAccountData]);

  const activeUserId = user?.uid || '';
  const activeDisplayName = profile?.displayName || user?.displayName || 'Sports Fan';
  const activeBlockedIds = blockedFans.map((b) => b.blockedTargetId);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        signingIn,
        user,
        profile,
        matches,
        blockedFans,
        loadingData,
        authError,
        activeUserId,
        activeDisplayName,
        activeBlockedIds,
        signInWithGoogle,
        signOutUser,
        updateSettings,
        saveMatch,
        removeMatch,
        addBlockedFan,
        removeBlockedFan,
        fileReport,
        refreshUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
