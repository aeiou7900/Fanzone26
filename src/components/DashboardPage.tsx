import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  LogOut,
  Search,
  Settings,
  Shield,
  Trash2,
  Video,
} from 'lucide-react';
import {
  getCountryByCode,
  getSportById,
  getTeamById,
  MARQUEE_RIVALRIES,
  SportId,
} from '../data/sports';
import { useAuth } from '../context/AuthContext';
import { LivePresenceStats } from '../hooks/useFanSocket';
import { TeamCrest } from './TeamCrest';

interface DashboardPageProps {
  liveStats: LivePresenceStats;
  onLaunchMatch: (preset?: { sportId: SportId; teamId: string }) => void;
  onOpenSettings: () => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function DashboardPage({
  liveStats,
  onLaunchMatch,
  onOpenSettings,
}: DashboardPageProps) {
  const {
    user,
    profile,
    matches,
    blockedFans,
    loadingData,
    activeDisplayName,
    signOutUser,
    removeMatch,
  } = useAuth();

  const [historyFilter, setHistoryFilter] = useState<'all' | 'completed' | 'skipped' | 'reported'>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const favSportId = profile?.favoriteSportId || 'football';
  const favTeamId = profile?.favoriteTeamId || 'real-madrid';
  const favTeam = getTeamById(favTeamId);
  const favSport = getSportById(favSportId);
  const myCountry = getCountryByCode(profile?.countryCode || 'US');

  const rivalTeams = useMemo(() => {
    if (!favTeam) return [];
    return favTeam.rivals
      .map((id) => getTeamById(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [favTeam]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      const outcomeOk = historyFilter === 'all' || m.outcome === historyFilter;
      const teamName = getTeamById(m.opponentTeamId)?.name.toLowerCase() || '';
      const textOk =
        !q || m.opponentName.toLowerCase().includes(q) || teamName.includes(q);
      return outcomeOk && textOk;
    });
  }, [matches, historyFilter, searchQuery]);

  const handleDeleteMatch = async (matchId: string) => {
    setDeletingId(matchId);
    try {
      await removeMatch(matchId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Account & Club Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-[#1F2028]">
        <div className="flex items-center gap-4 min-w-0">
          <TeamCrest team={favTeam} size="lg" />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
              <span>Dashboard</span>
              <span aria-hidden="true">·</span>
              <span>{user?.email || 'Google Account'}</span>
              <span aria-hidden="true">·</span>
              <span>
                {myCountry.flag} {myCountry.name}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white truncate">
              {activeDisplayName}
            </h1>
            <p className="text-sm text-[#A1A1AA] truncate">
              Representing {favTeam?.name} · {favSport?.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onLaunchMatch({ sportId: favSportId, teamId: favTeamId })}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EF232A] text-white text-sm font-semibold hover:bg-[#DC2626] transition-colors whitespace-nowrap"
          >
            <Video className="w-4 h-4" />
            Quick Match
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#121216] border border-[#262730] text-sm font-medium text-white hover:bg-[#181920] transition-colors whitespace-nowrap"
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#121216] border border-[#262730] text-sm font-medium text-[#D4D4D8] hover:text-white hover:border-[#EF232A]/45 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#262730] bg-[#121216] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#1F2028]">
        <div className="p-5">
          <p className="text-xs text-[#A1A1AA]">Total Matches</p>
          <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-white">
            {profile?.totalMatches ?? 0}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#A1A1AA]">Rivals Debated</p>
          <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-white">
            {profile?.rivalsMet ?? 0}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#A1A1AA]">Call Minutes</p>
          <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-white">
            {profile?.totalMinutes ?? 0}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#A1A1AA]">Active Fans Online</p>
          <p className="mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-[#EF232A]">
            {liveStats.onlineCount}
          </p>
        </div>
      </div>

      {/* Main Content Split: Match History (8 cols) + Rival Matchup Launcher (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Match History Table */}
        <section className="lg:col-span-8 bg-[#121216] border border-[#262730] rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#1F2028] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Recent Match History</h2>
              <p className="text-xs text-[#A1A1AA]">
                Completed, skipped, and reported 1-to-1 fan sessions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by fan or club..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-[#09090B] border border-[#262730] text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#EF232A] w-44"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#09090B] border border-[#262730] rounded-lg">
                {(['all', 'completed', 'skipped', 'reported'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setHistoryFilter(tab)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                      historyFilter === tab
                        ? 'bg-[#231215] text-white'
                        : 'text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingData ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-lg bg-[#181920] animate-pulse"
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : filteredMatches.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="font-display text-2xl font-bold text-white">
                {matches.length === 0 ? 'No matches logged yet' : 'No matching sessions found'}
              </p>
              <p className="text-sm text-[#A1A1AA] max-w-md mx-auto">
                {matches.length === 0
                  ? 'Jump into the Match Arena to connect with a rival supporter over live video. Signed-in sessions are automatically saved here.'
                  : 'Try clearing your search query or switching the outcome filter.'}
              </p>
              {matches.length === 0 && (
                <button
                  type="button"
                  onClick={() => onLaunchMatch({ sportId: favSportId, teamId: favTeamId })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EF232A] text-white text-sm font-semibold hover:bg-[#DC2626] transition-colors"
                >
                  Start First Match
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2028] text-xs text-[#A1A1AA]">
                    <th className="py-3 px-5 font-medium">Opponent</th>
                    <th className="py-3 px-4 font-medium">Match Type</th>
                    <th className="py-3 px-4 font-medium text-right">Duration</th>
                    <th className="py-3 px-4 font-medium text-right">Msgs</th>
                    <th className="py-3 px-4 font-medium">Outcome</th>
                    <th className="py-3 px-5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2028] text-sm">
                  {filteredMatches.map((m) => {
                    const oppTeam = getTeamById(m.opponentTeamId);
                    const oppCountry = getCountryByCode(m.opponentCountry);
                    return (
                      <tr key={m.id} className="hover:bg-[#181920] transition-colors">
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3 min-w-[180px]">
                            <TeamCrest team={oppTeam} size="xs" />
                            <div className="min-w-0">
                              <p className="font-medium text-white truncate">{m.opponentName}</p>
                              <p className="text-xs text-[#A1A1AA] truncate">
                                {oppTeam?.name || m.opponentTeamId} · {oppCountry.flag}{' '}
                                {oppCountry.code}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#D4D4D8] capitalize">
                          {m.matchType === 'rival'
                            ? 'Direct Rivalry'
                            : m.matchType === 'other'
                              ? 'Opposing Team'
                              : 'Random'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-xs text-[#D4D4D8]">
                          {formatDuration(m.durationSeconds)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-xs text-[#D4D4D8]">
                          {m.messagesCount}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize">
                          <span
                            className={
                              m.outcome === 'completed'
                                ? 'text-emerald-400'
                                : m.outcome === 'reported'
                                  ? 'text-rose-400'
                                  : 'text-[#A1A1AA]'
                            }
                          >
                            {m.outcome}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteMatch(m.id)}
                            disabled={deletingId === m.id}
                            aria-label={`Remove match with ${m.opponentName}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#71717A] hover:text-rose-400 hover:bg-[#1F2028] transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Sidebar: Your Rivalries & Safety Summary */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-[#121216] border border-[#262730] rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-white">Your Target Rivals</h2>
              <p className="text-xs text-[#A1A1AA]">
                Direct rivals for {favTeam?.name || 'your club'}
              </p>
            </div>

            <div className="divide-y divide-[#1F2028] border-t border-b border-[#1F2028]">
              {rivalTeams.map((rival) => (
                <div
                  key={rival.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamCrest team={rival} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{rival.name}</p>
                      <p className="text-xs text-[#A1A1AA]">{rival.league}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunchMatch({ sportId: favSportId, teamId: favTeamId })}
                    className="text-xs font-semibold text-[#EF232A] hover:text-[#FF5A5F] whitespace-nowrap shrink-0"
                  >
                    Match
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-[#A1A1AA]">Or switch to a marquee fixture</p>
              <div className="space-y-1.5">
                {MARQUEE_RIVALRIES.slice(0, 3).map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => onLaunchMatch({ sportId: item.sportId, teamId: item.teamA })}
                    className="w-full text-left px-3 py-2 rounded-lg bg-[#0E0E12] border border-[#262730] hover:border-[#353744] text-xs font-medium text-[#D4D4D8] hover:text-white flex items-center justify-between transition-colors"
                  >
                    <span className="truncate">{item.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-[#121216] border border-[#262730] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#EF232A]" />
                <h3 className="font-display text-xl font-bold text-white">Safety & Blocklist</h3>
              </div>
              <span className="font-mono-num text-xs text-[#A1A1AA]">
                {blockedFans.length} blocked
              </span>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Blocked fans are automatically excluded from your real-time matchmaking queue. Manage
              or unblock accounts anytime in Settings.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-xs font-semibold text-[#D4D4D8] hover:text-white transition-colors"
            >
              Manage safety settings →
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
