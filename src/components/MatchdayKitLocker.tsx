import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getTeamById, SportId } from '../data/sports';
import { TeamCrest } from './TeamCrest';
import { playTactileClick } from '../lib/soundFx';

interface KitExhibitItem {
  id: string;
  label: string;
  subtitle: string;
  sportId: SportId;
  teamAId: string;
  teamBId: string;
  competitionLabel: string;
  prompts: string[];
  accentHex: string;
}

const KIT_EXHIBITS: KitExhibitItem[] = [
  {
    id: 'el-clasico-ball',
    label: 'El Clásico Match Ball',
    subtitle: 'Real Madrid vs FC Barcelona · La Liga & UCL',
    sportId: 'football',
    teamAId: 'real-madrid',
    teamBId: 'barcelona',
    competitionLabel: 'La Liga · UEFA Champions League',
    prompts: [
      'Who controls the midfield next Clásico: Bellingham & Valverde or Pedri & Gavi?',
      'Which all-time Clásico performance stands above every other?',
      'La Masia core vs Galácticos firepower — which project wins Europe next?',
    ],
    accentHex: '#22C55E',
  },
  {
    id: 'ipl-willow',
    label: 'IPL Derby Willow Bat',
    subtitle: 'RCB vs Chennai Super Kings · IPL',
    sportId: 'cricket',
    teamAId: 'rcb',
    teamBId: 'csk',
    competitionLabel: 'Indian Premier League (IPL)',
    prompts: [
      'Chinnaswamy batting fireworks or Chepauk spin choke — which home fortress wins?',
      'Who plays the bigger clutch knock under final-over pressure?',
      'Greatest IPL rivalry moment between Bengaluru and Chennai?',
    ],
    accentHex: '#F59E0B',
  },
  {
    id: 'f1-wheel',
    label: 'F1 Telemetry Wheel',
    subtitle: 'Scuderia Ferrari vs Red Bull Racing · Formula 1',
    sportId: 'motorsport',
    teamAId: 'f1-ferrari',
    teamBId: 'f1-redbull',
    competitionLabel: 'Formula 1 Constructors',
    prompts: [
      'Who wins a flat-out wheel-to-wheel battle at Monza vs Silverstone?',
      'Better Sunday pitwall strategy call under a late safety car?',
      'Single-lap qualifying pace vs relentless race-stint tire management?',
    ],
    accentHex: '#EF4444',
  },
  {
    id: 'nba-hardwood',
    label: 'Hardwood Finals Ball',
    subtitle: 'LA Lakers vs Boston Celtics · NBA',
    sportId: 'basketball',
    teamAId: 'lakers',
    teamBId: 'celtics',
    competitionLabel: 'National Basketball Association (NBA)',
    prompts: [
      'Most historic NBA Finals clash: 1980s Showtime vs modern 5-out offense?',
      'Who gets the ball with 8 seconds left in Game 7?',
      'Which franchise builds the next multi-title dynasty first?',
    ],
    accentHex: '#A855F7',
  },
  {
    id: 'nfl-gridiron',
    label: 'AFC Playoff Pigskin',
    subtitle: 'Kansas City Chiefs vs Buffalo Bills · NFL',
    sportId: 'american_football',
    teamAId: 'nfl-chiefs',
    teamBId: 'nfl-bills',
    competitionLabel: 'National Football League (NFL)',
    prompts: [
      'Two-minute drill down 4 points — Mahomes or Allen?',
      'Greatest postseason shootout between Kansas City and Buffalo?',
      'Whose defense holds up in January freezing weather?',
    ],
    accentHex: '#38BDF8',
  },
  {
    id: 'wc-gold-pass',
    label: 'World Cup Gold Pass',
    subtitle: 'Argentina vs Brazil · FIFA World Cup',
    sportId: 'football',
    teamAId: 'argentina-fc',
    teamBId: 'brazil-fc',
    competitionLabel: 'FIFA World Cup Nations',
    prompts: [
      'Who owns South American football supremacy heading into the next World Cup?',
      'Pick your combined Argentina + Brazil all-time starting XI.',
      'Maracanã away win vs Buenos Aires atmosphere — toughest test in football?',
    ],
    accentHex: '#FACC15',
  },
];

