import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Search, Shield, Trophy, Users, X } from 'lucide-react';
import {
  CompetitionType,
  COUNTRIES,
  getCountryByCode,
  getSportById,
  SPORTS,
  SportId,
  TeamInfo,
  TEAMS,
} from '../data/sports';
import { LivePresenceStats } from '../hooks/useFanSocket';
import { TeamCrest } from './TeamCrest';

type SearchCategory = 'all' | 'sports' | 'teams' | 'leagues' | 'countries';

interface HeaderSearchModalProps {
  open: boolean;
  onClose: () => void;
  liveStats: LivePresenceStats;
  currentSportId: SportId;
  onSelectSport: (sportId: SportId) => void;
  onSelectTeam: (team: TeamInfo) => void;
  onSelectLeague: (input: {
    sportId: SportId;
    competitionType: CompetitionType;
    leagueName: string;
    teamId: string;
  }) => void;
  onSelectCountry: (input: {
    countryCode: string;
    action: 'region' | 'team';
    teamId?: string;
    sportId?: SportId;
  }) => void;
}

interface LeagueEntry {
  id: string;
  name: string;
  sportId: SportId;
  sportName: string;
  competitionType: CompetitionType;
  teamCount: number;
  defaultTeamId: string;
}

export function HeaderSearchModal({
  open,
  onClose,
  liveStats,
  currentSportId,
  onSelectSport,
  onSelectTeam,
  onSelectLeague,
  onSelectCountry,
}: HeaderSearchModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCategory('all');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const allLeagues = useMemo<LeagueEntry[]>(() => {
    const entries: LeagueEntry[] = [];
    for (const sport of SPORTS) {
      const worldCupTeams = TEAMS.filter(
        (t) => t.sportId === sport.id && t.competitionType === 'world_cup'
      );
      if (worldCupTeams.length > 0) {
        entries.push({
          id: `${sport.id}-wc`,
          name: sport.worldCupLabel,
          sportId: sport.id,
          sportName: sport.name,
          competitionType: 'world_cup',
          teamCount: worldCupTeams.length,
          defaultTeamId: worldCupTeams[0].id,
        });
      }

      for (const leagueName of sport.leagues) {
        const matchingTeams = TEAMS.filter(
          (t) =>
            t.sportId === sport.id &&
            t.competitionType === 'league' &&
            (t.league === leagueName || Boolean(t.extraLeagues?.includes(leagueName)))
        );
        const primaryTeam =
          matchingTeams.find((t) => t.league === leagueName) || matchingTeams[0];
        if (primaryTeam) {
          entries.push({
            id: `${sport.id}-${leagueName}`,
            name: leagueName,
            sportId: sport.id,
            sportName: sport.name,
            competitionType: 'league',
            teamCount: matchingTeams.length,
            defaultTeamId: primaryTeam.id,
          });
        }
      }
    }
    return entries;
  }, []);

  const allCountries = useMemo(() => {
    const worldOption = {
      code: 'WORLDWIDE',
      name: 'Worldwide (Global Matching)',
      flag: '🌐',
      teamCount: TEAMS.length,
      worldCupTeam: undefined as (typeof TEAMS)[number] | undefined,
    };

    const countryRows = COUNTRIES.map((country) => {
      const matchingTeams = TEAMS.filter((t) => t.country === country.code);
      const worldCupTeam =
        matchingTeams.find(
          (t) => t.competitionType === 'world_cup' && t.sportId === currentSportId
        ) || matchingTeams.find((t) => t.competitionType === 'world_cup');

      return {
        code: country.code,
        name: country.name,
        flag: country.flag,
        teamCount: matchingTeams.length,
        worldCupTeam,
      };
    });

    return [worldOption, ...countryRows];
  }, [currentSportId]);

  const indexedTeams = useMemo(() => {
    return TEAMS.map((team) => {
      const sportName = getSportById(team.sportId)?.name || team.sportId;
      const country = getCountryByCode(team.country);
      const searchBlob = [
        team.name,
        team.shortName,
        team.league,
        ...(team.extraLeagues || []),
        sportName,
        country.name,
      ]
        .join(' ')
        .toLowerCase();
      return {
        team,
        sportName,
        country,
        searchBlob,
      };
    });
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const matchedSports = useMemo(() => {
    if (!normalizedQuery) return SPORTS;
    return SPORTS.filter(
      (s) =>
        s.name.toLowerCase().includes(normalizedQuery) ||
        s.tagline.toLowerCase().includes(normalizedQuery) ||
        s.worldCupLabel.toLowerCase().includes(normalizedQuery) ||
        s.leagues.some((l) => l.toLowerCase().includes(normalizedQuery))
    );
  }, [normalizedQuery]);

  const matchedTeams = useMemo(() => {
    if (!normalizedQuery) return indexedTeams;
    return indexedTeams.filter((item) => item.searchBlob.includes(normalizedQuery));
  }, [indexedTeams, normalizedQuery]);

  const matchedLeagues = useMemo(() => {
    if (!normalizedQuery) return allLeagues;
    return allLeagues.filter(
      (l) =>
        l.name.toLowerCase().includes(normalizedQuery) ||
        l.sportName.toLowerCase().includes(normalizedQuery)
    );
  }, [allLeagues, normalizedQuery]);

  const matchedCountries = useMemo(() => {
    if (!normalizedQuery) return allCountries;
    return allCountries.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.code.toLowerCase().includes(normalizedQuery)
    );
  }, [allCountries, normalizedQuery]);

  if (!open) return null;

  const showSports = category === 'all' || category === 'sports';
  const showTeams = category === 'all' || category === 'teams';
  const showLeagues = category === 'all' || category === 'leagues';
  const showCountries = category === 'all' || category === 'countries';

  const displayedSports = matchedSports;
  const displayedTeams =
    category === 'all'
      ? matchedTeams.slice(0, normalizedQuery ? 12 : 6)
      : matchedTeams.slice(0, normalizedQuery ? 100 : 48);
  const displayedLeagues =
    category === 'all' && !normalizedQuery ? matchedLeagues.slice(0, 6) : matchedLeagues;
  const displayedCountries =
    category === 'all' && !normalizedQuery ? matchedCountries.slice(0, 6) : matchedCountries;

  const hasAnyResults =
    (showSports && displayedSports.length > 0) ||
    (showTeams && displayedTeams.length > 0) ||
    (showLeagues && displayedLeagues.length > 0) ||
    (showCountries && displayedCountries.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:pt-16 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="header-search-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#121216] border border-[#262730] rounded-xl overflow-hidden shadow-2xl flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search Input Row */}
        <div className="p-4 border-b border-[#1F2028] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="header-search-title"
              className="font-display text-xl font-bold text-white tracking-tight"
            >
              Search FanZone26
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#181920] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sport, team, country, or league (e.g. Arsenal, India, EPL, Football)..."
              className="w-full pl-10 pr-20 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white placeholder-[#71717A] focus:outline-none focus:border-[#EF232A]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-medium text-[#A1A1AA] hover:text-white rounded transition-colors"
              >
                Clear
              </button>
            )}
          </div>

          {/* Interactive Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Search categories">
            {(
              [
                {
                  id: 'all',
                  label: 'All',
                  count:
                    matchedSports.length +
                    matchedTeams.length +
                    matchedLeagues.length +
                    matchedCountries.length,
                },
                { id: 'sports', label: 'Sports', count: matchedSports.length },
                { id: 'teams', label: 'Teams', count: matchedTeams.length },
                { id: 'leagues', label: 'Leagues', count: matchedLeagues.length },
                { id: 'countries', label: 'Countries', count: matchedCountries.length },
              ] as const
            ).map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#EF232A] text-white'
                      : 'bg-[#09090B] border border-[#262730] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Scroll Body */}
        <div className="overflow-y-auto p-4 space-y-6">
          {!hasAnyResults && (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-white">
                No sports, teams, countries, or leagues match &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-[#A1A1AA]">
                Try searching for Football, Real Madrid, Lakers, CSK, India, or EPL.
              </p>
            </div>
          )}

          {/* Teams Section */}
          {showTeams && displayedTeams.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#A1A1AA] pb-1 border-b border-[#1F2028]">
                <span className="font-semibold text-[#D4D4D8] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#EF232A]" />
                  Teams &amp; Clubs
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num">
                    {matchedTeams.length > displayedTeams.length
                      ? `Showing ${displayedTeams.length} of ${matchedTeams.length}`
                      : `${matchedTeams.length} found`}
                  </span>
                  {category === 'all' && matchedTeams.length > displayedTeams.length && (
                    <button
                      type="button"
                      onClick={() => setCategory('teams')}
                      className="text-xs font-medium text-[#EF232A] hover:underline whitespace-nowrap"
                    >
                      View all
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {displayedTeams.map(({ team, sportName, country }) => (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => {
                      onSelectTeam(team);
                      onClose();
                    }}
                    className="p-2.5 rounded-lg bg-[#0E0E12] border border-[#262730] hover:border-[#EF232A] text-left transition-colors flex items-center gap-3"
                  >
                    <TeamCrest team={team} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{team.name}</p>
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {sportName} · {team.league} {country.flag}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Sports Section */}
          {showSports && displayedSports.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#A1A1AA] pb-1 border-b border-[#1F2028]">
                <span className="font-semibold text-[#D4D4D8] flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-[#EF232A]" />
                  Sports
                </span>
                <span className="font-mono-num">{matchedSports.length} found</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {displayedSports.map((sport) => {
                  const liveCount = liveStats.bySport[sport.id] ?? 0;
                  return (
                    <button
                      key={sport.id}
                      type="button"
                      onClick={() => {
                        onSelectSport(sport.id);
                        onClose();
                      }}
                      className="p-3 rounded-lg bg-[#0E0E12] border border-[#262730] hover:border-[#EF232A] text-left transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{sport.name}</p>
                        <p className="text-xs text-[#A1A1AA] truncate">
                          {sport.leagues.length} {sport.leagues.length === 1 ? 'league' : 'leagues'} · World Cup
                        </p>
                      </div>
                      <span className="font-mono-num text-xs text-[#EF232A] shrink-0">
                        {liveCount} live
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Leagues & Cups Section */}
          {showLeagues && displayedLeagues.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#A1A1AA] pb-1 border-b border-[#1F2028]">
                <span className="font-semibold text-[#D4D4D8] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Leagues &amp; World Cups
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num">
                    {matchedLeagues.length > displayedLeagues.length
                      ? `Showing ${displayedLeagues.length} of ${matchedLeagues.length}`
                      : `${matchedLeagues.length} found`}
                  </span>
                  {category === 'all' && matchedLeagues.length > displayedLeagues.length && (
                    <button
                      type="button"
                      onClick={() => setCategory('leagues')}
                      className="text-xs font-medium text-[#EF232A] hover:underline whitespace-nowrap"
                    >
                      View all
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                {displayedLeagues.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      onSelectLeague({
                        sportId: entry.sportId,
                        competitionType: entry.competitionType,
                        leagueName: entry.name,
                        teamId: entry.defaultTeamId,
                      });
                      onClose();
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E0E12] border border-[#262730] hover:border-[#EF232A] text-left transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{entry.name}</p>
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {entry.sportName} · {entry.competitionType === 'world_cup' ? 'World Cup' : 'Pro League'}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs text-[#A1A1AA] shrink-0">
                      {entry.teamCount} {entry.teamCount === 1 ? 'team' : 'teams'}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Countries Section */}
          {showCountries && displayedCountries.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#A1A1AA] pb-1 border-b border-[#1F2028]">
                <span className="font-semibold text-[#D4D4D8] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Countries &amp; Matchmaking Regions
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num">
                    {matchedCountries.length > displayedCountries.length
                      ? `Showing ${displayedCountries.length} of ${matchedCountries.length}`
                      : `${matchedCountries.length} found`}
                  </span>
                  {category === 'all' && matchedCountries.length > displayedCountries.length && (
                    <button
                      type="button"
                      onClick={() => setCategory('countries')}
                      className="text-xs font-medium text-[#EF232A] hover:underline whitespace-nowrap"
                    >
                      View all
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                {displayedCountries.map((country) => (
                  <div
                    key={country.code}
                    className="px-3.5 py-2.5 rounded-lg bg-[#0E0E12] border border-[#262730] hover:border-[#353744] transition-colors flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCountry({
                          countryCode: country.code,
                          action: 'region',
                        });
                        onClose();
                      }}
                      className="flex-1 min-w-0 text-left flex items-center gap-3 focus-visible:outline-none focus-visible:text-[#EF232A]"
                    >
                      <span className="text-lg shrink-0" aria-hidden="true">
                        {country.flag}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {country.name}
                        </p>
                        <p className="text-xs text-[#A1A1AA] truncate">
                          {country.code === 'WORLDWIDE'
                            ? 'Match with fans from any country'
                            : `Filter opponents in ${country.name} · ${country.teamCount} teams`}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCountry({
                            countryCode: country.code,
                            action: 'region',
                          });
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-[#121216] border border-[#262730] hover:border-[#EF232A] text-xs font-medium text-[#D4D4D8] hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        Set Region
                      </button>

                      {country.worldCupTeam && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCountry({
                              countryCode: country.code,
                              action: 'team',
                              teamId: country.worldCupTeam!.id,
                              sportId: country.worldCupTeam!.sportId,
                            });
                            onClose();
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-[#231215] border border-[#EF232A]/50 hover:border-[#EF232A] text-xs font-medium text-[#FF6B70] hover:text-white transition-colors whitespace-nowrap shrink-0"
                        >
                          Play Nation
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
