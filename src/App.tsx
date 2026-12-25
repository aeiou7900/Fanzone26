import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppView, TopNav } from './components/TopNav';
import { HeaderSearchModal } from './components/HeaderSearchModal';
import { LandingPage } from './components/LandingPage';
import { MatchConfig, MatchSetupWizard } from './components/MatchSetupWizard';
import { VideoCallRoom } from './components/VideoCallRoom';
import { DashboardPage } from './components/DashboardPage';
import { SettingsPage } from './components/SettingsPage';
import { ActiveMatchInfo, useFanSocket } from './hooks/useFanSocket';
import {
  CompetitionType,
  getTeamById,
  getTeamsBySportAndCompetition,
  SportId,
  TeamInfo,
} from './data/sports';
import { ReportReason } from './lib/firestoreService';

const PENDING_VIEW_STORAGE_KEY = 'fanzone26_pending_view';
const PENDING_CONFIG_STORAGE_KEY = 'fanzone26_pending_config';

const DEFAULT_MATCH_CONFIG: MatchConfig = {
  sportId: 'football',
  competitionType: 'world_cup',
  teamId: 'argentina-fc',
  opponentMode: 'rival',
  countryFilter: 'WORLDWIDE',
  myCountryCode: 'US',
  startWithVideo: true,
  startWithAudio: true,
};