function KitSvgIcon({ id }: { id: string }) {
  switch (id) {
    case 'el-clasico-ball':
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-md" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2" />
          <polygon points="32,19 41,26 37,37 27,37 23,26" fill="#0F172A" />
          <path d="M32 6 V19 M41 26 L56 22 M37 37 L47 52 M27 37 L17 52 M23 26 L8 22" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'ipl-willow':
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-md" aria-hidden="true">
          <g transform="rotate(-35 32 32)">
            <rect x="27" y="6" width="10" height="16" rx="2" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
            <rect x="23" y="21" width="18" height="34" rx="4" fill="#FDE68A" stroke="#D97706" strokeWidth="2" />
            <line x1="32" y1="22" x2="32" y2="54" stroke="#F59E0B" strokeWidth="1.5" />
          </g>
          <circle cx="47" cy="46" r="8" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.5" />
          <path d="M41 43 Q47 46 53 49" stroke="#FCA5A5" strokeWidth="1.2" fill="none" strokeDasharray="2 1.5" />
        </svg>
      );
    case 'f1-wheel':
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-md" aria-hidden="true">
          <rect x="8" y="18" width="48" height="28" rx="9" fill="#1E293B" stroke="#475569" strokeWidth="2" />
          <rect x="22" y="21" width="20" height="11" rx="2" fill="#0F172A" stroke="#22C55E" strokeWidth="1.2" />
          <circle cx="17" cy="28" r="3" fill="#EF4444" />
          <circle cx="47" cy="28" r="3" fill="#FACC15" />
          <circle cx="24" cy="39" r="2.5" fill="#38BDF8" />
          <circle cx="32" cy="39" r="2.5" fill="#F8FAFC" />
          <circle cx="40" cy="39" r="2.5" fill="#22C55E" />
        </svg>
      );
    case 'nba-hardwood':
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-md" aria-hidden="true">
          <circle cx="32" cy="32" r="25" fill="#EA580C" stroke="#7C2D12" strokeWidth="2" />
          <path d="M7 32 H57 M32 7 V57" stroke="#431407" strokeWidth="2" />
          <path d="M15 14 Q28 32 15 50 M49 14 Q36 32 49 50" stroke="#431407" strokeWidth="2" fill="none" />
        </svg>
      );
    case 'nfl-gridiron':
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-md" aria-hidden="true">
          <g transform="rotate(-30 32 32)">
            <ellipse cx="32" cy="32" rx="26" ry="15" fill="#92400E" stroke="#451A03" strokeWidth="2" />
            <line x1="20" y1="32" x2="44" y2="32" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="25" y1="27" x2="25" y2="37" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
            <line x1="32" y1="27" x2="32" y2="37" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
            <line x1="39" y1="27" x2="39" y2="37" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-md" aria-hidden="true">
          <rect x="8" y="18" width="48" height="28" rx="5" fill="#EAB308" stroke="#FEF08A" strokeWidth="2" />
          <rect x="14" y="24" width="24" height="16" rx="2" fill="#713F12" fillOpacity="0.25" />
          <circle cx="46" cy="32" r="5" fill="#16A34A" stroke="#FEF08A" strokeWidth="1.5" />
          <path d="M18 30 H34 M18 35 H29" stroke="#422006" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}

interface MatchdayKitLockerProps {
  onLaunchRivalry: (preset: { sportId: SportId; teamId: string }) => void;
}

