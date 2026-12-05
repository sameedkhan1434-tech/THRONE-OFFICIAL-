import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldX,
  UserX,
  X,
} from 'lucide-react';
import {
  adminApproveSlot,
  adminKickSlot,
  adminPatchSlot,
  adminRejectSlot,
  adminUpdatePayment,
  adminUpdateSchedule,
  fetchAdminSlots,
  verifyAdminAccessCode,
} from '../lib/api';
import type {
  ActivityLog,
  AdminSlot,
  LeagueSchedule,
  PaymentStatus,
  SlotStatus,
} from '../types';

interface AdminDashboardModalProps {
  open: boolean;
  onClose: () => void;
  adminToken: string | null;
  onAdminAuthenticated: (token: string) => void;
  onAdminLogout: () => void;
  schedule: LeagueSchedule | null;
  onPublicDataRefresh: () => Promise<void>;
  onScheduleUpdated: (schedule: LeagueSchedule) => void;
}

type AdminTab = 'slots' | 'schedule' | 'logs';
type SlotFilter = 'All' | SlotStatus;

interface EditSlotDraft {
  slotNumber: number;
  status: SlotStatus;
  paymentStatus: PaymentStatus;
  isPublished: boolean;
  squadName: string;
  iglName: string;
  rusherName: string;
  sniperName: string;
  supportName: string;
  gmail: string;
}

