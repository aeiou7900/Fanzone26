import React from 'react';
import { getTeamById, TeamInfo } from '../data/sports';

interface TeamCrestProps {
  teamId?: string;
  team?: TeamInfo;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-6 h-6', text: 'text-[9px]' },
  sm: { box: 'w-8 h-8', text: 'text-[10px]' },
  md: { box: 'w-11 h-11', text: 'text-xs' },
  lg: { box: 'w-14 h-14', text: 'text-sm' },
  xl: { box: 'w-28 h-28', text: 'text-2xl' },
};

export function TeamCrest({ teamId, team, size = 'md', className = '' }: TeamCrestProps) {
  const resolved = team || (teamId ? getTeamById(teamId) : undefined);
  const primary = resolved?.primaryColor || '#334155';
  const secondary = resolved?.secondaryColor || '#0F172A';
  const code = resolved?.shortName || 'FAN';
  const dims = SIZE_MAP[size];

  // Ensure crisp readable text contrast over light primary colors
  const lightPrimaries = ['#F5F5F4', '#E2E8F0', '#F8FAFC', '#FACC15', '#EAB308', '#38BDF8'];
  const textColor = lightPrimaries.includes(primary) ? '#090C10' : '#FFFFFF';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims.box} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 44" className="w-full h-full drop-shadow-sm">
        <defs>
          <clipPath id={`shield-${code}-${size}`}>
            <path d="M20 2 L36 7.5 V21.5 C36 31.8 29.2 38.6 20 42 C10.8 38.6 4 31.8 4 21.5 V7.5 Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#shield-${code}-${size})`}>
          <rect x="0" y="0" width="40" height="44" fill={primary} />
          <polygon points="20,0 40,0 40,44 20,44" fill={secondary} fillOpacity="0.24" />
          <rect x="0" y="33" width="40" height="11" fill={secondary} fillOpacity="0.65" />
        </g>
        <path
          d="M20 2 L36 7.5 V21.5 C36 31.8 29.2 38.6 20 42 C10.8 38.6 4 31.8 4 21.5 V7.5 Z"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
        />
      </svg>
      <span
        className={`absolute font-display font-extrabold tracking-wide leading-none ${dims.text}`}
        style={{ color: textColor }}
      >
        {code}
      </span>
    </div>
  );
}