export function MatchdayKitLocker({ onLaunchRivalry }: MatchdayKitLockerProps) {
  const [hoveredItem, setHoveredItem] = useState<KitExhibitItem | null>(null);
  const [activeExhibit, setActiveExhibit] = useState<KitExhibitItem | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [promptIndex, setPromptIndex] = useState(0);
  const [votes, setVotes] = useState<Record<string, { a: number; b: number; picked?: 'a' | 'b' }>>({
    'el-clasico-ball': { a: 64, b: 59 },
    'ipl-willow': { a: 88, b: 82 },
    'f1-wheel': { a: 51, b: 49 },
    'nba-hardwood': { a: 45, b: 43 },
    'nfl-gridiron': { a: 57, b: 54 },
    'wc-gold-pass': { a: 94, b: 91 },
  });

  const displayInfo = hoveredItem || activeExhibit;

  const openExhibit = (item: KitExhibitItem) => {
    playTactileClick(soundEnabled);
    setPromptIndex(0);
    setActiveExhibit(item);
  };

  const handleVote = (exhibitId: string, side: 'a' | 'b') => {
    playTactileClick(soundEnabled);
    setVotes((prev) => {
      const current = prev[exhibitId] || { a: 40, b: 38 };
      if (current.picked === side) return prev;
      const nextA =
        side === 'a'
          ? current.a + 1
          : current.picked === 'a'
            ? current.a - 1
            : current.a;
      const nextB =
        side === 'b'
          ? current.b + 1
          : current.picked === 'b'
            ? current.b - 1
            : current.b;
      return {
        ...prev,
        [exhibitId]: { a: nextA, b: nextB, picked: side },
      };
    });
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div className="space-y-1.5">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Open the Matchday Kit
          </h2>
          <p className="text-sm sm:text-base text-[#A1A1AA]">
            Pick any gear piece inside the locker to preview live rivalry polls, spin debate topics,
            and jump straight into 1-to-1 video.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            if (next) playTactileClick(true);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#121216] border border-[#262730] text-xs font-medium text-[#D4D4D8] hover:text-white hover:border-[#353744] transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          {soundEnabled ? (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#EF232A]" />
              Tactile Audio On
            </>
          ) : (
            <>
              <VolumeX className="w-3.5 h-3.5 text-[#71717A]" />
              Audio Muted
            </>
          )}
        </button>
      </div>

      {/* Physical-inspired Locker Case */}
      <div className="rounded-2xl border border-[#262730] bg-gradient-to-b from-[#16161C] to-[#0D0D11] p-4 sm:p-6 shadow-2xl space-y-4">
        {/* Locker Lid / Interactive Prompt Header */}
        <div className="rounded-xl border border-[#262730] bg-[#0B0B0F] px-5 py-6 text-center min-h-[104px] flex flex-col items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={displayInfo ? displayInfo.id : 'idle'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-1"
            >
              <p className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {displayInfo ? displayInfo.label : 'Go on, pick a rivalry kit.'}
              </p>
              <p className="text-xs sm:text-sm text-[#A1A1AA]">
                {displayInfo
                  ? displayInfo.subtitle
                  : 'Hover or click any item in the tray to inspect the matchup & cast your vote'}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Recessed Locker Tray with 6 Interactive Objects */}
        <div className="rounded-xl border border-[#1F2028] bg-[#09090B] p-4 sm:p-6 pitch-grid-bg">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {KIT_EXHIBITS.map((item, idx) => {
              const isSelected = activeExhibit?.id === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => {
                    setHoveredItem(item);
                    playTactileClick(soundEnabled);
                  }}
                  onMouseLeave={() => setHoveredItem(null)}
                  onFocus={() => setHoveredItem(item)}
                  onClick={() => openExhibit(item)}
                  whileHover={{ y: -8, scale: 1.04, rotate: idx % 2 === 0 ? -2 : 2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={`group relative rounded-xl border p-4 flex flex-col items-center justify-center gap-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF232A] ${
                    isSelected
                      ? 'bg-[#231215] border-[#EF232A]'
                      : 'bg-[#121216]/90 border-[#262730] hover:border-[#353744]'
                  }`}
                >
                  <div className="py-1">
                    <KitSvgIcon id={item.id} />
                  </div>
                  <span className="text-xs font-semibold text-[#F4F4F5] group-hover:text-white leading-snug">
                    {item.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* In-Page Rivalry Exhibit Window */}
      <AnimatePresence>
        {activeExhibit && (() => {
          const teamA = getTeamById(activeExhibit.teamAId);
          const teamB = getTeamById(activeExhibit.teamBId);
          const tally = votes[activeExhibit.id] || { a: 50, b: 50 };
          const totalVotes = tally.a + tally.b;
          const pctA = Math.round((tally.a / Math.max(1, totalVotes)) * 100);
          const pctB = 100 - pctA;
          const currentPrompt =
            activeExhibit.prompts[promptIndex % activeExhibit.prompts.length];

          return (
            <motion.div
              key="exhibit-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="kit-exhibit-title"
              onClick={() => setActiveExhibit(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl bg-[#121216] border border-[#262730] rounded-xl overflow-hidden shadow-2xl"
              >
                {/* Browser-style top chrome inside website */}
                <div className="px-4 py-3 bg-[#0B0B0F] border-b border-[#1F2028] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-[#A1A1AA] truncate">
                    <span className="font-mono-num text-[#EF232A]">
                      fanzone26.live/matchup/{activeExhibit.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{activeExhibit.competitionLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveExhibit(null)}
                    aria-label="Close rivalry preview"
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-[#181920] transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 space-y-6">
                  {/* Head-to-head Teams */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center -space-x-2 shrink-0">
                        <TeamCrest team={teamA} size="md" />
                        <TeamCrest team={teamB} size="md" />
                      </div>
                      <div>
                        <h3
                          id="kit-exhibit-title"
                          className="font-display text-3xl font-extrabold text-white tracking-tight"
                        >
                          {teamA?.name} vs {teamB?.name}
                        </h3>
                        <p className="text-xs text-[#A1A1AA]">{activeExhibit.competitionLabel}</p>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Poll */}
                  <div className="p-4 rounded-xl bg-[#09090B] border border-[#262730] space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                      <span className="font-semibold text-[#D4D4D8]">
                        Fan Debate Poll · Pick your side
                      </span>
                      <span className="font-mono-num">{totalVotes} votes</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleVote(activeExhibit.id, 'a')}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          tally.picked === 'a'
                            ? 'bg-[#231215] border-[#EF232A] text-white'
                            : 'bg-[#121216] border-[#262730] text-[#D4D4D8] hover:border-[#353744]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">{teamA?.name}</span>
                          <span className="font-mono-num text-xs text-[#EF232A]">{pctA}%</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleVote(activeExhibit.id, 'b')}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          tally.picked === 'b'
                            ? 'bg-[#231215] border-[#EF232A] text-white'
                            : 'bg-[#121216] border-[#262730] text-[#D4D4D8] hover:border-[#353744]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">{teamB?.name}</span>
                          <span className="font-mono-num text-xs text-[#F59E0B]">{pctB}%</span>
                        </div>
                      </button>
                    </div>

                    {/* Split Progress Bar */}
                    <div className="h-2 w-full rounded-full bg-[#1F2028] overflow-hidden flex">
                      <div
                        className="bg-[#EF232A] transition-all duration-300"
                        style={{ width: `${pctA}%` }}
                      />
                      <div
                        className="bg-[#F59E0B] transition-all duration-300"
                        style={{ width: `${pctB}%` }}
                      />
                    </div>
                  </div>

                  {/* Interactive Debate Prompt Spinner */}
                  <div className="p-4 rounded-xl bg-[#0E0E12] border border-[#262730] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#A1A1AA]">Debate Topic</p>
                      <p className="text-sm font-medium text-white leading-relaxed">
                        &ldquo;{currentPrompt}&rdquo;
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playTactileClick(soundEnabled);
                        setPromptIndex((p) => p + 1);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121216] border border-[#262730] hover:border-[#353744] text-xs font-medium text-[#D4D4D8] hover:text-white transition-colors shrink-0 self-start sm:self-center whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Next Topic
                    </button>
                  </div>

                  {/* Direct Launch CTA */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-[#1F2028]">
                    <p className="text-xs text-[#A1A1AA]">
                      Enter live 1-to-1 video as{' '}
                      <span className="text-white font-medium">
                        {tally.picked === 'b' ? teamB?.name : teamA?.name}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const chosenTeam =
                          tally.picked === 'b' ? activeExhibit.teamBId : activeExhibit.teamAId;
                        setActiveExhibit(null);
                        onLaunchRivalry({
                          sportId: activeExhibit.sportId,
                          teamId: chosenTeam,
                        });
                      }}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#EF232A] text-white text-sm font-semibold hover:bg-[#DC2626] transition-colors whitespace-nowrap"
                    >
                      Debate This Rivalry Live
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </section>
  );
}