export function AdminDashboardModal({
  open,
  onClose,
  adminToken,
  onAdminAuthenticated,
  onAdminLogout,
  schedule,
  onPublicDataRefresh,
  onScheduleUpdated,
}: AdminDashboardModalProps) {
  const [accessCode, setAccessCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('slots');
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('All');
  const [adminSlots, setAdminSlots] = useState<AdminSlot[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busySlot, setBusySlot] = useState<number | null>(null);

  // Edit modal/drawer state
  const [editDraft, setEditDraft] = useState<EditSlotDraft | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Schedule editor state
  const [eventTitle, setEventTitle] = useState('');
  const [matchDate, setMatchDate] = useState('');
  const [matchTime, setMatchTime] = useState('');
  const [notes, setNotes] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!adminToken) return;
    setLoadingData(true);
    setActionError(null);
    try {
      const data = await fetchAdminSlots(adminToken);
      setAdminSlots(data.slots);
      setLogs(data.logs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load admin dashboard.';
      setActionError(msg);
      if (msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('expired')) {
        onAdminLogout();
      }
    } finally {
      setLoadingData(false);
    }
  }, [adminToken, onAdminLogout]);

  useEffect(() => {
    if (open && adminToken) {
      void loadAdminData();
    }
  }, [open, adminToken, loadAdminData]);

  useEffect(() => {
    if (schedule) {
      setEventTitle(schedule.eventTitle);
      setMatchDate(schedule.matchDate);
      setMatchTime(schedule.matchTime);
      setNotes(schedule.notes);
    }
  }, [schedule]);

  if (!open) return null;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) {
      setAuthError('Enter the Admin Access Code.');
      return;
    }
    setVerifying(true);
    setAuthError(null);
    try {
      const result = await verifyAdminAccessCode(accessCode);
      setAccessCode('');
      onAdminAuthenticated(result.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const runSlotAction = async (
    slotNumber: number,
    fn: () => Promise<AdminSlot>,
    successMsg: string
  ) => {
    setBusySlot(slotNumber);
    setActionError(null);
    setActionNotice(null);
    try {
      await fn();
      await Promise.all([loadAdminData(), onPublicDataRefresh()]);
      setActionNotice(successMsg);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusySlot(null);
    }
  };

  const openEditor = (slot: AdminSlot) => {
    setEditDraft({
      slotNumber: slot.slotNumber,
      status: slot.status === 'AVAILABLE' ? 'PENDING' : slot.status,
      paymentStatus: slot.paymentStatus,
      isPublished: slot.isPublished,
      squadName: slot.squadName,
      iglName: slot.iglName,
      rusherName: slot.rusherName,
      sniperName: slot.sniperName,
      supportName: slot.supportName,
      gmail: slot.gmail,
    });
    setActionError(null);
    setActionNotice(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editDraft) return;
    setSavingEdit(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await adminPatchSlot(adminToken, editDraft.slotNumber, {
        status: editDraft.status,
        paymentStatus: editDraft.paymentStatus,
        isPublished: editDraft.isPublished,
        squadName: editDraft.squadName,
        iglName: editDraft.iglName,
        rusherName: editDraft.rusherName,
        sniperName: editDraft.sniperName,
        supportName: editDraft.supportName,
        gmail: editDraft.gmail,
      });
      await Promise.all([loadAdminData(), onPublicDataRefresh()]);
      setActionNotice(
        `Slot ${String(editDraft.slotNumber).padStart(2, '0')} updated successfully.`
      );
      setEditDraft(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save slot edits.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSchedule(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const updated = await adminUpdateSchedule(adminToken, {
        eventTitle,
        matchDate,
        matchTime,
        notes,
      });
      onScheduleUpdated(updated);
      await loadAdminData();
      setActionNotice('Public Match Time updated in Asia/Karachi.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update schedule.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const filteredSlots = adminSlots.filter((s) =>
    slotFilter === 'All' ? true : s.status === slotFilter
  );

  const availableCount = adminSlots.filter((s) => s.status === 'AVAILABLE').length;
  const pendingCount = adminSlots.filter((s) => s.status === 'PENDING').length;
  const confirmedCount = adminSlots.filter((s) => s.status === 'CONFIRMED').length;
  const rejectedCount = adminSlots.filter((s) => s.status === 'REJECTED').length;
  const paidCount = adminSlots.filter((s) => s.paymentStatus === 'PAID').length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="THRONE OFFICIAL Admin Dashboard"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-3 sm:p-6"
    >
      <div className="w-full max-w-6xl throne-card-3d rounded-2xl my-2 sm:my-6 overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 sm:px-8 py-4 sm:py-5 border-b border-[#D4AF37]/20 bg-[#0B0A0E] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-[#D4AF37] shrink-0" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#FBF6EE]">
                THRONE OFFICIAL Admin Dashboard
              </h2>
              <p className="text-xs text-[#9C958C]">
                Backend-protected management for all 15 slots, payments, and Match Time
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {adminToken && (
              <button
                type="button"
                onClick={onAdminLogout}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#D4AF37]/40 text-xs font-medium text-[#D6D0C6] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lock Console</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Dashboard"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-white/15 text-[#D6D0C6] hover:text-white hover:bg-white/5 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Gate or Authorized Console */}
        {!adminToken ? (
          <div className="p-6 sm:p-10 max-w-md mx-auto">
            <h3 className="font-display text-xl font-bold text-[#FBF6EE] mb-2">
              Admin Authorization Required
            </h3>
            <p className="text-sm text-[#B8B1A7] mb-6">
              Enter your Admin Access Code to unlock all 15 slots, squad registrations, manual payment confirmation, and Match Time controls.
            </p>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-modal-code"
                  className="block text-xs font-medium text-[#D6D0C6] mb-1.5"
                >
                  Access Code
                </label>
                <input
                  id="admin-modal-code"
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
                className="w-full min-h-[48px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#991B1B] to-[#B91C1C] hover:from-[#B91C1C] hover:to-[#DC2626] disabled:opacity-60 text-white text-sm font-semibold border border-[#D4AF37]/45 cursor-pointer"
              >
                {verifying ? 'Verifying...' : 'Enter Admin Dashboard'}
              </button>
            </form>
          </div>
        ) : (
          <div className="p-5 sm:p-8 space-y-6">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              <div className="p-4 rounded-xl bg-[#070709] border border-white/10">
                <p className="text-xs text-[#9C958C]">AVAILABLE</p>
                <p className="font-mono-tabular text-2xl font-bold text-[#FBF6EE] mt-1">
                  {String(availableCount).padStart(2, '0')} / 15
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#070709] border border-[#D4AF37]/35">
                <p className="text-xs text-[#9C958C]">PENDING</p>
                <p className="font-mono-tabular text-2xl font-bold text-[#F5C451] mt-1">
                  {String(pendingCount).padStart(2, '0')}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#070709] border border-emerald-500/30">
                <p className="text-xs text-[#9C958C]">CONFIRMED</p>
                <p className="font-mono-tabular text-2xl font-bold text-emerald-400 mt-1">
                  {String(confirmedCount).padStart(2, '0')}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#070709] border border-[#DC2626]/40">
                <p className="text-xs text-[#9C958C]">REJECTED</p>
                <p className="font-mono-tabular text-2xl font-bold text-[#F87171] mt-1">
                  {String(rejectedCount).padStart(2, '0')}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#070709] border border-[#D4AF37]/30 col-span-2 sm:col-span-1">
                <p className="text-xs text-[#9C958C]">PAID Squads</p>
                <p className="font-mono-tabular text-2xl font-bold text-[#F5C451] mt-1">
                  {String(paidCount).padStart(2, '0')}
                </p>
              </div>
            </div>

            {/* Admin Workspace Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'slots', label: '15 Slots & Registrations' },
                    { key: 'schedule', label: 'Match Time Settings' },
                    { key: 'logs', label: 'Activity Logs' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                      activeTab === tab.key
                        ? 'bg-[#991B1B] text-white border border-[#D4AF37]/45'
                        : 'bg-[#0D0B10] text-[#B8B1A7] hover:text-white border border-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void loadAdminData()}
                disabled={loadingData}
                className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#D4AF37]/30 text-xs font-semibold text-[#F5C451] hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {actionError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#1F0B0E] border border-[#DC2626]/60 text-xs sm:text-sm text-[#FCA5A5]"
              >
                {actionError}
              </div>
            )}
            {actionNotice && (
              <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs sm:text-sm text-emerald-300 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{actionNotice}</span>
              </div>
            )}

            {/* Inline Slot Editor */}
            {editDraft && (
              <form
                onSubmit={handleSaveEdit}
                className="p-5 sm:p-6 rounded-2xl bg-[#070709] border border-[#D4AF37]/50 space-y-4"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#F5C451]">
                    Edit Slot {String(editDraft.slotNumber).padStart(2, '0')} Details
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditDraft(null)}
                    className="min-h-[36px] px-3 rounded-lg border border-white/15 text-xs text-[#C8C0B4] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">Squad Name</label>
                    <input
                      type="text"
                      required={editDraft.status !== 'AVAILABLE'}
                      value={editDraft.squadName}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, squadName: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">IGL Name</label>
                    <input
                      type="text"
                      required={editDraft.status !== 'AVAILABLE'}
                      value={editDraft.iglName}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, iglName: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">Rusher Name</label>
                    <input
                      type="text"
                      required={editDraft.status !== 'AVAILABLE'}
                      value={editDraft.rusherName}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, rusherName: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">Sniper Name</label>
                    <input
                      type="text"
                      required={editDraft.status !== 'AVAILABLE'}
                      value={editDraft.sniperName}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, sniperName: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">Support Name</label>
                    <input
                      type="text"
                      required={editDraft.status !== 'AVAILABLE'}
                      value={editDraft.supportName}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, supportName: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">
                      Gmail Address
                    </label>
                    <input
                      type="email"
                      required={editDraft.status !== 'AVAILABLE'}
                      value={editDraft.gmail}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, gmail: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">
                      Slot Status
                    </label>
                    <select
                      value={editDraft.status}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          status: e.target.value as SlotStatus,
                        })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    >
                      <option value="AVAILABLE">AVAILABLE (Clear & Reopen)</option>
                      <option value="PENDING">PENDING</option>
                      <option value="CONFIRMED">CONFIRMED</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[#C8C0B4] mb-1">
                      Payment Status
                    </label>
                    <select
                      value={editDraft.paymentStatus}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          paymentStatus: e.target.value as PaymentStatus,
                        })
                      }
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    >
                      <option value="UNPAID">UNPAID</option>
                      <option value="PAID">PAID</option>
                    </select>
                  </div>

                  <div className="flex items-end">
                    <label className="w-full min-h-[44px] px-3 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 flex items-center gap-2.5 text-sm text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editDraft.isPublished}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, isPublished: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#D4AF37]"
                      />
                      <span>Publish roster publicly</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#991B1B] hover:bg-[#B91C1C] text-white text-sm font-semibold border border-[#D4AF37]/45 cursor-pointer"
                  >
                    {savingEdit ? 'Saving...' : 'Save Slot Changes'}
                  </button>
                </div>
              </form>
            )}

            {/* Tab 1: 15 Slots Management */}
            {activeTab === 'slots' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {(['All', 'PENDING', 'CONFIRMED', 'REJECTED', 'AVAILABLE'] as const).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setSlotFilter(f)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          slotFilter === f
                            ? 'bg-[#D4AF37] text-[#070709] font-semibold'
                            : 'bg-[#070709] text-[#B8B1A7] border border-white/10 hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    )
                  )}
                </div>

                <div className="space-y-3">
                  {filteredSlots.map((slot) => {
                    const isBusy = busySlot === slot.slotNumber;
                    return (
                      <div
                        key={slot.slotNumber}
                        className="p-4 sm:p-5 rounded-xl bg-[#070709] border border-white/10 hover:border-[#D4AF37]/30 transition-colors"
                      >
                        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2.5 text-sm">
                              <span className="font-mono-tabular font-bold text-[#F5C451]">
                                Slot {slot.slotLabel}
                              </span>
                              <span aria-hidden="true" className="text-[#524D47]">
                                ·
                              </span>
                              <span
                                className={`font-bold inline-flex items-center gap-1 ${
                                  slot.status === 'CONFIRMED'
                                    ? 'text-emerald-400'
                                    : slot.status === 'PENDING'
                                      ? 'text-[#F5C451]'
                                      : slot.status === 'REJECTED'
                                        ? 'text-[#F87171]'
                                        : 'text-[#A8A29E]'
                                }`}
                              >
                                {slot.status === 'CONFIRMED' ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : slot.status === 'REJECTED' ? (
                                  <ShieldX className="w-3.5 h-3.5" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5" />
                                )}
                                <span>{slot.status}</span>
                              </span>
                              <span aria-hidden="true" className="text-[#524D47]">
                                ·
                              </span>
                              <span
                                className={`text-xs font-bold ${
                                  slot.paymentStatus === 'PAID'
                                    ? 'text-emerald-400'
                                    : 'text-[#FCA5A5]'
                                }`}
                              >
                                Payment: {slot.paymentStatus}
                              </span>
                              {slot.status !== 'AVAILABLE' && (
                                <>
                                  <span aria-hidden="true" className="text-[#524D47]">
                                    ·
                                  </span>
                                  <span className="text-xs text-[#9C958C]">
                                    {slot.isPublished ? 'Public Roster' : 'Private Roster'}
                                  </span>
                                </>
                              )}
                            </div>

                            {slot.status === 'AVAILABLE' ? (
                              <p className="text-xs text-[#7A746C]">
                                Unoccupied League Room slot ready for registration.
                              </p>
                            ) : (
                              <div className="text-xs sm:text-sm text-[#D6D0C6] space-y-1 pt-1">
                                <p>
                                  <strong className="text-white">{slot.squadName}</strong>{' '}
                                  <span className="text-[#9C958C]">({slot.gmail})</span>
                                </p>
                                <p className="text-xs text-[#B8B1A7]">
                                  IGL: <span className="text-[#FBF6EE]">{slot.iglName}</span>{' '}
                                  · Rusher:{' '}
                                  <span className="text-[#FBF6EE]">{slot.rusherName}</span> ·
                                  Sniper:{' '}
                                  <span className="text-[#FBF6EE]">{slot.sniperName}</span> ·
                                  Support:{' '}
                                  <span className="text-[#FBF6EE]">{slot.supportName}</span>
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Per-slot Admin Controls */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {slot.status !== 'AVAILABLE' && (
                              <>
                                {slot.status !== 'CONFIRMED' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void runSlotAction(
                                        slot.slotNumber,
                                        () => adminApproveSlot(adminToken, slot.slotNumber),
                                        `Slot ${slot.slotLabel} approved (CONFIRMED).`
                                      )
                                    }
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                )}

                                {slot.status !== 'REJECTED' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void runSlotAction(
                                        slot.slotNumber,
                                        () => adminRejectSlot(adminToken, slot.slotNumber),
                                        `Slot ${slot.slotLabel} marked REJECTED.`
                                      )
                                    }
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#7F1D1D]/80 hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void runSlotAction(
                                      slot.slotNumber,
                                      () =>
                                        adminUpdatePayment(
                                          adminToken,
                                          slot.slotNumber,
                                          slot.paymentStatus === 'PAID' ? 'UNPAID' : 'PAID'
                                        ),
                                      slot.paymentStatus === 'PAID'
                                        ? `Slot ${slot.slotLabel} marked UNPAID.`
                                        : `Slot ${slot.slotLabel} marked PAID and CONFIRMED.`
                                    )
                                  }
                                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                    slot.paymentStatus === 'PAID'
                                      ? 'border border-emerald-500/40 text-emerald-300 hover:bg-white/5'
                                      : 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#070709]'
                                  }`}
                                >
                                  <DollarSign className="w-3.5 h-3.5" />
                                  <span>
                                    {slot.paymentStatus === 'PAID'
                                      ? 'MARK AS UNPAID'
                                      : 'MARK AS PAID'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void runSlotAction(
                                      slot.slotNumber,
                                      () =>
                                        adminPatchSlot(adminToken, slot.slotNumber, {
                                          isPublished: !slot.isPublished,
                                        }),
                                      `Slot ${slot.slotLabel} roster visibility updated.`
                                    )
                                  }
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 text-[#D6D0C6] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  {slot.isPublished ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Hide Roster</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Publish Roster</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditor(slot)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 text-[#D6D0C6] hover:text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void runSlotAction(
                                      slot.slotNumber,
                                      () => adminKickSlot(adminToken, slot.slotNumber),
                                      `Slot ${slot.slotLabel} player removed and slot made AVAILABLE.`
                                    )
                                  }
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DC2626]/45 text-[#FCA5A5] hover:bg-[#7F1D1D]/40 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Kick / Make Available</span>
                                </button>
                              </>
                            )}

                            {slot.status === 'AVAILABLE' && (
                              <button
                                type="button"
                                onClick={() => openEditor(slot)}
                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#D4AF37]/30 text-[#E5C158] hover:bg-white/5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Assign Squad</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 2: Public Match Time Settings */}
            {activeTab === 'schedule' && (
              <form
                onSubmit={handleSaveSchedule}
                className="p-5 sm:p-6 rounded-2xl bg-[#070709] border border-white/10 space-y-5"
              >
                <div>
                  <h3 className="font-display text-lg font-bold text-[#FBF6EE] mb-1">
                    Manage Public Match Time (Asia/Karachi)
                  </h3>
                  <p className="text-xs text-[#9C958C]">
                    Updates are saved permanently in the database and shown immediately to all visitors.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#D6D0C6] mb-1.5">
                      Event Title
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={eventTitle}
                      onChange={(e) => setEventTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#D6D0C6] mb-1.5">
                      Match Date (PKT)
                    </label>
                    <input
                      type="date"
                      required
                      value={matchDate}
                      onChange={(e) => setMatchDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm font-mono-tabular text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#D6D0C6] mb-1.5">
                      Match Time (24h Asia/Karachi)
                    </label>
                    <input
                      type="time"
                      required
                      value={matchTime}
                      onChange={(e) => setMatchTime(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm font-mono-tabular text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#D6D0C6] mb-1.5">
                    Public Match Notes
                  </label>
                  <textarea
                    rows={3}
                    maxLength={240}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#110E13] border border-[#D4AF37]/25 text-sm text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#991B1B] to-[#B91C1C] hover:from-[#B91C1C] hover:to-[#DC2626] text-white text-sm font-semibold border border-[#D4AF37]/45 cursor-pointer"
                >
                  {savingSchedule ? 'Updating Schedule...' : 'SAVE MATCH TIME'}
                </button>
              </form>
            )}

            {/* Tab 3: Activity Logs */}
            {activeTab === 'logs' && (
              <div className="rounded-xl bg-[#070709] border border-white/10 overflow-hidden">
                {logs.length === 0 ? (
                  <p className="p-6 text-sm text-[#9C958C]">No activity recorded yet.</p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-mono-tabular font-bold text-[#F5C451] mr-2">
                            {log.slotNumber > 0
                              ? `Slot ${String(log.slotNumber).padStart(2, '0')}`
                              : 'Schedule'}
                          </span>
                          <span className="font-semibold text-white mr-2">
                            {log.action}
                          </span>
                          {log.squadName && (
                            <span className="text-[#D6D0C6] mr-2">{log.squadName}</span>
                          )}
                          <span className="text-[#9C958C]">{log.details}</span>
                        </div>
                        <span className="font-mono-tabular text-[#7A746C] shrink-0">
                          {new Intl.DateTimeFormat('en-US', {
                            timeZone: 'Asia/Karachi',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          }).format(new Date(log.createdAt))}{' '}
                          PKT
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
