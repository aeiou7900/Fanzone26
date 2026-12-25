import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  Globe,
  MessageSquare,
  Shield,
  SkipForward,
  Users,
  Video,
} from 'lucide-react';
import {
  getTeamById,
  MARQUEE_RIVALRIES,
  SPORTS,
  SportId,
} from '../data/sports';
import { LivePresenceStats } from '../hooks/useFanSocket';
import { TeamCrest } from './TeamCrest';
import {
  LiveMatchdayHub,
  LiveMatchFixture,
  MatchesApiResponse,
  resolveTeamForFixtureSide,
} from './LiveMatchdayHub';
import { MatchdayKitLocker } from './MatchdayKitLocker';
import { RivalryCarousel3D } from './RivalryCarousel3D';
import { useAuth } from '../context/AuthContext';

interface LandingPageProps {
  liveStats: LivePresenceStats;
  wsConnected: boolean;
  onStartConnecting: (preset?: { sportId: SportId; teamId: string; leagueName?: string }) => void;
  onOpenAuth: () => void;
  onNavigateDashboard: () => void;
}

const JOURNEY_STEPS = [
  {
    num: '01',
    title: 'Choose your sport',
    description:
      'Pick Football, Cricket, Basketball, Formula 1, NFL, MLB, Kabaddi, NHL, Tennis, or Esports.',
  },
  {
    num: '02',
    title: 'World Cup or Leagues',
    description:
      'Choose between national World Cup tournaments or domestic and global club leagues.',
  },
  {
    num: '03',
    title: 'Select your team or club',
    description:
      'Rep your nation like Argentina or India, or your club like Real Madrid, RCB, or LA Lakers.',
  },
  {
    num: '04',
    title: 'Set opponent & region filters',
    description:
      'Match against direct rivals, any opposing team, or random fans worldwide or by country.',
  },
  {
    num: '05',
    title: 'Debate live & skip anytime',
    description:
      'Go face-to-face over 1-to-1 video with live text chat, instant Next switching, and safety controls.',
  },
];

