import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, RefreshCw, Tv } from 'lucide-react';
import { SportId, TEAMS, TeamInfo } from '../data/sports';
import { TeamCrest } from './TeamCrest';

export interface LiveMatchSide {
  name: string;
  shortName: string;
  score: string;
  color: string;
}

export interface LiveMatchFixture {
  id: string;
  sportId: SportId;
  leagueName: string;
  seasonDisplay: string;
  name: string;
  shortName: string;
  date: string;
  state: 'pre' | 'in' | 'post';
  detail: string;
  venue: string;
  home: LiveMatchSide;
  away: LiveMatchSide;
}

export interface OngoingLeagueSummary {
  leagueName: string;
  sportId: SportId;
  seasonDisplay: string;
  liveCount: number;
  todayCount: number;
  upcomingCount: number;
}

export interface MatchesApiResponse {
  updatedAt: number;
  ongoingLeagues: OngoingLeagueSummary[];
  matches: LiveMatchFixture[];
}

interface LiveMatchdayHubProps {
  onLaunchMatch: (preset: { sportId: SportId; teamId: string; leagueName?: string }) => void;
  matchesData?: MatchesApiResponse | null;
  loading?: boolean;
  refreshing?: boolean;
  error?: string | null;
  onRefresh?: () => void;
}

