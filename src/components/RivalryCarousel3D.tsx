import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { getTeamById, SportId } from '../data/sports';
import { TeamCrest } from './TeamCrest';

interface CarouselRivalry {
  id: string;
  sportId: SportId;
  teamAId: string;
  teamBId: string;
  title: string;
  competition: string;
  hook: string;
}

const CAROUSEL_RIVALRIES: CarouselRivalry[] = [
  {
    id: 'ind-pak',
    sportId: 'cricket',
    teamAId: 'india-cricket',
    teamBId: 'pakistan-cricket',
    title: 'India vs Pakistan',
    competition: 'ICC World Cup',
    hook: 'Two billion fans watching every spell, yorker, and boundary.',
  },
  {
    id: 'rm-barca',
    sportId: 'football',
    teamAId: 'real-madrid',
    teamBId: 'barcelona',
    title: 'Real Madrid vs Barcelona',
    competition: 'La Liga & UCL',
    hook: 'Tactical breakdowns, Ballon d’Or debates, and stoppage-time drama.',
  },
  {
    id: 'ars-tot',
    sportId: 'football',
    teamAId: 'arsenal',
    teamBId: 'tottenham',
    title: 'Arsenal vs Tottenham',
    competition: 'English Premier League (EPL)',
    hook: 'North London bragging rights settled face-to-face after full time.',
  },
  {
    id: 'fer-rbr',
    sportId: 'motorsport',
    teamAId: 'f1-ferrari',
    teamBId: 'f1-redbull',
    title: 'Ferrari vs Red Bull',
    competition: 'Formula 1 (F1)',
    hook: 'Debate telemetry, tire strategy calls, and championship pace.',
  },
  {
    id: 'lal-bos',
    sportId: 'basketball',
    teamAId: 'lakers',
    teamBId: 'celtics',
    title: 'Lakers vs Celtics',
    competition: 'NBA',
    hook: 'Banner count debates and legacy matchups across every NBA era.',
  },
  {
    id: 'tor-mtl',
    sportId: 'ice_hockey',
    teamAId: 'nhl-maple-leafs',
    teamBId: 'nhl-canadiens',
    title: 'Maple Leafs vs Canadiens',
    competition: 'NHL',
    hook: 'Original Six intensity from puck drop through overtime.',
  },
  {
    id: 't1-geng',
    sportId: 'esports',
    teamAId: 't1',
    teamBId: 'gen-g',
    title: 'T1 vs Gen.G',
    competition: 'LCK',
    hook: 'Draft diffs, baron steals, and Worlds championship predictions.',
  },
];

const LEAGUE_MARQUEE: Array<{ label: string; sportId: SportId; teamId: string; leagueName?: string }> = [
  { label: 'FIFA World Cup', sportId: 'football', teamId: 'argentina-fc' },
  { label: 'English Premier League', sportId: 'football', teamId: 'arsenal', leagueName: 'English Premier League (EPL)' },
  { label: 'UEFA Champions League', sportId: 'football', teamId: 'real-madrid', leagueName: 'UEFA Champions League (UCL)' },
  { label: 'ICC World Cup', sportId: 'cricket', teamId: 'india-cricket' },
  { label: 'Indian Premier League', sportId: 'cricket', teamId: 'rcb', leagueName: 'Indian Premier League (IPL)' },
  { label: 'Big Bash League', sportId: 'cricket', teamId: 'bbl-sixers', leagueName: 'Big Bash League (BBL)' },
  { label: 'Formula 1', sportId: 'motorsport', teamId: 'f1-ferrari', leagueName: 'Formula 1 (F1)' },
  { label: 'NBA', sportId: 'basketball', teamId: 'lakers', leagueName: 'National Basketball Association (NBA)' },
  { label: 'NFL', sportId: 'american_football', teamId: 'nfl-chiefs', leagueName: 'National Football League (NFL)' },
  { label: 'Major League Baseball', sportId: 'baseball', teamId: 'mlb-yankees', leagueName: 'Major League Baseball (MLB)' },
  { label: 'NHL', sportId: 'ice_hockey', teamId: 'nhl-maple-leafs', leagueName: 'National Hockey League (NHL)' },
  { label: 'Major League Soccer', sportId: 'football', teamId: 'mls-miami', leagueName: 'Major League Soccer (MLS)' },
  { label: 'Indian Super League', sportId: 'football', teamId: 'isl-mohun-bagan', leagueName: 'Indian Super League (ISL)' },
  { label: 'La Liga', sportId: 'football', teamId: 'barcelona', leagueName: 'La Liga' },
  { label: 'Bundesliga', sportId: 'football', teamId: 'bayern-munich', leagueName: 'Bundesliga' },
  { label: 'Serie A', sportId: 'football', teamId: 'inter-milan', leagueName: 'Serie A' },
  { label: 'Ligue 1', sportId: 'football', teamId: 'psg', leagueName: 'Ligue 1' },
  { label: 'Pro Kabaddi League', sportId: 'kabaddi', teamId: 'pkl-patna', leagueName: 'Pro Kabaddi League (PKL)' },
];