export function LandingPage({
  liveStats,
  wsConnected,
  onStartConnecting,
  onOpenAuth,
  onNavigateDashboard,
}: LandingPageProps) {
  const { user } = useAuth();
  const [matchesData, setMatchesData] = useState<MatchesApiResponse | null>(null);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesRefreshing, setMatchesRefreshing] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  const fetchLiveMatches = useCallback(async (force = false) => {
    if (force) setMatchesRefreshing(true);
    else setMatchesLoading(true);
    setMatchesError(null);

    try {
      const resp = await fetch(force ? '/api/matches?refresh=1' : '/api/matches');
      if (!resp.ok) throw new Error('Unable to load live matches');
      const json = (await resp.json()) as MatchesApiResponse;
      setMatchesData(json);
    } catch {
      setMatchesError('Could not load live match schedules right now.');
    } finally {
      setMatchesLoading(false);
      setMatchesRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchLiveMatches(false);
    const timer = window.setInterval(() => {
      void fetchLiveMatches(false);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [fetchLiveMatches]);

  // Always prioritize currently live matches (state === 'in'), then upcoming/today fixtures
  const featuredLiveFixtures = useMemo<LiveMatchFixture[]>(() => {
    const all = matchesData?.matches || [];
    if (all.length === 0) return [];
    const live = all.filter((m) => m.state === 'in');
    const upcoming = all.filter((m) => m.state === 'pre');
    const recent = all.filter((m) => m.state === 'post');
    return [...live, ...upcoming, ...recent].slice(0, 5);
  }, [matchesData]);

  const liveMatchCount = useMemo(
    () => (matchesData?.matches || []).filter((m) => m.state === 'in').length,
    [matchesData]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="stadium-spotlight">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Hero Narrative */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 flex flex-col justify-between space-y-8"
            >
              <div className="space-y-6">
                <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                  <span>Sports Social Video Platform</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-[#D4D4D8]">
                    {wsConnected
                      ? `${liveStats.onlineCount} active ${liveStats.onlineCount === 1 ? 'fan' : 'fans'} online`
                      : 'Connecting to live arena'}
                  </span>
                </div>

                <h1 className="font-display text-5xl sm:text-6xl lg:text-[4.25rem] font-extrabold tracking-tight leading-[0.98] text-white [text-wrap:balance]">
                  Connect with your rival. Share your passion face-to-face.
                </h1>

                <p className="text-base sm:text-lg text-[#A1A1AA] max-w-2xl leading-relaxed">
                  FanZone26 pairs fans of opposing sports teams in instant 1-to-1 video calls.
                  Debate the latest fixture with a Barcelona supporter, banter with a CSK fan, or
                  meet die-hard fans worldwide with your verified club profile.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onStartConnecting()}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#EF232A] text-white font-semibold text-sm sm:text-base hover:bg-[#DC2626] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF232A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
                  >
                    Start Connecting
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {user ? (
                    <button
                      type="button"
                      onClick={onNavigateDashboard}
                      className="inline-flex items-center justify-center px-5 py-3.5 rounded-lg bg-[#121216] border border-[#262730] text-sm font-medium text-[#F4F4F5] hover:bg-[#181920] transition-colors whitespace-nowrap shrink-0"
                    >
                      Open Dashboard
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="inline-flex items-center justify-center px-5 py-3.5 rounded-lg bg-[#121216] border border-[#262730] text-sm font-medium text-[#F4F4F5] hover:bg-[#181920] transition-colors whitespace-nowrap shrink-0"
                    >
                      Sign in with Google
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-[#1F2028] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#A1A1AA]">
                <span>1-to-1 WebRTC Video</span>
                <span aria-hidden="true">·</span>
                <span>Team &amp; Rival Filtering</span>
                <span aria-hidden="true">·</span>
                <span>Global &amp; Country Matchmaking</span>
                <span aria-hidden="true">·</span>
                <span>Verified Fan Accounts</span>
              </div>
            </motion.div>

            {/* Right Hero Focal Anchor: Live Rivalry Arena Matchboard */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 flex flex-col bg-[#121216] border border-[#262730] rounded-xl p-6 pitch-grid-bg justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                      Featured Rivalries
                    </h2>
                    <p className="text-xs text-[#A1A1AA]">
                      {liveMatchCount > 0
                        ? 'Live matches happening right now — click to debate'
                        : 'Live & next-up matches — click to jump straight into debate'}
                    </p>
                  </div>
                  {liveMatchCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold text-[#EF232A] shrink-0">
                      <span
                        className="w-2 h-2 rounded-full bg-[#EF232A] animate-pulse"
                        aria-hidden="true"
                      />
                      {liveMatchCount} live now
                    </span>
                  ) : (
                    <span className="font-mono-num text-xs text-[#EF232A] shrink-0">
                      {liveStats.searchingCount} in queue
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#1F2028] border-t border-b border-[#1F2028]">
                  {matchesLoading && featuredLiveFixtures.length === 0 ? (
                    [1, 2, 3, 4, 5].map((n) => (
                      <div key={n} className="py-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-1">
                          <div className="w-12 h-8 rounded-lg bg-[#181920] animate-pulse shrink-0" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-3.5 w-40 rounded bg-[#181920] animate-pulse" />
                            <div className="h-3 w-28 rounded bg-[#181920] animate-pulse" />
                          </div>
                        </div>
                      </div>
                    ))
                  ) : featuredLiveFixtures.length > 0 ? (
                    featuredLiveFixtures.map((fixture) => {
                      const awayTeam = resolveTeamForFixtureSide(
                        fixture.away,
                        fixture.sportId,
                        fixture.leagueName
                      );
                      const homeTeam = resolveTeamForFixtureSide(
                        fixture.home,
                        fixture.sportId,
                        fixture.leagueName
                      );
                      const isLive = fixture.state === 'in';
                      const isFinal = fixture.state === 'post';
                      const kickoffLabel = new Date(fixture.date).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      });

                      return (
                        <button
                          key={fixture.id}
                          type="button"
                          onClick={() =>
                            onStartConnecting({
                              sportId: fixture.sportId,
                              teamId: homeTeam?.id || awayTeam?.id || 'real-madrid',
                              leagueName: fixture.leagueName,
                            })
                          }
                          className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#181920] px-2 -mx-2 rounded-lg transition-colors group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex items-center -space-x-2 shrink-0">
                              <TeamCrest team={awayTeam} size="sm" />
                              <TeamCrest team={homeTeam} size="sm" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-semibold text-white truncate group-hover:text-[#EF232A] transition-colors">
                                  {fixture.away.name} vs {fixture.home.name}
                                </p>
                                {(isLive || isFinal) && (
                                  <span className="font-mono-num text-xs font-bold text-[#F4F4F5] shrink-0">
                                    {fixture.away.score || '0'}–{fixture.home.score || '0'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#A1A1AA] truncate flex items-center gap-1.5">
                                {isLive ? (
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#EF232A]">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full bg-[#EF232A] animate-pulse"
                                      aria-hidden="true"
                                    />
                                    LIVE · {fixture.detail || 'In Play'}
                                  </span>
                                ) : isFinal ? (
                                  <span>{fixture.detail || 'Final'}</span>
                                ) : (
                                  <span className="text-[#F59E0B]">{kickoffLabel}</span>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{fixture.leagueName}</span>
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#71717A] group-hover:text-white shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </button>
                      );
                    })
                  ) : (
                    MARQUEE_RIVALRIES.map((rivalry) => {
                      const teamA = getTeamById(rivalry.teamA);
                      const teamB = getTeamById(rivalry.teamB);
                      return (
                        <button
                          key={`${rivalry.teamA}-${rivalry.teamB}`}
                          type="button"
                          onClick={() =>
                            onStartConnecting({ sportId: rivalry.sportId, teamId: rivalry.teamA })
                          }
                          className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#181920] px-2 -mx-2 rounded-lg transition-colors group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex items-center -space-x-2 shrink-0">
                              <TeamCrest team={teamA} size="sm" />
                              <TeamCrest team={teamB} size="sm" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate group-hover:text-[#EF232A] transition-colors">
                                {rivalry.title}
                              </p>
                              <p className="text-xs text-[#A1A1AA] truncate">{rivalry.subtitle}</p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#71717A] group-hover:text-white shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="pt-5 flex items-center justify-between text-xs text-[#A1A1AA]">
                <span>Pick any sport or custom club inside the arena</span>
                <span className="font-mono-num text-[#D4D4D8]">{SPORTS.length} sports live</span>
              </div>
            </motion.div>
          </div>

          {/* Full-width 4-column Live Arena Telemetry Row */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-[#262730] bg-[#121216] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#1F2028]">
            <div className="p-5">
              <p className="text-xs text-[#A1A1AA]">Active Fans Online</p>
              <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-white">
                {liveStats.onlineCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#A1A1AA]">Fans In Live Calls</p>
              <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-white">
                {liveStats.inCallCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#A1A1AA]">Searching Queue</p>
              <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-white">
                {liveStats.searchingCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#A1A1AA]">Sports &amp; Leagues</p>
              <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-white">
                {SPORTS.length} · {SPORTS.reduce((sum, s) => sum + s.leagues.length, 0)}
              </p>
            </div>
          </div>
        </section>

        {/* Live Ongoing Leagues, Today's Matches & Upcoming Matches */}
        <LiveMatchdayHub
          onLaunchMatch={onStartConnecting}
          matchesData={matchesData}
          loading={matchesLoading}
          refreshing={matchesRefreshing}
          error={matchesError}
          onRefresh={() => void fetchLiveMatches(true)}
        />

        {/* Interactive Matchday Kit Locker (inspired by janustiu.com exhibit box) */}
        <MatchdayKitLocker onLaunchRivalry={onStartConnecting} />

        {/* 3D Rivalry Carousel & League Proof Strip (inspired by codeofsagar.in) */}
        <RivalryCarousel3D onSelectMatchup={onStartConnecting} />

        {/* How It Works Section */}
        <section className="border-t border-[#1F2028] bg-[#0B0B0F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="max-w-2xl space-y-2 mb-10">
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                How FanZone26 works
              </h2>
              <p className="text-sm sm:text-base text-[#A1A1AA]">
                From choosing your sport to stepping into a live 1-to-1 rivalry call in under ten
                seconds.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5">
              {JOURNEY_STEPS.map((step, index) => (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.28,
                    delay: index * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="bg-[#121216] border border-[#262730] hover:border-[#353744] rounded-xl p-6 space-y-3 transition-colors"
                >
                  <span className="font-mono-num text-sm font-semibold text-[#EF232A]">
                    {step.num}.
                  </span>
                  <h3 className="font-display text-2xl font-bold tracking-tight text-white">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#A1A1AA] leading-relaxed">{step.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Essential Features Asymmetric Bento Section */}
        <section className="border-t border-[#1F2028]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div className="space-y-2 max-w-2xl">
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Built for real matchday energy
                </h2>
                <p className="text-sm sm:text-base text-[#A1A1AA]">
                  Every essential tool for fast video matchmaking, safe rivalry debates, and global
                  sports discovery.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartConnecting()}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#EF232A] hover:text-[#FF5A5F] transition-colors whitespace-nowrap shrink-0"
              >
                Launch Match Arena
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
              <div className="md:col-span-3 bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-3">
                <Video className="w-5 h-5 text-[#EF232A]" />
                <h3 className="font-display text-2xl font-bold text-white">
                  Random 1-to-1 Video &amp; Rival Matching
                </h3>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Pair directly with fans of opposing teams over peer-to-peer WebRTC video with
                  instant microphone mute, camera toggle, and one-click Next opponent switching.
                </p>
              </div>

              <div className="md:col-span-3 bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-3">
                <Globe className="w-5 h-5 text-[#F59E0B]" />
                <h3 className="font-display text-2xl font-bold text-white">
                  Global Matching &amp; Country Filters
                </h3>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Meet supporters worldwide or narrow your matchmaking queue to a specific country
                  to find local watch-party energy and regional derbies.
                </p>
              </div>

              <div className="md:col-span-2 bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-3">
                <MessageSquare className="w-5 h-5 text-[#D4D4D8]" />
                <h3 className="font-display text-xl font-bold text-white">Live In-Call Text Chat</h3>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Drop match scores, lineups, debate prompts, and quick reactions alongside your
                  video feed in real time.
                </p>
              </div>

              <div className="md:col-span-2 bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-3">
                <Shield className="w-5 h-5 text-[#D4D4D8]" />
                <h3 className="font-display text-xl font-bold text-white">
                  Report &amp; Block Safety
                </h3>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Immediately end abusive calls, file safety reports, and block fans so matchmaking
                  never pairs you again.
                </p>
              </div>

              <div className="md:col-span-2 bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-3">
                <Users className="w-5 h-5 text-[#D4D4D8]" />
                <h3 className="font-display text-xl font-bold text-white">
                  Verified Club Profiles
                </h3>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Sign in with Google to save your favorite club, review past rivalry matches, and
                  keep your matchmaking defaults synced.
                </p>
              </div>
            </div>

            {/* Supported Sports Strip */}
            <div className="mt-10 pt-8 border-t border-[#1F2028] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {SPORTS.map((sport) => (
                <button
                  key={sport.id}
                  type="button"
                  onClick={() => {
                    const defaultTeams: Record<SportId, string> = {
                      football: 'real-madrid',
                      cricket: 'rcb',
                      basketball: 'lakers',
                      motorsport: 'f1-ferrari',
                      american_football: 'nfl-chiefs',
                      baseball: 'mlb-yankees',
                      kabaddi: 'pkl-patna',
                      ice_hockey: 'nhl-maple-leafs',
                      tennis: 'alcaraz',
                      esports: 't1',
                    };
                    onStartConnecting({ sportId: sport.id, teamId: defaultTeams[sport.id] });
                  }}
                  className="text-left p-4 rounded-xl bg-[#121216] border border-[#262730] hover:border-[#EF232A]/60 transition-colors space-y-1.5 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xl font-bold text-white group-hover:text-[#EF232A] transition-colors">
                      {sport.name}
                    </span>
                    <span className="font-mono-num text-xs text-[#A1A1AA]">
                      {liveStats.bySport[sport.id] ?? 0} live
                    </span>
                  </div>
                  <p className="text-xs text-[#A1A1AA] line-clamp-2">{sport.featuredRivalry}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Quiet Footer */}
        <footer className="border-t border-[#1F2028] bg-[#09090B]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#71717A]">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-md bg-white p-0.5 border border-[#262730] inline-flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/assets/aistudio/back_fif_icon_6b515461.png"
                  alt="FanZone26 logo"
                  className="w-full h-full object-contain"
                />
              </span>
              <span className="font-display text-base font-bold text-[#D4D4D8]">FanZone26</span>
              <span aria-hidden="true">·</span>
              <span>Sports Fan Video Rivalry Platform</span>
            </div>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => onStartConnecting()}
                className="hover:text-white transition-colors"
              >
                Match Arena
              </button>
              <button
                type="button"
                onClick={onNavigateDashboard}
                className="hover:text-white transition-colors"
              >
                Dashboard
              </button>
              <span className="inline-flex items-center gap-1.5">
                <SkipForward className="w-3.5 h-3.5" />
                Respectful banter only
              </span>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
