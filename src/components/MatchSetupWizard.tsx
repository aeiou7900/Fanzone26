import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  Globe,
  Mic,
  MicOff,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import {
  CompetitionType,
  COUNTRIES,
  getCountryByCode,
  getTeamById,
  getTeamsBySportAndCompetition,
  OpponentMode,
  SPORTS,
  SportId,
  TeamInfo,
} from '../data/sports';
import { LivePresenceStats } from '../hooks/useFanSocket';
import { TeamCrest } from './TeamCrest';
import { useAuth } from '../context/AuthContext';

export interface MatchConfig {
  sportId: SportId;
  competitionType: CompetitionType;
  teamId: string;
  opponentMode: OpponentMode;
  countryFilter: string;
  myCountryCode: string;
  startWithVideo: boolean;
  startWithAudio: boolean;
}

interface MatchSetupWizardProps {
  config: MatchConfig;
  onChangeConfig: (next: MatchConfig) => void;
  selfPeerId?: string | null;
  liveStats: LivePresenceStats;
  wsConnected: boolean;
  onStartMatching: () => void;
  preferredLeague?: { name: string; seq: number } | null;
}

const OPPONENT_MODES: Array<{ id: OpponentMode; short: string; title: string; subtitle: string }> = [
  {
    id: 'rival',
    short: 'Rivals',
    title: 'Rival team fans',
    subtitle: 'Direct national or club rivalries only',
  },
  {
    id: 'other',
    short: 'Opposing',
    title: 'Any other team',
    subtitle: 'Opposing supporters in your selected sport',
  },
  {
    id: 'random',
    short: 'Random',
    title: 'Random sports fans',
    subtitle: 'Connect fast with any active fan online',
  },
];

interface LobbyCardItem {
  id: string;
  label: string;
  sublabel: string;
  countryCode: string;
  sportId: SportId;
  teamId: string;
  isLivePeer: boolean;
  statusText: string;
  tall?: boolean;
}

const FEATURED_CLUB_SLOTS: Array<{
  teamId: string;
  countryCode: string;
  tall?: boolean;
}> = [
  { teamId: 'real-madrid', countryCode: 'ES', tall: true },
  { teamId: 'rcb', countryCode: 'IN', tall: false },
  { teamId: 'arsenal', countryCode: 'GB', tall: true },
  { teamId: 'isl-mohun-bagan', countryCode: 'IN', tall: false },
  { teamId: 'argentina-fc', countryCode: 'AR', tall: true },
  { teamId: 'lakers', countryCode: 'US', tall: false },
  { teamId: 'barcelona', countryCode: 'ES', tall: false },
  { teamId: 'csk', countryCode: 'IN', tall: true },
  { teamId: 'f1-ferrari', countryCode: 'IT', tall: false },
  { teamId: 'liverpool', countryCode: 'GB', tall: true },
  { teamId: 'india-cricket', countryCode: 'IN', tall: false },
  { teamId: 'nfl-chiefs', countryCode: 'US', tall: true },
];

const VIDEO_FILTERS = [
  { id: 'normal', label: 'Natural', css: '' },
  { id: 'crisp', label: 'Broadcast', css: 'contrast-110 saturate-115' },
  { id: 'warm', label: 'Floodlight', css: 'brightness-105 contrast-105 saturate-125' },
];

