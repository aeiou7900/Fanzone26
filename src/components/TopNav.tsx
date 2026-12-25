import React, { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type AppView = 'landing' | 'arena' | 'dashboard' | 'settings';

interface TopNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'landing', label: 'Overview' },
  { id: 'arena', label: 'Match Arena' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'settings', label: 'Settings' },
];

export function TopNav({ currentView, onNavigate, onOpenAuth, onOpenSearch }: TopNavProps) {
  const { user, activeDisplayName } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-b border-[#1F2028]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-4 lg:gap-6">
        {/* Zone 1: Brand Logo & Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('landing')}
          className="inline-flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight text-white hover:text-[#EF232A] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF232A] rounded"
        >
          <span className="w-8 h-8 rounded-lg bg-white p-0.5 border border-[#262730] inline-flex items-center justify-center overflow-hidden shrink-0">
            <img
              src="/assets/aistudio/back_fif_icon_6b515461.png"
              alt="FanZone26 logo"
              className="w-full h-full object-contain"
            />
          </span>
          <span>FanZone26</span>
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-4 lg:gap-7 text-sm font-medium shrink-0"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF232A] rounded-sm ${
                  active
                    ? 'text-white border-[#EF232A]'
                    : 'text-[#A1A1AA] border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Wide Search Bar & Primary Action */}
        <div className="flex items-center justify-end gap-2.5 sm:gap-3 flex-1 md:flex-initial min-w-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSearch();
            }}
            aria-label="Search sport, country, league, or team"
            className="inline-flex items-center justify-start gap-2.5 h-10 flex-1 sm:flex-initial sm:w-64 md:w-44 lg:w-72 xl:w-96 min-w-0 px-3.5 rounded-lg bg-[#121216] border border-[#262730] text-sm text-[#A1A1AA] hover:text-white hover:border-[#353744] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF232A]"
          >
            <Search className="w-4 h-4 text-[#71717A] shrink-0" />
            <span className="truncate">Search sport, country, league, team...</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => handleSelect('arena')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-[#EF232A] text-white hover:bg-[#DC2626] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF232A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
            >
              Start Connecting
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-[#EF232A] text-white hover:bg-[#DC2626] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF232A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#262730] text-[#F4F4F5] hover:bg-[#181920] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#1F2028] bg-[#0E0E12] px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#181920] text-white'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-[#14141A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#1F2028]">
            {user ? (
              <button
                type="button"
                onClick={() => handleSelect('arena')}
                className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#EF232A] text-white hover:bg-[#DC2626] transition-colors"
              >
                Start Connecting ({activeDisplayName})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
                className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#EF232A] text-white hover:bg-[#DC2626] transition-colors"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
