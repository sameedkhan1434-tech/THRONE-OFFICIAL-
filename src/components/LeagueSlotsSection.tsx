import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  Shield,
  ShieldX,
  Users,
  X,
} from 'lucide-react';
import {
  buildWhatsAppRegistrationUrl,
  registerSquadInSlot,
} from '../lib/api';
import type { PublicSlot, RegistrationReceipt, SlotStatus } from '../types';

interface LeagueSlotsSectionProps {
  slots: PublicSlot[];
  loading: boolean;
  sessionGmail: string;
  onRegistrationComplete: (updatedSlot: PublicSlot) => void;
}

type FilterTab = 'All' | SlotStatus;

interface SlotFormValues {
  squadName: string;
  iglName: string;
  rusherName: string;
  sniperName: string;
  supportName: string;
}

const EMPTY_FORM: SlotFormValues = {
  squadName: '',
  iglName: '',
  rusherName: '',
  sniperName: '',
  supportName: '',
};

export function LeagueSlotsSection({
  slots,
  loading,
  sessionGmail,
  onRegistrationComplete,
}: LeagueSlotsSectionProps) {
  const [filter, setFilter] = useState<FilterTab>('All');
  const [activeSlotNumber, setActiveSlotNumber] = useState<number | null>(null);
  const [formsBySlot, setFormsBySlot] = useState<Record<number, SlotFormValues>>({});
  const [submittingSlot, setSubmittingSlot] = useState<number | null>(null);
  const [slotErrors, setSlotErrors] = useState<Record<number, string>>({});
  const [receipt, setReceipt] = useState<RegistrationReceipt | null>(null);

  const filteredSlots = slots.filter((slot) =>
    filter === 'All' ? true : slot.status === filter
  );

  const getFormValues = (slotNumber: number): SlotFormValues =>
    formsBySlot[slotNumber] ?? EMPTY_FORM;

  const updateFormField = (
    slotNumber: number,
    field: keyof SlotFormValues,
    value: string
  ) => {
    setFormsBySlot((prev) => ({
      ...prev,
      [slotNumber]: {
        ...(prev[slotNumber] ?? EMPTY_FORM),
        [field]: value,
      },
    }));
    if (slotErrors[slotNumber]) {
      setSlotErrors((prev) => {
        const next = { ...prev };
        delete next[slotNumber];
        return next;
      });
    }
  };

  const handleRegisterSubmit = async (e: FormEvent, slotNumber: number) => {
    e.preventDefault();
    const values = getFormValues(slotNumber);
    const trimmed = {
      squadName: values.squadName.trim(),
      iglName: values.iglName.trim(),
      rusherName: values.rusherName.trim(),
      sniperName: values.sniperName.trim(),
      supportName: values.supportName.trim(),
    };

    if (
      !trimmed.squadName ||
      !trimmed.iglName ||
      !trimmed.rusherName ||
      !trimmed.sniperName ||
      !trimmed.supportName
    ) {
      setSlotErrors((prev) => ({
        ...prev,
        [slotNumber]:
          'All five names (Squad Name, IGL Name, Rusher Name, Sniper Name, Support Name) are required.',
      }));
      return;
    }

    setSubmittingSlot(slotNumber);
    setSlotErrors((prev) => {
      const next = { ...prev };
      delete next[slotNumber];
      return next;
    });

    try {
      const result = await registerSquadInSlot(slotNumber, {
        gmail: sessionGmail,
        ...trimmed,
      });
      onRegistrationComplete(result.slot);
      setReceipt(result.receipt);
      setActiveSlotNumber(null);

      // Directly open WhatsApp (923178856038) with prepared message; user sends it in WhatsApp
      const waUrl = buildWhatsAppRegistrationUrl(result.receipt);
      const anchor = document.createElement('a');
      anchor.href = waUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch (err) {
      setSlotErrors((prev) => ({
        ...prev,
        [slotNumber]:
          err instanceof Error ? err.message : 'Unable to complete registration.',
      }));
    } finally {
      setSubmittingSlot(null);
    }
  };

  const availableCount = slots.filter((s) => s.status === 'AVAILABLE').length;
  const pendingCount = slots.filter((s) => s.status === 'PENDING').length;
  const confirmedCount = slots.filter((s) => s.status === 'CONFIRMED').length;
  const rejectedCount = slots.filter((s) => s.status === 'REJECTED').length;

  return (
    <section id="slots" className="py-14 sm:py-20 border-b border-[#D4AF37]/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#D4AF37] uppercase mb-2">
              League Room Allocation · Slots 01–15
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#FBF6EE]"
              style={{ textWrap: 'balance' }}
            >
              15 League Room Slots
            </h2>
            <p className="text-sm text-[#B8B1A7] mt-2 max-w-2xl">
              Select an available slot, complete all five squad fields, and click SUBMIT SLOT to save your entry and prepare your WhatsApp registration message.
            </p>
          </div>

          {/* Interactive Filter Controls */}
          <div
            role="tablist"
            aria-label="Filter League Room slots by status"
            className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#110E13] border border-[#D4AF37]/20 self-start"
          >
            {(
              [
                { key: 'All', label: `All (${slots.length})` },
                { key: 'AVAILABLE', label: `AVAILABLE (${availableCount})` },
                { key: 'PENDING', label: `PENDING (${pendingCount})` },
                { key: 'CONFIRMED', label: `CONFIRMED (${confirmedCount})` },
                { key: 'REJECTED', label: `REJECTED (${rejectedCount})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.key)}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#991B1B] text-white border border-[#D4AF37]/45'
                      : 'text-[#B8B1A7] hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Post-Registration Confirmation + WhatsApp Dispatch Panel (No Payment Instructions) */}
        {receipt && (
          <div
            role="region"
            aria-label="Registration confirmation"
            className="mb-8 throne-card-3d rounded-2xl p-6 sm:p-8 border-[#D4AF37]/60"
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-semibold text-[#F5C451] uppercase tracking-wider mb-1">
                  Slot {receipt.slotLabel} Saved · Status: {receipt.status}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FBF6EE]">
                  {receipt.squadName} Registration Submitted
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                aria-label="Dismiss confirmation"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9C958C] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-4 sm:p-5 rounded-xl bg-[#070709] border border-white/10 space-y-2 text-sm">
                <p className="text-xs text-[#D4AF37] font-semibold uppercase tracking-wider mb-2">
                  Prepared Squad Details
                </p>
                <p className="text-[#D6D0C6]">
                  <span className="text-[#9C958C]">Slot Number:</span>{' '}
                  <span className="font-mono-tabular font-bold text-[#F5C451]">
                    {receipt.slotLabel}
                  </span>
                </p>
                <p className="text-[#D6D0C6]">
                  <span className="text-[#9C958C]">Gmail Address:</span> {receipt.gmail}
                </p>
                <p className="text-[#D6D0C6]">
                  <span className="text-[#9C958C]">Squad Name:</span> {receipt.squadName}
                </p>
                <p className="text-[#D6D0C6]">
                  <span className="text-[#9C958C]">IGL Name:</span> {receipt.iglName}
                </p>
                <p className="text-[#D6D0C6]">
                  <span className="text-[#9C958C]">Rusher Name:</span> {receipt.rusherName}
                </p>
                <p className="text-[#D6D0C6]">
                  <span className="text-[#9C958C]">Sniper Name:</span> {receipt.sniperName}
                </p>
                <p className="text-[#D6D0C6]">
                  <span className="text-[#9C958C]">Support Name:</span> {receipt.supportName}
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-xl bg-[#070709] border border-[#D4AF37]/30 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs text-[#F5C451] font-semibold uppercase tracking-wider mb-2">
                    Send Prepared Message on WhatsApp
                  </p>
                  <p className="text-sm text-[#D6D0C6] mb-3 leading-relaxed">
                    Your slot details are saved in the database with <strong>PENDING</strong> status and WhatsApp has been opened with your pre-filled registration message.
                  </p>
                  <p className="text-xs text-[#9C958C] leading-relaxed">
                    Opening WhatsApp prepares your message only and does not send it automatically—please tap Send inside WhatsApp to deliver your registration to the Admin. Only the Admin can update your slot status after review.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={buildWhatsAppRegistrationUrl(receipt)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#991B1B] to-[#B91C1C] hover:from-[#B91C1C] hover:to-[#DC2626] text-white text-sm font-semibold border border-[#D4AF37]/50 inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <span>Open WhatsApp</span>
                    <ExternalLink className="w-4 h-4 text-[#F5C451]" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 15 League Room Slots Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 rounded-2xl bg-[#110E13] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filteredSlots.length === 0 ? (
          <div className="throne-card-3d rounded-2xl p-10 text-center">
            <p className="text-base font-medium text-[#D6D0C6]">
              No League Room slots currently have status {filter}.
            </p>
            <button
              type="button"
              onClick={() => setFilter('All')}
              className="mt-4 min-h-[44px] px-5 py-2 rounded-xl border border-[#D4AF37]/40 text-[#F5C451] text-sm font-semibold cursor-pointer"
            >
              Show All 15 Slots
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSlots.map((slot) => {
              const isFormOpen = activeSlotNumber === slot.slotNumber;
              const formValues = getFormValues(slot.slotNumber);
              const formError = slotErrors[slot.slotNumber];
              const isSubmitting = submittingSlot === slot.slotNumber;

              const statusIcon =
                slot.status === 'CONFIRMED' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : slot.status === 'PENDING' ? (
                  <Clock className="w-4 h-4 text-[#F5C451] shrink-0" />
                ) : slot.status === 'REJECTED' ? (
                  <ShieldX className="w-4 h-4 text-[#F87171] shrink-0" />
                ) : (
                  <Shield className="w-4 h-4 text-[#D4AF37] shrink-0" />
                );

              const statusTextColor =
                slot.status === 'CONFIRMED'
                  ? 'text-emerald-400'
                  : slot.status === 'PENDING'
                    ? 'text-[#F5C451]'
                    : slot.status === 'REJECTED'
                      ? 'text-[#F87171]'
                      : 'text-[#E7E2D9]';

              const cardBorderClass =
                slot.status === 'CONFIRMED'
                  ? 'border-emerald-500/35'
                  : slot.status === 'PENDING'
                    ? 'border-[#D4AF37]/45'
                    : slot.status === 'REJECTED'
                      ? 'border-[#DC2626]/50'
                      : '';

              return (
                <article
                  key={slot.slotNumber}
                  className={`throne-card-3d rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 ${cardBorderClass}`}
                >
                  <div>
                    {/* Top Row: Slot Number + Status Label */}
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
                      <span className="font-mono-tabular text-lg sm:text-xl font-bold text-[#F5C451]">
                        Slot {slot.slotLabel}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold tracking-wide ${statusTextColor}`}
                      >
                        {statusIcon}
                        <span>{slot.status}</span>
                      </span>
                    </div>

                    {/* Slot Body */}
                    {slot.status === 'AVAILABLE' ? (
                      <div className="pt-4">
                        <p className="text-sm font-semibold text-[#FBF6EE] mb-1">
                          Open League Room Slot
                        </p>
                        <p className="text-xs text-[#A8A29E] leading-relaxed">
                          Requires Squad Name, IGL Name, Rusher Name, Sniper Name, and Support Name.
                        </p>

                        {/* Dedicated Per-Slot Registration Form */}
                        {isFormOpen && (
                          <form
                            onSubmit={(e) => handleRegisterSubmit(e, slot.slotNumber)}
                            noValidate
                            className="mt-4 pt-4 border-t border-[#D4AF37]/20 space-y-3"
                          >
                            <div className="text-xs text-[#A8A29E]">
                              Gmail: <span className="text-[#FBF6EE]">{sessionGmail}</span>
                            </div>

                            {(
                              [
                                {
                                  key: 'squadName',
                                  label: '1. Squad Name',
                                  placeholder: 'Enter Squad Name',
                                },
                                {
                                  key: 'iglName',
                                  label: '2. IGL Name',
                                  placeholder: 'In-Game Leader Name',
                                },
                                {
                                  key: 'rusherName',
                                  label: '3. Rusher Name',
                                  placeholder: 'Primary Rusher Name',
                                },
                                {
                                  key: 'sniperName',
                                  label: '4. Sniper Name',
                                  placeholder: 'Sniper Player Name',
                                },
                                {
                                  key: 'supportName',
                                  label: '5. Support Name',
                                  placeholder: 'Support Player Name',
                                },
                              ] as const
                            ).map((field) => (
                              <div key={field.key}>
                                <label
                                  htmlFor={`slot-${slot.slotNumber}-${field.key}`}
                                  className="block text-xs font-medium text-[#D6D0C6] mb-1"
                                >
                                  {field.label}
                                </label>
                                <input
                                  id={`slot-${slot.slotNumber}-${field.key}`}
                                  type="text"
                                  required
                                  maxLength={field.key === 'squadName' ? 40 : 32}
                                  value={formValues[field.key]}
                                  onChange={(e) =>
                                    updateFormField(
                                      slot.slotNumber,
                                      field.key,
                                      e.target.value
                                    )
                                  }
                                  placeholder={field.placeholder}
                                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#070709] border border-[#D4AF37]/25 text-[#FBF6EE] placeholder:text-[#6B6661] text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                                />
                              </div>
                            ))}

                            {formError && (
                              <p role="alert" className="text-xs text-[#F87171] font-medium">
                                {formError}
                              </p>
                            )}

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="submit"
                                disabled={isSubmitting}
                                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#991B1B] to-[#B91C1C] hover:from-[#B91C1C] hover:to-[#DC2626] disabled:opacity-60 text-white text-xs sm:text-sm font-bold tracking-wide border border-[#D4AF37]/45 cursor-pointer"
                              >
                                {isSubmitting ? 'SUBMITTING...' : 'SUBMIT SLOT'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveSlotNumber(null)}
                                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-white/15 text-xs text-[#C8C0B4] hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    ) : (
                      <div className="pt-4 space-y-3">
                        {slot.status === 'REJECTED' ? (
                          <div className="pt-1 flex items-center gap-2 text-xs text-[#FCA5A5]">
                            <ShieldX className="w-4 h-4 text-[#F87171] shrink-0" />
                            <span>
                              Registration rejected by Admin. Only Admin can reopen this slot.
                            </span>
                          </div>
                        ) : slot.isPublished && slot.squadName && slot.roster ? (
                          <div className="pt-1 space-y-1.5 text-xs sm:text-sm">
                            <p className="font-semibold text-[#F5C451] flex items-center gap-1.5 mb-2">
                              <Users className="w-4 h-4 shrink-0" />
                              <span className="truncate">{slot.squadName}</span>
                            </p>
                            <p className="text-[#D6D0C6]">
                              <span className="text-[#9C958C]">IGL:</span>{' '}
                              {slot.roster.iglName}
                            </p>
                            <p className="text-[#D6D0C6]">
                              <span className="text-[#9C958C]">Rusher:</span>{' '}
                              {slot.roster.rusherName}
                            </p>
                            <p className="text-[#D6D0C6]">
                              <span className="text-[#9C958C]">Sniper:</span>{' '}
                              {slot.roster.sniperName}
                            </p>
                            <p className="text-[#D6D0C6]">
                              <span className="text-[#9C958C]">Support:</span>{' '}
                              {slot.roster.supportName}
                            </p>
                          </div>
                        ) : (
                          <div className="pt-1 flex items-center gap-2 text-xs text-[#A8A29E]">
                            <Lock className="w-4 h-4 text-[#D4AF37]/80 shrink-0" />
                            <span>
                              Squad registered · Details private until published by Admin
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer Action */}
                  <div className="pt-2">
                    {slot.status === 'AVAILABLE' ? (
                      !isFormOpen && (
                        <button
                          type="button"
                          onClick={() => setActiveSlotNumber(slot.slotNumber)}
                          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#991B1B] hover:from-[#B91C1C] hover:to-[#DC2626] text-white text-sm font-semibold border border-[#D4AF37]/45 transition-all cursor-pointer"
                        >
                          Register Slot {slot.slotLabel}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B0A0E] border border-white/10 text-[#7A746C] text-xs sm:text-sm font-medium cursor-not-allowed"
                      >
                        Slot {slot.slotLabel} · {slot.status}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