function FanZoneAppShell() {
  const {
    authReady,
    signingIn,
    user,
    profile,
    authError,
    activeUserId,
    activeDisplayName,
    activeBlockedIds,
    signInWithGoogle,
    saveMatch,
    addBlockedFan,
    fileReport,
  } = useAuth();

  const {
    connected,
    peerId,
    stats,
    queueState,
    queueSize,
    activeMatch,
    messages,
    lastDisconnectReason,
    setSignalHandlers,
    updatePresence,
    joinQueue,
    leaveQueue,
    endCall,
    reportAndLeaveCall,
    nextMatch,
    sendChatMessage,
    sendSignal,
  } = useFanSocket();

  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [searchOpen, setSearchOpen] = useState(false);
  const [preferredLeague, setPreferredLeague] = useState<{ name: string; seq: number } | null>(null);
  const wasSignedInRef = useRef(false);

  const [matchConfig, setMatchConfig] = useState<MatchConfig>(DEFAULT_MATCH_CONFIG);
  const isEmbeddedFrame =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  // Global Cmd/Ctrl+K shortcut to open header search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync match config defaults whenever signed-in profile loads or updates
  useEffect(() => {
    if (profile) {
      const savedTeam = getTeamById(profile.favoriteTeamId);
      setMatchConfig({
        sportId: profile.favoriteSportId,
        competitionType: savedTeam?.competitionType || 'league',
        teamId: profile.favoriteTeamId,
        opponentMode: profile.defaultOpponentMode,
        countryFilter: profile.defaultCountryFilter,
        myCountryCode: profile.countryCode,
        startWithVideo: profile.startWithVideo,
        startWithAudio: profile.startWithAudio,
      });
    }
  }, [profile]);

  // Restore destination view and selected matchup after Google redirect sign-in
  useEffect(() => {
    if (!authReady || !user) return;
    wasSignedInRef.current = true;
    try {
      const savedView = sessionStorage.getItem(PENDING_VIEW_STORAGE_KEY) as AppView | null;
      if (savedView && ['arena', 'dashboard', 'settings'].includes(savedView)) {
        sessionStorage.removeItem(PENDING_VIEW_STORAGE_KEY);
        setCurrentView(savedView);
      }
      const savedCfgRaw = sessionStorage.getItem(PENDING_CONFIG_STORAGE_KEY);
      if (savedCfgRaw) {
        sessionStorage.removeItem(PENDING_CONFIG_STORAGE_KEY);
        const parsed = JSON.parse(savedCfgRaw) as Partial<MatchConfig>;
        if (parsed && parsed.sportId && parsed.teamId) {
          setMatchConfig((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {
      // ignore storage access issues
    }
  }, [authReady, user]);

  // Leave active queue/call and return to overview only when a signed-in user signs out
  useEffect(() => {
    if (!authReady) return;
    if (user) {
      wasSignedInRef.current = true;
      return;
    }
    if (wasSignedInRef.current) {
      wasSignedInRef.current = false;
      if (queueState === 'searching') leaveQueue();
      if (queueState === 'matched') endCall();
      if (currentView !== 'landing') {
        setCurrentView('landing');
      }
    }
  }, [authReady, user, queueState, leaveQueue, endCall, currentView]);

  // Share lightweight presence sport/team with live server counter when authenticated
  useEffect(() => {
    if (!connected || !user) return;
    updatePresence({
      userId: activeUserId,
      displayName: activeDisplayName,
      sportId: matchConfig.sportId,
      teamId: matchConfig.teamId,
      countryCode: matchConfig.myCountryCode,
    });
  }, [
    connected,
    user,
    activeUserId,
    activeDisplayName,
    matchConfig.sportId,
    matchConfig.teamId,
    matchConfig.myCountryCode,
    updatePresence,
  ]);

  const buildQueueParams = useCallback(
    (override?: Partial<MatchConfig>) => {
      const effective = { ...matchConfig, ...override };
      return {
        userId: activeUserId,
        displayName: activeDisplayName,
        sportId: effective.sportId,
        teamId: effective.teamId,
        countryCode: effective.myCountryCode,
        opponentMode: effective.opponentMode,
        countryFilter: effective.countryFilter,
        blockedIds: activeBlockedIds,
      };
    },
    [matchConfig, activeUserId, activeDisplayName, activeBlockedIds]
  );

  // Respect autoSkipOnDisconnect when peer leaves unexpectedly
  useEffect(() => {
    const autoSkip = profile?.autoSkipOnDisconnect ?? false;
    if (
      user &&
      autoSkip &&
      currentView === 'arena' &&
      queueState === 'idle' &&
      (lastDisconnectReason === 'skipped' || lastDisconnectReason === 'disconnected')
    ) {
      joinQueue(buildQueueParams());
    }
  }, [
    user,
    profile?.autoSkipOnDisconnect,
    currentView,
    queueState,
    lastDisconnectReason,
    joinQueue,
    buildQueueParams,
  ]);

  const triggerInlineSignIn = useCallback(
    async (targetView?: AppView) => {
      try {
        if (targetView) {
          sessionStorage.setItem(PENDING_VIEW_STORAGE_KEY, targetView);
        }
        sessionStorage.setItem(PENDING_CONFIG_STORAGE_KEY, JSON.stringify(matchConfig));
      } catch {
        // ignore storage errors
      }
      const outcome = await signInWithGoogle();
      if (outcome === 'success') {
        try {
          sessionStorage.removeItem(PENDING_VIEW_STORAGE_KEY);
          sessionStorage.removeItem(PENDING_CONFIG_STORAGE_KEY);
        } catch {
          // ignore
        }
        if (targetView && targetView !== 'landing') {
          setCurrentView(targetView);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (outcome === 'error') {
        setCurrentView(targetView && targetView !== 'landing' ? targetView : 'arena');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [matchConfig, signInWithGoogle]
  );

  const handleNavigate = (view: AppView) => {
    if (view !== 'arena' && queueState !== 'idle') {
      if (queueState === 'searching') leaveQueue();
      if (queueState === 'matched') endCall();
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openArenaOrPromptAuth = useCallback(() => {
    if (queueState === 'searching') leaveQueue();
    if (queueState === 'matched') endCall();
    setCurrentView('arena');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [queueState, leaveQueue, endCall]);

  const handleStartConnecting = (preset?: {
    sportId: SportId;
    teamId: string;
    leagueName?: string;
  }) => {
    if (preset) {
      const presetTeam = getTeamById(preset.teamId);
      const targetLeague =
        preset.leagueName ||
        (presetTeam?.competitionType === 'league' ? presetTeam.league : '');
      setPreferredLeague((prev) =>
        targetLeague ? { name: targetLeague, seq: (prev?.seq ?? 0) + 1 } : null
      );
      setMatchConfig((prev) => ({
        ...prev,
        sportId: preset.sportId,
        competitionType: preset.leagueName
          ? 'league'
          : presetTeam?.competitionType || prev.competitionType,
        teamId: preset.teamId,
      }));
    }
    openArenaOrPromptAuth();
  };

  const handleSearchSelectSport = (sportId: SportId) => {
    const nextTeams = getTeamsBySportAndCompetition(sportId, matchConfig.competitionType);
    setPreferredLeague(null);
    setMatchConfig((prev) => ({
      ...prev,
      sportId,
      teamId: nextTeams[0]?.id || prev.teamId,
    }));
    openArenaOrPromptAuth();
  };

  const handleSearchSelectTeam = (team: TeamInfo) => {
    setPreferredLeague((prev) =>
      team.competitionType === 'league'
        ? { name: team.league, seq: (prev?.seq ?? 0) + 1 }
        : null
    );
    setMatchConfig((prev) => ({
      ...prev,
      sportId: team.sportId,
      competitionType: team.competitionType,
      teamId: team.id,
    }));
    openArenaOrPromptAuth();
  };

  const handleSearchSelectLeague = (input: {
    sportId: SportId;
    competitionType: CompetitionType;
    leagueName: string;
    teamId: string;
  }) => {
    setPreferredLeague((prev) =>
      input.competitionType === 'league'
        ? { name: input.leagueName, seq: (prev?.seq ?? 0) + 1 }
        : null
    );
    setMatchConfig((prev) => ({
      ...prev,
      sportId: input.sportId,
      competitionType: input.competitionType,
      teamId: input.teamId,
    }));
    openArenaOrPromptAuth();
  };

  const handleSearchSelectCountry = (input: {
    countryCode: string;
    action: 'region' | 'team';
    teamId?: string;
    sportId?: SportId;
  }) => {
    if (input.action === 'team' && input.teamId && input.sportId) {
      setPreferredLeague(null);
      setMatchConfig((prev) => ({
        ...prev,
        sportId: input.sportId!,
        competitionType: 'world_cup',
        teamId: input.teamId!,
      }));
    } else {
      setMatchConfig((prev) => ({
        ...prev,
        countryFilter: input.countryCode,
      }));
    }
    openArenaOrPromptAuth();
  };

  const handleStartMatching = () => {
    if (!user) {
      setCurrentView('arena');
      return;
    }
    joinQueue(buildQueueParams());
  };

  const handleRelaxFilter = (patch: Partial<MatchConfig>) => {
    const nextCfg = { ...matchConfig, ...patch };
    setMatchConfig(nextCfg);
    joinQueue(buildQueueParams(patch));
  };

  const handleRecordSessionEnd = useCallback(
    (
      match: ActiveMatchInfo,
      durationSeconds: number,
      messagesCount: number,
      outcome: 'completed' | 'skipped' | 'reported'
    ) => {
      void saveMatch({
        roomId: match.roomId,
        opponentName: match.peer.displayName,
        opponentTeamId: match.peer.teamId,
        opponentSportId: match.peer.sportId,
        opponentCountry: match.peer.countryCode,
        myTeamId: matchConfig.teamId,
        mySportId: matchConfig.sportId,
        matchType: match.matchType,
        durationSeconds,
        messagesCount,
        outcome,
      });
    },
    [saveMatch, matchConfig.teamId, matchConfig.sportId]
  );

  const handleReportAndBlock = async (input: {
    targetId: string;
    name: string;
    teamId: string;
    roomId: string;
    reason: ReportReason;
    details: string;
    alsoBlock: boolean;
  }) => {
    reportAndLeaveCall();
    if (input.alsoBlock) {
      await addBlockedFan({
        targetId: input.targetId,
        name: input.name,
        teamId: input.teamId,
        reason: input.reason,
      });
    }
    await fileReport({
      reportedTargetId: input.targetId,
      reportedName: input.name,
      roomId: input.roomId,
      reason: input.reason,
      details: input.details,
    });
  };

  const isCheckingAuth = !authReady && currentView !== 'landing';
  const requiresAuth = authReady && currentView !== 'landing' && !user;

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex flex-col">
      <TopNav
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenAuth={() => {
          void triggerInlineSignIn();
        }}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <main className="flex-1">
        {currentView === 'landing' && (
          <LandingPage
            liveStats={stats}
            wsConnected={connected}
            onStartConnecting={handleStartConnecting}
            onOpenAuth={() => {
              void triggerInlineSignIn('arena');
            }}
            onNavigateDashboard={() => handleNavigate('dashboard')}
          />
        )}

        {isCheckingAuth && (
          <div className="max-w-lg mx-auto px-4 py-16 sm:py-20">
            <div className="bg-[#121216] border border-[#262730] rounded-xl p-6 sm:p-8 text-center space-y-3">
              <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#262730] border-t-[#EF232A] animate-spin" />
              <p className="text-sm text-[#A1A1AA]">Checking your FanZone26 session...</p>
            </div>
          </div>
        )}

        {requiresAuth && (
          <div className="max-w-lg mx-auto px-4 py-16 sm:py-20">
            <div className="bg-[#121216] border border-[#262730] rounded-xl p-6 sm:p-8 text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-xl bg-white p-1 border border-[#262730] inline-flex items-center justify-center overflow-hidden">
                <img
                  src="/assets/aistudio/back_fif_icon_6b515461.png"
                  alt="FanZone26 logo"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
                  Sign in to FanZone26
                </h1>
                <p className="text-sm text-[#A1A1AA]">
                  Sign in with your Google account to enter the Match Arena, Dashboard, and Settings.
                </p>
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 text-left">
                  {authError}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => void triggerInlineSignIn(currentView)}
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-[#EF232A] text-white text-sm font-semibold hover:bg-[#DC2626] disabled:opacity-60 transition-colors"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.69 4.3-5.27 4.3-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.01.77 3.7 1.44l2.52-2.44C16.77 4.17 14.68 3.25 12.17 3.25 7.21 3.25 3.2 7.26 3.2 12.22s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.03-.13-1.32z"
                    />
                  </svg>
                  {signingIn ? 'Signing in...' : 'Continue with Google'}
                </button>

                {isEmbeddedFrame && typeof window !== 'undefined' && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0E0E12] border border-[#262730] text-xs font-medium text-[#D4D4D8] hover:text-white hover:border-[#353744] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#EF232A]" />
                    Open FanZone26 in full browser tab
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setCurrentView('landing')}
                  className="w-full inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors"
                >
                  Back to Overview
                </button>
              </div>

              <p className="text-xs text-[#A1A1AA] flex items-center justify-center gap-2 pt-1">
                <ShieldCheck className="w-4 h-4 text-[#EF232A] shrink-0" />
                Verified accounts keep 1-to-1 video calls safe and sync your favorite team and stats.
              </p>
            </div>
          </div>
        )}

        {!isCheckingAuth && !requiresAuth && currentView === 'arena' && queueState === 'idle' && (
          <MatchSetupWizard
            config={matchConfig}
            onChangeConfig={setMatchConfig}
            selfPeerId={peerId}
            liveStats={stats}
            wsConnected={connected}
            onStartMatching={handleStartMatching}
            preferredLeague={preferredLeague}
          />
        )}

        {!isCheckingAuth && !requiresAuth && currentView === 'arena' && queueState !== 'idle' && (
          <VideoCallRoom
            mode={queueState}
            config={matchConfig}
            peerId={peerId}
            liveStats={stats}
            queueSize={queueSize}
            activeMatch={activeMatch}
            messages={messages}
            lastDisconnectReason={lastDisconnectReason}
            setSignalHandlers={setSignalHandlers}
            sendSignal={sendSignal}
            onSendChat={sendChatMessage}
            onNextOpponent={() => nextMatch(buildQueueParams())}
            onEndCall={endCall}
            onCancelSearch={leaveQueue}
            onRelaxFilter={handleRelaxFilter}
            onReportAndBlock={handleReportAndBlock}
            onRecordSessionEnd={handleRecordSessionEnd}
          />
        )}

        {!isCheckingAuth && !requiresAuth && currentView === 'dashboard' && (
          <DashboardPage
            liveStats={stats}
            onLaunchMatch={handleStartConnecting}
            onOpenSettings={() => handleNavigate('settings')}
          />
        )}

        {!isCheckingAuth && !requiresAuth && currentView === 'settings' && <SettingsPage />}
      </main>

      <HeaderSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        liveStats={stats}
        currentSportId={matchConfig.sportId}
        onSelectSport={handleSearchSelectSport}
        onSelectTeam={handleSearchSelectTeam}
        onSelectLeague={handleSearchSelectLeague}
        onSelectCountry={handleSearchSelectCountry}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <FanZoneAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
