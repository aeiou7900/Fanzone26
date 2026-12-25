import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  LogOut,
  Save,
  Shield,
  Trash2,
  VideoOff,
} from 'lucide-react';
import {
  COUNTRIES,
  getTeamById,
  getTeamsBySport,
  OpponentMode,
  SPORTS,
  SportId,
} from '../data/sports';
import { useAuth } from '../context/AuthContext';
import { TeamCrest } from './TeamCrest';

export function SettingsPage() {
  const {
    user,
    profile,
    blockedFans,
    updateSettings,
    removeBlockedFan,
    signOutUser,
  } = useAuth();

  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || 'Sports Fan'
  );
  const [bio, setBio] = useState(
    profile?.bio || 'Ready to debate matchday tactics and rivalries.'
  );
  const [favoriteSportId, setFavoriteSportId] = useState<SportId>(
    profile?.favoriteSportId || 'football'
  );
  const [favoriteTeamId, setFavoriteTeamId] = useState(
    profile?.favoriteTeamId || 'real-madrid'
  );
  const [countryCode, setCountryCode] = useState(profile?.countryCode || 'US');
  const [defaultOpponentMode, setDefaultOpponentMode] = useState<OpponentMode>(
    profile?.defaultOpponentMode || 'rival'
  );
  const [defaultCountryFilter, setDefaultCountryFilter] = useState(
    profile?.defaultCountryFilter || 'WORLDWIDE'
  );
  const [startWithVideo, setStartWithVideo] = useState(profile?.startWithVideo ?? true);
  const [startWithAudio, setStartWithAudio] = useState(profile?.startWithAudio ?? true);
  const [autoSkipOnDisconnect, setAutoSkipOnDisconnect] = useState(
    profile?.autoSkipOnDisconnect ?? false
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  // Camera/Mic live test state
  const testVideoRef = useRef<HTMLVideoElement | null>(null);
  const testStreamRef = useRef<MediaStream | null>(null);
  const [testingMedia, setTestingMedia] = useState(false);
  const [mediaTestError, setMediaTestError] = useState<string | null>(null);

  // Sync form when profile loads asynchronously
  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setBio(profile.bio);
      setFavoriteSportId(profile.favoriteSportId);
      setFavoriteTeamId(profile.favoriteTeamId);
      setCountryCode(profile.countryCode);
      setDefaultOpponentMode(profile.defaultOpponentMode);
      setDefaultCountryFilter(profile.defaultCountryFilter);
      setStartWithVideo(profile.startWithVideo);
      setStartWithAudio(profile.startWithAudio);
      setAutoSkipOnDisconnect(profile.autoSkipOnDisconnect);
    }
  }, [profile]);

  useEffect(() => {
    return () => {
      testStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const teamsForSport = useMemo(() => getTeamsBySport(favoriteSportId), [favoriteSportId]);

  const handleSportChange = (nextSport: SportId) => {
    setFavoriteSportId(nextSport);
    const nextTeams = getTeamsBySport(nextSport);
    if (!nextTeams.some((t) => t.id === favoriteTeamId)) {
      setFavoriteTeamId(nextTeams[0]?.id || 'real-madrid');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = displayName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 40) {
      setFormError('Display name must be between 2 and 40 characters.');
      return;
    }

    setSaving(true);
    try {
      await updateSettings({
        displayName: trimmedName,
        favoriteSportId,
        favoriteTeamId,
        countryCode,
        defaultOpponentMode,
        defaultCountryFilter,
        startWithVideo,
        startWithAudio,
        autoSkipOnDisconnect,
        bio: bio.trim().slice(0, 160),
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch {
      setFormError('Failed to save your settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleMediaPreview = async () => {
    if (testingMedia) {
      testStreamRef.current?.getTracks().forEach((t) => t.stop());
      testStreamRef.current = null;
      if (testVideoRef.current) testVideoRef.current.srcObject = null;
      setTestingMedia(false);
      setMediaTestError(null);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaTestError('Camera/microphone testing is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      testStreamRef.current = stream;
      if (testVideoRef.current) {
        testVideoRef.current.srcObject = stream;
      }
      setTestingMedia(true);
      setMediaTestError(null);
    } catch {
      setMediaTestError('Could not access webcam or microphone. Check browser permissions.');
    }
  };

  const handleUnblock = async (docId: string) => {
    setUnblockingId(docId);
    try {
      await removeBlockedFan(docId);
    } finally {
      setUnblockingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#1F2028]">
        <div className="space-y-1">
          <p className="text-xs text-[#A1A1AA]">
            Settings · {user?.email || 'Google Account'}
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
            Profile & Match Settings
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void signOutUser()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#121216] border border-[#262730] text-sm font-medium text-[#D4D4D8] hover:text-white hover:border-[#EF232A]/45 transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-8">
        {formError && (
          <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
            {formError}
          </div>
        )}

        {/* Section 1: Fan Identity & Club */}
        <section className="bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1F2028]">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Fan Identity & Club</h2>
              <p className="text-xs text-[#A1A1AA]">
                Shown on your video card during 1-to-1 matches
              </p>
            </div>
            <TeamCrest teamId={favoriteTeamId} size="md" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D4D4D8]">Display Name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={2}
                maxLength={40}
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white focus:outline-none focus:border-[#EF232A]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D4D4D8]">Your Country</span>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white focus:outline-none focus:border-[#EF232A]"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D4D4D8]">Default Sport</span>
              <select
                value={favoriteSportId}
                onChange={(e) => handleSportChange(e.target.value as SportId)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white focus:outline-none focus:border-[#EF232A]"
              >
                {SPORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D4D4D8]">Favorite Team</span>
              <select
                value={favoriteTeamId}
                onChange={(e) => setFavoriteTeamId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white focus:outline-none focus:border-[#EF232A]"
              >
                {Array.from(new Set(teamsForSport.map((t) => t.league))).map((leagueName) => (
                  <optgroup key={leagueName} label={leagueName}>
                    {teamsForSport
                      .filter((t) => t.league === leagueName)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#D4D4D8]">Rivalry Bio (max 160 chars)</span>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={160}
              rows={2}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white focus:outline-none focus:border-[#EF232A]"
            />
          </label>
        </section>

        {/* Section 2: Matchmaking & Call Preferences */}
        <section className="bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-5">
          <div className="pb-4 border-b border-[#1F2028]">
            <h2 className="font-display text-2xl font-bold text-white">
              Matchmaking & Call Defaults
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Pre-configured automatically whenever you enter the Match Arena
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D4D4D8]">Default Opponent Mode</span>
              <select
                value={defaultOpponentMode}
                onChange={(e) => setDefaultOpponentMode(e.target.value as OpponentMode)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white focus:outline-none focus:border-[#EF232A]"
              >
                <option value="rival">Rival team fans only</option>
                <option value="other">Fans of any other team</option>
                <option value="random">Random sports fans</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D4D4D8]">Default Region Filter</span>
              <select
                value={defaultCountryFilter}
                onChange={(e) => setDefaultCountryFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white focus:outline-none focus:border-[#EF232A]"
              >
                <option value="WORLDWIDE">🌐 Worldwide (Global Matching)</option>
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-[#0E0E12] border border-[#262730] cursor-pointer">
              <div>
                <p className="text-sm font-medium text-white">Start calls with camera enabled</p>
                <p className="text-xs text-[#A1A1AA]">
                  You can still toggle video off anytime inside a call
                </p>
              </div>
              <input
                type="checkbox"
                checked={startWithVideo}
                onChange={(e) => setStartWithVideo(e.target.checked)}
                className="accent-[#EF232A] w-4 h-4 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-[#0E0E12] border border-[#262730] cursor-pointer">
              <div>
                <p className="text-sm font-medium text-white">Start calls with microphone active</p>
                <p className="text-xs text-[#A1A1AA]">
                  Uncheck to join calls muted by default
                </p>
              </div>
              <input
                type="checkbox"
                checked={startWithAudio}
                onChange={(e) => setStartWithAudio(e.target.checked)}
                className="accent-[#EF232A] w-4 h-4 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-[#0E0E12] border border-[#262730] cursor-pointer">
              <div>
                <p className="text-sm font-medium text-white">
                  Auto-search next opponent if peer disconnects
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  Automatically re-enter the matchmaking queue when a fan skips or leaves
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoSkipOnDisconnect}
                onChange={(e) => setAutoSkipOnDisconnect(e.target.checked)}
                className="accent-[#EF232A] w-4 h-4 shrink-0"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3">
            <div className="text-xs text-emerald-400 flex items-center gap-1.5 min-h-[20px]">
              {savedNotice && (
                <>
                  <Check className="w-4 h-4" />
                  <span>Settings saved to your FanZone26 account.</span>
                </>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#EF232A] text-white text-sm font-semibold hover:bg-[#DC2626] disabled:opacity-60 transition-colors"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </section>
      </form>

      {/* Section 3: Camera & Microphone Check */}
      <section className="bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1F2028]">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Camera & Microphone Check
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Verify your video framing before jumping into a rivalry call
            </p>
          </div>
          <button
            type="button"
            onClick={() => void toggleMediaPreview()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#181920] border border-[#262730] text-sm font-medium text-white hover:border-[#EF232A] transition-colors self-start sm:self-auto whitespace-nowrap"
          >
            {testingMedia ? (
              <>
                <VideoOff className="w-4 h-4" />
                Stop Preview
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 text-[#EF232A]" />
                Test Camera & Mic
              </>
            )}
          </button>
        </div>

        {mediaTestError && (
          <p className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            {mediaTestError}
          </p>
        )}

        <div className="relative aspect-video max-w-lg rounded-lg overflow-hidden bg-[#09090B] border border-[#262730] flex items-center justify-center">
          <video
            ref={testVideoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover scale-x-[-1] ${
              testingMedia ? 'opacity-100' : 'opacity-0'
            }`}
          />
          {!testingMedia && (
            <p className="absolute text-xs text-[#71717A]">
              Click &ldquo;Test Camera & Mic&rdquo; to preview your local stream
            </p>
          )}
        </div>
      </section>

      {/* Section 4: Safety & Blocked Fans */}
      <section className="bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1F2028]">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#EF232A]" />
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Blocked Fans</h2>
              <p className="text-xs text-[#A1A1AA]">
                Users on this list are prevented from matching with you in the queue
              </p>
            </div>
          </div>
          <span className="font-mono-num text-xs text-[#A1A1AA]">
            {blockedFans.length} total
          </span>
        </div>

        {blockedFans.length === 0 ? (
          <p className="text-sm text-[#A1A1AA]">
            You have not blocked any fans. You can report or block abusive users directly inside any
            video call.
          </p>
        ) : (
          <div className="divide-y divide-[#1F2028]">
            {blockedFans.map((item) => {
              const team = getTeamById(item.blockedTeamId);
              return (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamCrest team={team} size="xs" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {item.blockedName}
                      </p>
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {team?.name || item.blockedTeamId} · {item.reason}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleUnblock(item.id)}
                    disabled={unblockingId === item.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181920] border border-[#262730] text-xs font-medium text-[#D4D4D8] hover:text-white hover:border-[#EF232A] transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Unblock
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