interface RivalryCarousel3DProps {
  onSelectMatchup: (preset: { sportId: SportId; teamId: string; leagueName?: string }) => void;
}

export function RivalryCarousel3D({ onSelectMatchup }: RivalryCarousel3DProps) {
  const [activeIndex, setActiveIndex] = useState(1);

  const count = CAROUSEL_RIVALRIES.length;
  const stepPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const stepNext = () => setActiveIndex((prev) => (prev + 1) % count);

  const getRelativeOffset = (index: number) => {
    let diff = index - activeIndex;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  };

  return (
    <section className="border-t border-[#1F2028] bg-[#0B0B0F] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Global Rivalry Stage
            </h2>
            <p className="text-sm sm:text-base text-[#A1A1AA]">
              Spin through iconic club and national showdowns across all 10 sports and enter live
              video in one click.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={stepPrev}
              aria-label="Previous rivalry card"
              className="w-10 h-10 rounded-lg bg-[#121216] border border-[#262730] hover:border-[#EF232A] text-[#D4D4D8] hover:text-white inline-flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="font-mono-num text-xs text-[#A1A1AA] px-2">
              {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={stepNext}
              aria-label="Next rivalry card"
              className="w-10 h-10 rounded-lg bg-[#121216] border border-[#262730] hover:border-[#EF232A] text-[#D4D4D8] hover:text-white inline-flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3D Perspective Carousel */}
        <div
          className="relative h-[310px] sm:h-[320px] flex items-center justify-center"
          style={{ perspective: '1200px' }}
        >
          {CAROUSEL_RIVALRIES.map((item, idx) => {
            const offset = getRelativeOffset(idx);
            const absOffset = Math.abs(offset);
            const visible = absOffset <= 2;
            const isCenter = offset === 0;
            const teamA = getTeamById(item.teamAId);
            const teamB = getTeamById(item.teamBId);

            if (!visible) return null;

            return (
              <motion.div
                key={item.id}
                animate={{
                  x: offset * 255,
                  scale: isCenter ? 1 : absOffset === 1 ? 0.86 : 0.72,
                  rotateY: offset * -18,
                  opacity: isCenter ? 1 : absOffset === 1 ? 0.68 : 0.32,
                  zIndex: 30 - absOffset * 10,
                }}
                transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                className="absolute w-[300px] sm:w-[360px]"
              >
                <div
                  role={isCenter ? undefined : 'button'}
                  tabIndex={isCenter ? undefined : 0}
                  onClick={() => {
                    if (!isCenter) setActiveIndex(idx);
                  }}
                  onKeyDown={(e) => {
                    if (!isCenter && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setActiveIndex(idx);
                    }
                  }}
                  className={`rounded-2xl border p-6 space-y-5 transition-colors ${
                    isCenter
                      ? 'bg-[#121216] border-[#EF232A]/75 shadow-2xl'
                      : 'bg-[#0E0E12] border-[#262730] hover:border-[#353744] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center -space-x-2">
                      <TeamCrest team={teamA} size="md" />
                      <TeamCrest team={teamB} size="md" />
                    </div>
                    <span className="text-xs text-[#A1A1AA] truncate">{item.competition}</span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed line-clamp-2">
                      {item.hook}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isCenter) {
                        setActiveIndex(idx);
                        return;
                      }
                      onSelectMatchup({
                        sportId: item.sportId,
                        teamId: item.teamAId,
                      });
                    }}
                    className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
                      isCenter
                        ? 'bg-[#EF232A] text-white hover:bg-[#DC2626]'
                        : 'bg-[#181920] text-[#D4D4D8] hover:text-white'
                    }`}
                  >
                    {isCenter ? 'Debate This Matchup' : 'Focus Card'}
                    {isCenter && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Continuous League Proof Marquee */}
        <div className="pt-4 border-t border-[#1F2028] space-y-3">
          <p className="text-xs text-[#A1A1AA]">
            Jump straight into any league or tournament · Hover to pause
          </p>
          <div className="relative overflow-hidden py-2">
            <div className="marquee-track flex items-center gap-8 whitespace-nowrap w-max">
              {[...LEAGUE_MARQUEE, ...LEAGUE_MARQUEE].map((item, i) => (
                <button
                  key={`${item.label}-${i}`}
                  type="button"
                  onClick={() =>
                    onSelectMatchup({
                      sportId: item.sportId,
                      teamId: item.teamId,
                      leagueName: item.leagueName,
                    })
                  }
                  className="font-display text-xl sm:text-2xl font-bold text-[#71717A] hover:text-white transition-colors inline-flex items-center gap-6 shrink-0"
                >
                  <span>{item.label}</span>
                  <span className="text-[#262730]" aria-hidden="true">
                    ·
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