function isSameLocalDay(isoDate: string): boolean {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function formatKickoffTime(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatUpcomingDateTime(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function resolveTeamForFixtureSide(
  side: LiveMatchSide,
  sportId: SportId,
  leagueName: string
): TeamInfo | undefined {
  const leagueTeams = TEAMS.filter(
    (t) =>
      t.sportId === sportId &&
      (t.league === leagueName || Boolean(t.extraLeagues?.includes(leagueName)))
  );
  const pool = leagueTeams.length > 0 ? leagueTeams : TEAMS.filter((t) => t.sportId === sportId);

  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const targetName = norm(side.name);
  const targetShort = norm(side.shortName);

  const exact = pool.find(
    (t) =>
      norm(t.name) === targetName ||
      norm(t.shortName) === targetShort ||
      norm(t.name).includes(targetName) ||
      targetName.includes(norm(t.name))
  );
  if (exact) return exact;

  // Fallback word match (e.g. "Spurs" -> "San Antonio Spurs", "Patriots" -> "New England Patriots")
  const words = side.name
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3 && w !== 'club' && w !== 'united' && w !== 'city');
  const wordHit = pool.find((t) => words.some((w) => t.name.toLowerCase().includes(w)));
  return wordHit || pool[0];
}

export function LiveMatchdayHub({
  onLaunchMatch,
  matchesData,
  loading: externalLoading,
  refreshing: externalRefreshing,
  error: externalError,
  onRefresh,
}: LiveMatchdayHubProps) {
  const isControlled = matchesData !== undefined || externalLoading !== undefined || onRefresh !== undefined;

  const [internalData, setInternalData] = useState<MatchesApiResponse | null>(null);
  const [internalLoading, setInternalLoading] = useState(!isControlled);
  const [internalRefreshing, setInternalRefreshing] = useState(false);
  const [internalError, setInternalError] = useState<string | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [scheduleScope, setScheduleScope] = useState<'all' | 'today' | 'upcoming'>('all');

  const fetchMatches = useCallback(async (force = false) => {
    if (isControlled && onRefresh) {
      onRefresh();
      return;
    }
    if (force) setInternalRefreshing(true);
    else setInternalLoading(true);
    setInternalError(null);

    try {
      const resp = await fetch(force ? '/api/matches?refresh=1' : '/api/matches');
      if (!resp.ok) throw new Error('Unable to load live schedules');
      const json = (await resp.json()) as MatchesApiResponse;
      setInternalData(json);
    } catch {
      setInternalError('Could not load live match schedules right now.');
    } finally {
      setInternalLoading(false);
      setInternalRefreshing(false);
    }
  }, [isControlled, onRefresh]);

  useEffect(() => {
    if (!isControlled) {
      void fetchMatches(false);
    }
  }, [isControlled, fetchMatches]);

  const data = isControlled ? matchesData ?? null : internalData;
  const loading = isControlled ? Boolean(externalLoading) : internalLoading;
  const refreshing = isControlled ? Boolean(externalRefreshing) : internalRefreshing;
  const error = isControlled ? externalError ?? null : internalError;

  const matches = data?.matches || [];
  const ongoingLeagues = data?.ongoingLeagues || [];

  const filteredMatches = useMemo(() => {
    return matches.filter(
      (m) => selectedLeague === 'ALL' || m.leagueName === selectedLeague
    );
  }, [matches, selectedLeague]);

  const todayMatches = useMemo(() => {
    return filteredMatches.filter(
      (m) => m.state === 'in' || isSameLocalDay(m.date)
    );
  }, [filteredMatches]);

  const upcomingMatches = useMemo(() => {
    return filteredMatches.filter(
      (m) => m.state === 'pre' && !isSameLocalDay(m.date)
    );
  }, [filteredMatches]);

  const showToday = scheduleScope === 'all' || scheduleScope === 'today';
  const showUpcoming = scheduleScope === 'all' || scheduleScope === 'upcoming';

  const visibleToday =
    selectedLeague === 'ALL' && scheduleScope === 'all'
      ? todayMatches.slice(0, 8)
      : todayMatches;
  const visibleUpcoming =
    selectedLeague === 'ALL' && scheduleScope === 'all'
      ? upcomingMatches.slice(0, 8)
      : upcomingMatches;

  const renderMatchCard = (fixture: LiveMatchFixture) => {
    const homeTeam = resolveTeamForFixtureSide(fixture.home, fixture.sportId, fixture.leagueName);
    const awayTeam = resolveTeamForFixtureSide(fixture.away, fixture.sportId, fixture.leagueName);
    const isLive = fixture.state === 'in';
    const isFinal = fixture.state === 'post';
    const showScore = isLive || isFinal;

    return (
      <div
        key={fixture.id}
        className={`rounded-xl border p-4 space-y-3.5 transition-colors ${
          isLive
            ? 'bg-[#1D1114] border-[#EF232A]/60'
            : 'bg-[#121216] border-[#262730] hover:border-[#353744]'
        }`}
      >
        {/* Top Metadata Line (Zero-pill clean text) */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-[#A1A1AA] truncate">{fixture.leagueName}</span>
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 font-mono-num font-semibold text-[#EF232A] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#EF232A] animate-pulse" aria-hidden="true" />
              LIVE · {fixture.detail || 'In Play'}
            </span>
          ) : isFinal ? (
            <span className="font-mono-num text-[#A1A1AA] shrink-0">
              {fixture.detail || 'Final'} · {formatKickoffTime(fixture.date)}
            </span>
          ) : (
            <span className="font-mono-num text-[#F59E0B] shrink-0">
              {isSameLocalDay(fixture.date)
                ? `Today · ${formatKickoffTime(fixture.date)}`
                : formatUpcomingDateTime(fixture.date)}
            </span>
          )}
        </div>

        {/* Competitors & Scores */}
        <div className="space-y-2.5 border-t border-b border-[#1F2028] py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamCrest team={awayTeam} size="xs" />
              <span className="text-sm font-semibold text-white truncate">
                {fixture.away.name}
              </span>
            </div>
            <span className="font-mono-num text-sm font-bold text-white shrink-0">
              {showScore ? fixture.away.score || '0' : fixture.away.shortName}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamCrest team={homeTeam} size="xs" />
              <span className="text-sm font-semibold text-white truncate">
                {fixture.home.name}
              </span>
            </div>
            <span className="font-mono-num text-sm font-bold text-white shrink-0">
              {showScore ? fixture.home.score || '0' : fixture.home.shortName}
            </span>
          </div>
        </div>

        {/* Venue & One-Click Debate Launchers */}
        <div className="space-y-2.5">
          {fixture.venue && (
            <p className="text-[11px] text-[#71717A] truncate">{fixture.venue}</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (awayTeam) {
                  onLaunchMatch({
                    sportId: fixture.sportId,
                    teamId: awayTeam.id,
                    leagueName: fixture.leagueName,
                  });
                }
              }}
              className="px-2.5 py-2 rounded-lg bg-[#0E0E12] border border-[#262730] hover:border-[#EF232A] text-xs font-medium text-[#D4D4D8] hover:text-white transition-colors truncate"
            >
              Debate {fixture.away.shortName}
            </button>
            <button
              type="button"
              onClick={() => {
                if (homeTeam) {
                  onLaunchMatch({
                    sportId: fixture.sportId,
                    teamId: homeTeam.id,
                    leagueName: fixture.leagueName,
                  });
                }
              }}
              className="px-2.5 py-2 rounded-lg bg-[#231215] border border-[#EF232A]/45 hover:border-[#EF232A] text-xs font-medium text-[#FF6B70] hover:text-white transition-colors truncate"
            >
              Debate {fixture.home.shortName}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="border-t border-[#1F2028] bg-[#0B0B0F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Ongoing Leagues · Matches Today &amp; Upcoming
            </h2>
            <p className="text-sm sm:text-base text-[#A1A1AA]">
              Live and upcoming fixtures across active leagues right now. Pick either side on a
              match card to enter a 1-to-1 fan debate.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {data?.updatedAt && (
              <span className="font-mono-num text-xs text-[#71717A]">
                Updated {new Date(data.updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              onClick={() => void fetchMatches(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#121216] border border-[#262730] hover:border-[#353744] text-xs font-medium text-[#D4D4D8] hover:text-white transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh Scores'}
            </button>
          </div>
        </div>

        {/* Ongoing League Filter Tabs + Schedule Scope Controls */}
        {!loading && !error && ongoingLeagues.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Schedule Scope Segmented Buttons */}
              <div className="inline-flex items-center gap-1 p-1 bg-[#121216] border border-[#262730] rounded-lg self-start">
                {(
                  [
                    { id: 'all', label: `All Ongoing (${filteredMatches.length})` },
                    { id: 'today', label: `Today (${todayMatches.length})` },
                    { id: 'upcoming', label: `Upcoming (${upcomingMatches.length})` },
                  ] as const
                ).map((tab) => {
                  const active = scheduleScope === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setScheduleScope(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#EF232A] text-white'
                          : 'text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <span className="text-xs text-[#A1A1AA]">
                {ongoingLeagues.length} ongoing{' '}
                {ongoingLeagues.length === 1 ? 'league' : 'leagues'} with active fixtures
              </span>
            </div>

            {/* Ongoing Leagues Filter Row */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedLeague('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedLeague === 'ALL'
                    ? 'bg-[#EF232A] text-white'
                    : 'bg-[#121216] border border-[#262730] text-[#A1A1AA] hover:text-white'
                }`}
              >
                All Ongoing Leagues ({matches.length})
              </button>
              {ongoingLeagues.map((lg) => {
                const active = selectedLeague === lg.leagueName;
                const total = lg.todayCount + lg.upcomingCount;
                return (
                  <button
                    key={lg.leagueName}
                    type="button"
                    onClick={() => setSelectedLeague(lg.leagueName)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#EF232A] text-white'
                        : 'bg-[#121216] border border-[#262730] text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {lg.liveCount > 0 && !active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#EF232A]" aria-hidden="true" />
                    )}
                    <span>{lg.leagueName}</span>
                    <span className="font-mono-num opacity-80">({total})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-48 rounded-xl bg-[#121216] border border-[#262730] animate-pulse"
                aria-hidden="true"
              />
            ))}
          </div>
        )}

        {/* Error / Empty Fallback */}
        {!loading && error && (
          <div className="p-6 rounded-xl bg-[#121216] border border-[#262730] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#A1A1AA]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchMatches(true)}
              className="px-4 py-2 rounded-lg bg-[#EF232A] text-white text-xs font-semibold hover:bg-[#DC2626] transition-colors self-start sm:self-auto"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && filteredMatches.length === 0 && (
          <div className="p-8 rounded-xl bg-[#121216] border border-[#262730] text-center text-sm text-[#A1A1AA]">
            No active or upcoming fixtures found for this filter right now.
          </div>
        )}

        {/* Matches Today Section */}
        {!loading && !error && showToday && visibleToday.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#1F2028] pb-2">
              <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Tv className="w-5 h-5 text-[#EF232A]" />
                Matches Today
              </h3>
              <div className="flex items-center gap-3 text-xs text-[#A1A1AA]">
                <span className="font-mono-num">
                  {visibleToday.length} of {todayMatches.length}
                </span>
                {todayMatches.length > visibleToday.length && (
                  <button
                    type="button"
                    onClick={() => setScheduleScope('today')}
                    className="text-[#EF232A] font-medium hover:underline"
                  >
                    Show all today
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleToday.map(renderMatchCard)}
            </div>
          </div>
        )}

        {/* Upcoming Matches Section */}
        {!loading && !error && showUpcoming && visibleUpcoming.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#1F2028] pb-2">
              <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#F59E0B]" />
                Upcoming Matches
              </h3>
              <div className="flex items-center gap-3 text-xs text-[#A1A1AA]">
                <span className="font-mono-num">
                  {visibleUpcoming.length} of {upcomingMatches.length}
                </span>
                {upcomingMatches.length > visibleUpcoming.length && (
                  <button
                    type="button"
                    onClick={() => setScheduleScope('upcoming')}
                    className="text-[#EF232A] font-medium hover:underline"
                  >
                    Show all upcoming
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleUpcoming.map(renderMatchCard)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