export function MatchSetupWizard({
  config,
  onChangeConfig,
  selfPeerId,
  liveStats,
  wsConnected,
  onStartMatching,
  preferredLeague,
}: MatchSetupWizardProps) {
  const { activeDisplayName } = useAuth();
  const [leagueFilter, setLeagueFilter] = useState<string>(preferredLeague?.name || '');
  const [teamQuery, setTeamQuery] = useState('');
  const [openDrawer, setOpenDrawer] = useState<'team' | 'filters' | null>(null);
  const [filterIdx, setFilterIdx] = useState(0);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);

  const currentSport = SPORTS.find((s) => s.id === config.sportId) || SPORTS[0];

  useEffect(() => {
    if (preferredLeague?.name) {
      setLeagueFilter(preferredLeague.name);
    }
  }, [preferredLeague]);

  // Live lobby camera preview on the left stage card (matching the video chat lobby layout)
  useEffect(() => {
    let mounted = true;

    async function syncPreview() {
      if (!config.startWithVideo) {
        previewStreamRef.current?.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = null;
        }
        return;
      }

      if (previewStreamRef.current) {
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = previewStreamRef.current;
        }
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setPreviewError('Camera preview unavailable in this browser');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = stream;
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
        }
        setPreviewError(null);
      } catch {
        if (!mounted) return;
        setPreviewError('Allow camera access to preview your live video here');
      }
    }

    void syncPreview();

    return () => {
      mounted = false;
    };
  }, [config.startWithVideo]);

  // Release lobby preview stream cleanly on unmount
  useEffect(() => {
    return () => {
      previewStreamRef.current?.getTracks().forEach((t) => t.stop());
      previewStreamRef.current = null;
    };
  }, []);

  const worldCupTeams = useMemo(
    () => getTeamsBySportAndCompetition(config.sportId, 'world_cup'),
    [config.sportId]
  );
  const leagueTeams = useMemo(
    () => getTeamsBySportAndCompetition(config.sportId, 'league'),
    [config.sportId]
  );

  const stageTeams = config.competitionType === 'world_cup' ? worldCupTeams : leagueTeams;
  const selectedTeam = getTeamById(config.teamId) || stageTeams[0];

  const activeLeagueFilter = currentSport.leagues.includes(leagueFilter)
    ? leagueFilter
    : selectedTeam?.sportId === config.sportId &&
        selectedTeam?.competitionType === 'league' &&
        currentSport.leagues.includes(selectedTeam.league)
      ? selectedTeam.league
      : currentSport.leagues[0] || '';

  const filteredTeams = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return stageTeams.filter((team) => {
      const leagueOk =
        config.competitionType === 'world_cup' ||
        !activeLeagueFilter ||
        team.league === activeLeagueFilter ||
        Boolean(team.extraLeagues?.includes(activeLeagueFilter));
      const textOk =
        !q ||
        team.name.toLowerCase().includes(q) ||
        team.shortName.toLowerCase().includes(q) ||
        team.league.toLowerCase().includes(q) ||
        Boolean(team.extraLeagues?.some((l) => l.toLowerCase().includes(q)));
      return leagueOk && textOk;
    });
  }, [stageTeams, config.competitionType, activeLeagueFilter, teamQuery]);

  const rivalPreviewTeams = useMemo(() => {
    if (!selectedTeam) return [];
    return selectedTeam.rivals
      .map((id) => getTeamById(id))
      .filter((t): t is TeamInfo => Boolean(t))
      .slice(0, 3);
  }, [selectedTeam]);

  // Build right-column 3-column mosaic cards from live connected peers + curated team rooms
  const mosaicColumns = useMemo(() => {
    const cards: LobbyCardItem[] = [];
    const seenIds = new Set<string>();

    const livePeers = liveStats.onlinePeers || [];
    for (let i = 0; i < livePeers.length; i++) {
      const p = livePeers[i];
      if (selfPeerId && p.peerId === selfPeerId) continue;
      const t = getTeamById(p.teamId);
      if (!t) continue;
      cards.push({
        id: `peer-${p.peerId}`,
        label: p.displayName,
        sublabel: t.name,
        countryCode: p.countryCode || 'US',
        sportId: p.sportId,
        teamId: t.id,
        isLivePeer: true,
        statusText: p.status === 'searching' ? 'MATCHING' : 'ONLINE',
        tall: i % 3 === 0,
      });
      seenIds.add(t.id);
    }

    for (const slot of FEATURED_CLUB_SLOTS) {
      if (cards.length >= 12) break;
      const t = getTeamById(slot.teamId);
      if (!t) continue;
      const sportCount = liveStats.bySport[t.sportId] ?? 0;
      cards.push({
        id: `club-${t.id}`,
        label: t.name,
        sublabel: t.league,
        countryCode: slot.countryCode,
        sportId: t.sportId,
        teamId: t.id,
        isLivePeer: sportCount > 0 || !seenIds.has(t.id),
        statusText: sportCount > 0 ? `${sportCount} LIVE` : 'READY',
        tall: slot.tall,
      });
    }

    const cols: [LobbyCardItem[], LobbyCardItem[], LobbyCardItem[]] = [[], [], []];
    cards.forEach((item, idx) => {
      cols[idx % 3].push(item);
    });
    return cols;
  }, [liveStats.onlinePeers, liveStats.bySport]);

  const handleSelectSport = (sportId: SportId) => {
    const nextSport = SPORTS.find((s) => s.id === sportId);
    const nextStageTeams = getTeamsBySportAndCompetition(sportId, config.competitionType);
    setLeagueFilter(nextSport?.leagues[0] || '');
    setTeamQuery('');
    onChangeConfig({
      ...config,
      sportId,
      teamId: nextStageTeams[0]?.id || config.teamId,
    });
  };

  const handleSelectCompetition = (competitionType: CompetitionType) => {
    const nextStageTeams = getTeamsBySportAndCompetition(config.sportId, competitionType);
    setLeagueFilter(currentSport.leagues[0] || '');
    setTeamQuery('');
    onChangeConfig({
      ...config,
      competitionType,
      teamId: nextStageTeams[0]?.id || config.teamId,
    });
  };

  const handleSelectMosaicCard = (card: LobbyCardItem) => {
    const targetTeam = getTeamById(card.teamId);
    if (!targetTeam) return;
    setOpenDrawer(null);
    onChangeConfig({
      ...config,
      sportId: targetTeam.sportId,
      competitionType: targetTeam.competitionType,
      teamId: targetTeam.id,
    });
  };

  const handleStartClick = () => {
    previewStreamRef.current?.getTracks().forEach((t) => t.stop());
    previewStreamRef.current = null;
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
    onStartMatching();
  };

  const myCountry = getCountryByCode(config.myCountryCode);
  const filterCountry = getCountryByCode(config.countryFilter);
  const activeFilterObj = VIDEO_FILTERS[filterIdx];
  const currentModeMeta =
    OPPONENT_MODES.find((m) => m.id === config.opponentMode) || OPPONENT_MODES[0];

  const hasLiveVideo = config.startWithVideo && !previewError;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT STAGE: Large Interactive Video Stage + Bottom Floating Control Dock */}
        <section className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#121216] border border-[#262730] min-h-[540px] lg:h-[calc(100vh-104px)] flex flex-col justify-between">
          {/* Webcam Video Layer */}
          <video
            ref={previewVideoRef}
            autoPlay
            muted
            playsInline
            className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] transition-opacity duration-300 ${
              activeFilterObj.css
            } ${hasLiveVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          />

          {/* Atmospheric Watermark Backdrop when Camera Off / Awaiting Permission */}
          {!hasLiveVideo && (
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(239,35,42,0.12),rgba(12,12,16,0.96)_70%)] flex flex-col items-center justify-center px-6 text-center select-none pointer-events-none">
              <div className="flex items-center gap-3 opacity-30 mb-4">
                <div className="w-12 h-12 rounded-xl bg-white p-1.5 overflow-hidden">
                  <img
                    src="/assets/aistudio/back_fif_icon_6b515461.png"
                    alt=""
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-white">
                  FanZone26
                </span>
              </div>

              <div className="inline-flex items-center gap-2 text-sm sm:text-base font-medium text-[#F4F4F5]">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    wsConnected ? 'bg-[#22C55E] animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span className="font-mono-num">
                  {wsConnected
                    ? `${liveStats.onlineCount} ${
                        liveStats.onlineCount === 1 ? 'fan is' : 'fans are'
                      } matching now!`
                    : 'Connecting to live arena...'}
                </span>
              </div>

              <p className="mt-2 text-xs text-[#A1A1AA] max-w-sm">
                {!config.startWithVideo
                  ? 'Your camera is off. You can still match or turn your camera back on.'
                  : previewError || 'Enable camera access or click Start Video Chat below.'}
              </p>
            </div>
          )}

          {/* Top & Bottom subtle legibility gradients */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/65 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

          {/* TOP OVERLAY CONTROLS: Camera, Mic, Lighting Filter & Selected Identity */}
          <div className="relative z-20 p-4 flex items-start justify-between gap-3">
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ ...config, startWithVideo: !config.startWithVideo })
                }
                aria-label={config.startWithVideo ? 'Turn camera off' : 'Turn camera on'}
                title={config.startWithVideo ? 'Turn camera off' : 'Turn camera on'}
                className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                  config.startWithVideo
                    ? 'bg-[#09090B]/70 border-white/15 text-white hover:bg-[#181920]'
                    : 'bg-[#EF232A] border-[#EF232A] text-white'
                }`}
              >
                {config.startWithVideo ? (
                  <Video className="w-4 h-4" />
                ) : (
                  <VideoOff className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ ...config, startWithAudio: !config.startWithAudio })
                }
                aria-label={config.startWithAudio ? 'Mute microphone' : 'Unmute microphone'}
                title={config.startWithAudio ? 'Mute microphone' : 'Unmute microphone'}
                className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                  config.startWithAudio
                    ? 'bg-[#09090B]/70 border-white/15 text-white hover:bg-[#181920]'
                    : 'bg-[#EF232A] border-[#EF232A] text-white'
                }`}
              >
                {config.startWithAudio ? (
                  <Mic className="w-4 h-4" />
                ) : (
                  <MicOff className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setFilterIdx((prev) => (prev + 1) % VIDEO_FILTERS.length)}
                aria-label={`Cycle camera look (${activeFilterObj.label})`}
                title={`Camera tone: ${activeFilterObj.label}`}
                className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                  filterIdx > 0
                    ? 'bg-[#231215]/90 border-[#EF232A]/70 text-[#FF6B70]'
                    : 'bg-[#09090B]/70 border-white/15 text-white hover:bg-[#181920]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Live Identity Chip */}
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#09090B]/75 backdrop-blur-md border border-white/15">
              <TeamCrest team={selectedTeam} size="xs" />
              <div className="text-left leading-tight">
                <p className="text-xs font-semibold text-white truncate max-w-[140px]">
                  {activeDisplayName}
                </p>
                <p className="text-[11px] text-[#D4D4D8] truncate max-w-[160px]">
                  {selectedTeam?.name} · {myCountry.flag}
                </p>
              </div>
            </div>
          </div>

          {/* BOTTOM INTERACTIVE DOCK + POPOVERS */}
          <div className="relative z-30 p-4">
            {/* Popover 1: Sport, League & Team Selector */}
            {openDrawer === 'team' && (
              <div className="mb-3 rounded-2xl bg-[#121216]/95 backdrop-blur-xl border border-[#262730] shadow-2xl p-4 space-y-4 max-h-[380px] overflow-y-auto">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Select Sport &amp; Club
                    </h2>
                    <p className="text-xs text-[#A1A1AA]">
                      {currentSport.name} ·{' '}
                      {config.competitionType === 'world_cup' ? 'World Cup' : activeLeagueFilter}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenDrawer(null)}
                    aria-label="Close selector"
                    className="w-8 h-8 rounded-full bg-[#181920] border border-[#262730] inline-flex items-center justify-center text-[#A1A1AA] hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Sport Switcher */}
                <div className="flex flex-wrap gap-1.5">
                  {SPORTS.map((sport) => {
                    const active = config.sportId === sport.id;
                    return (
                      <button
                        key={sport.id}
                        type="button"
                        onClick={() => handleSelectSport(sport.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#EF232A] text-white'
                            : 'bg-[#181920] border border-[#262730] text-[#D4D4D8] hover:text-white'
                        }`}
                      >
                        {sport.name}
                      </button>
                    );
                  })}
                </div>

                {/* World Cup vs Leagues Toggle */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectCompetition('world_cup')}
                    className={`px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                      config.competitionType === 'world_cup'
                        ? 'bg-[#231215] border-[#EF232A] text-white'
                        : 'bg-[#0E0E12] border-[#262730] text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
                      World Cup
                    </span>
                    <span className="font-mono-num">{worldCupTeams.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectCompetition('league')}
                    className={`px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                      config.competitionType === 'league'
                        ? 'bg-[#231215] border-[#EF232A] text-white'
                        : 'bg-[#0E0E12] border-[#262730] text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#EF232A]" />
                      Leagues
                    </span>
                    <span className="font-mono-num">{leagueTeams.length}</span>
                  </button>
                </div>

                {/* League Tabs */}
                {config.competitionType === 'league' && currentSport.leagues.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentSport.leagues.map((league) => {
                      const active =
                        currentSport.leagues.length === 1 || activeLeagueFilter === league;
                      return (
                        <button
                          key={league}
                          type="button"
                          onClick={() => setLeagueFilter(league)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-white text-[#09090B]'
                              : 'bg-[#181920] border border-[#262730] text-[#A1A1AA] hover:text-white'
                          }`}
                        >
                          {league}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Team Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={teamQuery}
                    onChange={(e) => setTeamQuery(e.target.value)}
                    placeholder={`Search ${currentSport.name.toLowerCase()} teams...`}
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#09090B] border border-[#262730] text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#EF232A]"
                  />
                </div>

                {/* Compact Team Picker Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredTeams.map((team) => {
                    const selected = team.id === selectedTeam?.id;
                    return (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() => {
                          onChangeConfig({ ...config, teamId: team.id });
                          setOpenDrawer(null);
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                          selected
                            ? 'bg-[#231215] border-[#EF232A]'
                            : 'bg-[#0E0E12] border-[#262730] hover:border-[#353744]'
                        }`}
                      >
                        <TeamCrest team={team} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{team.name}</p>
                          <p className="text-[11px] text-[#A1A1AA] truncate">{team.league}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Popover 2: Opponent Mode & Region Filter */}
            {openDrawer === 'filters' && (
              <div className="mb-3 rounded-2xl bg-[#121216]/95 backdrop-blur-xl border border-[#262730] shadow-2xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Swords className="w-4 h-4 text-[#EF232A]" />
                    <h2 className="font-display text-lg font-bold text-white">
                      Opponent &amp; Region
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenDrawer(null)}
                    aria-label="Close filters"
                    className="w-8 h-8 rounded-full bg-[#181920] border border-[#262730] inline-flex items-center justify-center text-[#A1A1AA] hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {OPPONENT_MODES.map((mode) => {
                    const active = config.opponentMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, opponentMode: mode.id })}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[#231215] border-[#EF232A] text-white'
                            : 'bg-[#0E0E12] border-[#262730] text-[#D4D4D8] hover:border-[#353744]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{mode.title}</p>
                        <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
                          {mode.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#D4D4D8] flex items-center gap-1">
                      <Globe className="w-3 h-3 text-[#F59E0B]" />
                      Matchmaking Country
                    </span>
                    <select
                      value={config.countryFilter}
                      onChange={(e) => onChangeConfig({ ...config, countryFilter: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#262730] text-xs text-white focus:outline-none focus:border-[#EF232A]"
                    >
                      <option value="WORLDWIDE">🌐 Worldwide (Global Matching)</option>
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#D4D4D8]">
                      Your Country Flag
                    </span>
                    <select
                      value={config.myCountryCode}
                      onChange={(e) => onChangeConfig({ ...config, myCountryCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#262730] text-xs text-white focus:outline-none focus:border-[#EF232A]"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}

            {/* Floating Bottom Action Pills (Exact Azar-style silhouette) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setOpenDrawer((prev) => (prev === 'team' ? null : 'team'))}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full backdrop-blur-md border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    openDrawer === 'team'
                      ? 'bg-[#231215] border-[#EF232A] text-white'
                      : 'bg-[#181920]/90 border-white/15 text-white hover:bg-[#22232D]'
                  }`}
                >
                  <TeamCrest team={selectedTeam} size="xs" />
                  <span>{selectedTeam?.shortName || currentSport.name}</span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 text-[#A1A1AA] transition-transform ${
                      openDrawer === 'team' ? 'rotate-180 text-white' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setOpenDrawer((prev) => (prev === 'filters' ? null : 'filters'))}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full backdrop-blur-md border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    openDrawer === 'filters'
                      ? 'bg-[#231215] border-[#EF232A] text-white'
                      : 'bg-[#181920]/90 border-white/15 text-white hover:bg-[#22232D]'
                  }`}
                >
                  <span>
                    {config.countryFilter === 'WORLDWIDE' ? '🌐' : filterCountry.flag}
                  </span>
                  <span>
                    {currentModeMeta.short} ·{' '}
                    {config.countryFilter === 'WORLDWIDE' ? 'Country' : filterCountry.code}
                  </span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 text-[#A1A1AA] transition-transform ${
                      openDrawer === 'filters' ? 'rotate-180 text-white' : ''
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={handleStartClick}
                disabled={!wsConnected}
                className="ml-auto inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#EF232A] hover:bg-[#DC2626] text-white text-sm font-semibold shadow-lg shadow-[#EF232A]/25 disabled:opacity-50 transition-all whitespace-nowrap"
              >
                <span className="flex items-center -space-x-2">
                  <span className="w-6 h-6 rounded-full bg-[#09090B] text-white inline-flex items-center justify-center ring-2 ring-[#EF232A] z-30">
                    <Video className="w-3 h-3" />
                  </span>
                  {rivalPreviewTeams.slice(0, 2).map((rival) => (
                    <span
                      key={rival.id}
                      className="rounded-full ring-2 ring-[#EF232A] overflow-hidden"
                    >
                      <TeamCrest team={rival} size="xs" />
                    </span>
                  ))}
                </span>
                <span>{wsConnected ? 'Start Video Chat' : 'Connecting...'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: 3-Column Live Fan & Club Discovery Masonry Grid */}
        <section
          aria-label="Active fans and clubs matching now"
          className="lg:col-span-6 lg:h-[calc(100vh-104px)] lg:overflow-y-auto pr-0.5"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {mosaicColumns.map((col, colIndex) => (
              <div
                key={`col-${colIndex}`}
                className={`flex flex-col gap-3 ${colIndex === 2 ? 'col-span-2 sm:col-span-1' : ''}`}
              >
                {col.map((card) => {
                  const team = getTeamById(card.teamId);
                  const country = getCountryByCode(card.countryCode);
                  const isSelected = config.teamId === card.teamId;
                  const primaryHex = team?.primaryColor || '#EF232A';
                  const secondaryHex = team?.secondaryColor || '#181920';

                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleSelectMosaicCard(card)}
                      style={{
                        background: `linear-gradient(155deg, ${primaryHex}3D 0%, #121216 58%, ${secondaryHex}29 100%)`,
                      }}
                      className={`group relative w-full rounded-2xl overflow-hidden border text-left transition-all ${
                        card.tall ? 'min-h-[235px]' : 'min-h-[185px]'
                      } ${
                        isSelected
                          ? 'border-[#EF232A] ring-2 ring-[#EF232A]/40'
                          : 'border-[#262730] hover:border-[#353744]'
                      }`}
                    >
                      {/* Watermark Jersey Crest Backdrop */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-20 group-hover:opacity-30 group-hover:scale-105 transition-all duration-300 pointer-events-none">
                        <TeamCrest team={team} size="xl" />
                      </div>

                      {/* Dark Bottom Scrim */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

                      {/* Top Status Tag + Active Crest */}
                      <div className="relative z-10 p-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/70 backdrop-blur-sm text-[10px] font-semibold tracking-wide text-white">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              card.isLivePeer ? 'bg-[#22C55E]' : 'bg-[#EF232A]'
                            }`}
                          />
                          {card.statusText}
                        </span>
                        <TeamCrest team={team} size="xs" />
                      </div>

                      {/* Bottom Identity Label (Matches Flag + Name style) */}
                      <div className="absolute inset-x-0 bottom-0 z-10 p-3 space-y-0.5">
                        <p className="text-xs sm:text-sm font-bold text-white truncate flex items-center gap-1.5">
                          <span className="shrink-0">{country.flag}</span>
                          <span className="truncate">{card.label}</span>
                        </p>
                        <p className="text-[11px] text-[#D4D4D8] truncate">{card.sublabel}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
