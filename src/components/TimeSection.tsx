import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Clock, Lock, Settings, Check, ShieldAlert, X } from 'lucide-react';
import { adminUpdateSchedule, verifyAdminAccessCode } from '../lib/api';
import type { LeagueSchedule } from '../types';

interface TimeSectionProps {
  schedule: LeagueSchedule | null;
  loading: boolean;
  adminToken: string | null;
  onAdminAuthenticated: (token: string) => void;
  onScheduleUpdated: (schedule: LeagueSchedule) => void;
  onOpenFullAdmin: () => void;
}

function getLiveKarachiClock(): { dateText: string; timeText: string } {
  const now = new Date();
  const dateText = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(now);
  const timeText = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);
  return { dateText, timeText };
}

export function TimeSection({
  schedule,
  loading,
  adminToken,
  onAdminAuthenticated,
  onScheduleUpdated,
  onOpenFullAdmin,
}: TimeSectionProps) {
  const [liveClock, setLiveClock] = useState(getLiveKarachiClock);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [stageImgFailed, setStageImgFailed] = useState(false);

  // Access code verification state
  const [accessCode, setAccessCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Admin schedule edit form state
  const [matchDate, setMatchDate] = useState(schedule?.matchDate || '');
  const [matchTime, setMatchTime] = useState(schedule?.matchTime || '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveClock(getLiveKarachiClock());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (schedule) {
      setMatchDate(schedule.matchDate);
      setMatchTime(schedule.matchTime);
    }
  }, [schedule]);

  const handleVerifyCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) {
      setAuthError('Enter the Admin Access Code to unlock Match Time settings.');
      return;
    }
    setVerifying(true);
    setAuthError(null);
    try {
      const result = await verifyAdminAccessCode(accessCode);
      setAccessCode('');
      onAdminAuthenticated(result.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Access code verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSaveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const updated = await adminUpdateSchedule(adminToken, {
        matchDate,
        matchTime,
      });
      onScheduleUpdated(updated);
      setSaveMessage('Match Date & Match Time saved and visible to all visitors.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save match time.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="schedule" className="py-14 sm:py-20 border-b border-[#D4AF37]/15 bg-[#09080C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#D4AF37] uppercase mb-2">
              Official Match Schedule · Asia/Karachi
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#FBF6EE]"
              style={{ textWrap: 'balance' }}
            >
              MATCH TIME
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen((prev) => !prev);
              setAuthError(null);
              setSaveMessage(null);
              setSaveError(null);
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D4AF37]/45 bg-[#141016] hover:bg-[#1E161D] hover:border-[#D4AF37]/80 text-[#F5C451] text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <Settings className="w-4 h-4" />
            <span>
              {settingsOpen
                ? 'Close Settings'
                : adminToken
                  ? 'Match Time Settings'
                  : 'ENTER CODE'}
            </span>
          </button>
        </div>

        {/* Public Time Display Card */}
        <div className="throne-card-3d rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Visual Stage Panel */}
          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full overflow-hidden border-b lg:border-b-0 lg:border-r border-[#D4AF37]/15">
            {!stageImgFailed ? (
              <img
                src="/src/assets/images/stage_crimson_gold_1796494461649.jpg"
                alt="THRONE OFFICIAL tournament hall schedule backdrop"
                referrerPolicy="no-referrer"
                onError={() => setStageImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#23090D] to-[#0B0A0E]" />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B0A0E] via-[#0B0A0E]/55 to-transparent"
            />
            <div className="absolute bottom-5 left-5 right-5">
              <p className="text-xs text-[#E5C158] font-medium mb-1">
                Current Pakistan Standard Time
              </p>
              <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#FBF6EE]">
                {liveClock.timeText}
              </p>
              <p className="text-xs text-[#C8C0B4] mt-0.5">
                {liveClock.dateText} · Asia/Karachi (PKT)
              </p>
            </div>
          </div>

          {/* Official Public Schedule Details */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            {loading || !schedule ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-6 w-2/3 bg-white/10 rounded" />
                <div className="h-12 w-full bg-white/10 rounded" />
                <div className="h-4 w-3/4 bg-white/10 rounded" />
              </div>
            ) : (
              <>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8A29E] mb-2">
                    <span>Public Schedule</span>
                    <span aria-hidden="true">·</span>
                    <span>Timezone: Asia/Karachi (PKT)</span>
                    <span aria-hidden="true">·</span>
                    <span>Admin Controlled</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FBF6EE] mb-5">
                    {schedule.eventTitle}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                    <div className="p-4 rounded-xl bg-[#070709] border border-[#D4AF37]/25">
                      <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-medium mb-1.5">
                        <Calendar className="w-4 h-4" />
                        <span>Match Date</span>
                      </div>
                      <p className="text-base sm:text-lg font-semibold text-[#FBF6EE]">
                        {schedule.formattedDate}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#9C958C] mt-1">
                        {schedule.matchDate}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#070709] border border-[#D4AF37]/25">
                      <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-medium mb-1.5">
                        <Clock className="w-4 h-4" />
                        <span>Match Start Time (PKT)</span>
                      </div>
                      <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#F5C451]">
                        {schedule.formattedTime}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#9C958C] mt-1">
                        {schedule.matchTime} · Asia/Karachi
                      </p>
                    </div>
                  </div>

                  {schedule.notes && (
                    <p className="text-sm text-[#D6D0C6] leading-relaxed border-t border-white/10 pt-4">
                      {schedule.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9C958C] border-t border-white/10 pt-4">
                  <span>Only an authorized Admin can modify this schedule.</span>
                  <span className="font-mono-tabular">
                    Last updated:{' '}
                    {new Intl.DateTimeFormat('en-US', {
                      timeZone: 'Asia/Karachi',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(schedule.updatedAt))}{' '}
                    PKT
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Admin Match Time Settings Gate & Editor */}
        {settingsOpen && (
          <div className="mt-6 throne-card-3d rounded-2xl p-6 sm:p-8 border-[#991B1B]/60">
            <div className="flex items-center justify-between gap-4 mb-5 pb-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-[#D4AF37]" />
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#FBF6EE]">
                  Match Time Settings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close Match Time Settings"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9C958C] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!adminToken ? (
              <form onSubmit={handleVerifyCode} className="max-w-md space-y-4">
                <p className="text-sm text-[#D6D0C6]">
                  Enter the Admin Access Code to unlock Match Time settings. Code verification is enforced securely on the backend.
                </p>
                <div>
                  <label
                    htmlFor="time-access-code"
                    className="block text-xs font-medium text-[#D6D0C6] mb-1.5"
                  >
                    Access Code
                  </label>
                  <input
                    id="time-access-code"
                    type="password"
                    autoComplete="off"
                    autoFocus
                    value={accessCode}
                    onChange={(e) => {
                      setAccessCode(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="Enter access code"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#070709] border border-[#D4AF37]/30 text-[#FBF6EE] placeholder:text-[#6B6661] text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                  />
                  {authError && (
                    <p role="alert" className="mt-2 text-xs text-[#F87171] font-medium flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>{authError}</span>
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#991B1B] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-sm font-semibold border border-[#D4AF37]/45 cursor-pointer transition-colors"
                >
                  {verifying ? 'Verifying...' : 'UNLOCK MATCH TIME'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveSchedule} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[#E5C158] font-medium flex items-center gap-2">
                    <Check className="w-4 h-4" />
                    <span>Authorized · Set Match Date and Match Time (Asia/Karachi)</span>
                  </p>
                  <button
                    type="button"
                    onClick={onOpenFullAdmin}
                    className="text-xs font-semibold text-[#F5C451] hover:underline underline-offset-4 cursor-pointer min-h-[36px]"
                  >
                    Open Full Admin Dashboard
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                  <div>
                    <label
                      htmlFor="schedule-date"
                      className="block text-xs font-medium text-[#D6D0C6] mb-1.5"
                    >
                      Match Date
                    </label>
                    <input
                      id="schedule-date"
                      type="date"
                      required
                      value={matchDate}
                      onChange={(e) => setMatchDate(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 py-2 rounded-xl bg-[#070709] border border-[#D4AF37]/30 text-[#FBF6EE] text-sm font-mono-tabular focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="schedule-time"
                      className="block text-xs font-medium text-[#D6D0C6] mb-1.5"
                    >
                      Match Time
                    </label>
                    <input
                      id="schedule-time"
                      type="time"
                      required
                      value={matchTime}
                      onChange={(e) => setMatchTime(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 py-2 rounded-xl bg-[#070709] border border-[#D4AF37]/30 text-[#FBF6EE] text-sm font-mono-tabular focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                    />
                  </div>
                </div>

                {saveError && (
                  <p role="alert" className="text-xs text-[#F87171] font-medium">
                    {saveError}
                  </p>
                )}
                {saveMessage && (
                  <p className="text-xs text-emerald-400 font-medium">{saveMessage}</p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[46px] px-7 py-2.5 rounded-xl bg-gradient-to-r from-[#991B1B] to-[#B91C1C] hover:from-[#B91C1C] hover:to-[#DC2626] disabled:opacity-60 text-white text-sm font-semibold tracking-wider border border-[#D4AF37]/50 cursor-pointer transition-all"
                  >
                    {saving ? 'SAVING...' : 'SAVE'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
