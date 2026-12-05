import type {
  ActivityLog,
  AdminSlot,
  LeagueSchedule,
  PaymentStatus,
  PublicSlot,
  RegistrationReceipt,
  SlotStatus,
} from '../types';

export const WHATSAPP_NUMBER = '923178856038';
export const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029Vb8oJLKDJ6H2AKooDe1a';

export function isValidGmailAddress(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (normalized.length < 11 || normalized.length > 100) return false;
  return /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@gmail\.com$/i.test(normalized);
}

export function buildWhatsAppRegistrationUrl(receipt: RegistrationReceipt): string {
  const lines = [
    '*THRONE OFFICIAL — LEAGUE ROOM REGISTRATION*',
    '',
    `Slot Number: ${receipt.slotLabel}`,
    `Gmail Address: ${receipt.gmail}`,
    `Squad Name: ${receipt.squadName}`,
    `IGL Name: ${receipt.iglName}`,
    `Rusher Name: ${receipt.rusherName}`,
    `Sniper Name: ${receipt.sniperName}`,
    `Support Name: ${receipt.supportName}`,
  ];
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchPublicSlots(): Promise<PublicSlot[]> {
  const res = await fetch('/api/slots');
  const data = await parseJsonResponse<{ slots: PublicSlot[] }>(res);
  return data.slots;
}

export async function fetchSchedule(): Promise<LeagueSchedule> {
  const res = await fetch('/api/schedule');
  const data = await parseJsonResponse<{ schedule: LeagueSchedule }>(res);
  return data.schedule;
}

export async function registerSquadInSlot(
  slotNumber: number,
  payload: {
    gmail: string;
    squadName: string;
    iglName: string;
    rusherName: string;
    sniperName: string;
    supportName: string;
  }
): Promise<{ slot: PublicSlot; receipt: RegistrationReceipt }> {
  const res = await fetch(`/api/slots/${slotNumber}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ slot: PublicSlot; receipt: RegistrationReceipt }>(res);
}

export async function verifyAdminAccessCode(
  accessCode: string
): Promise<{ authorized: boolean; token: string; expiresAt: number }> {
  const res = await fetch('/api/admin/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessCode }),
  });
  return parseJsonResponse<{ authorized: boolean; token: string; expiresAt: number }>(res);
}

export async function fetchAdminSlots(
  token: string
): Promise<{ slots: AdminSlot[]; logs: ActivityLog[] }> {
  const res = await fetch('/api/admin/slots', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse<{ slots: AdminSlot[]; logs: ActivityLog[] }>(res);
}

export async function adminApproveSlot(token: string, slotNumber: number): Promise<AdminSlot> {
  const res = await fetch(`/api/admin/slots/${slotNumber}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ slot: AdminSlot }>(res);
  return data.slot;
}

export async function adminRejectSlot(token: string, slotNumber: number): Promise<AdminSlot> {
  const res = await fetch(`/api/admin/slots/${slotNumber}/reject`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ slot: AdminSlot }>(res);
  return data.slot;
}

export async function adminKickSlot(token: string, slotNumber: number): Promise<AdminSlot> {
  const res = await fetch(`/api/admin/slots/${slotNumber}/kick`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ slot: AdminSlot }>(res);
  return data.slot;
}

export async function adminUpdatePayment(
  token: string,
  slotNumber: number,
  paymentStatus: PaymentStatus
): Promise<AdminSlot> {
  const res = await fetch(`/api/admin/slots/${slotNumber}/payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ paymentStatus }),
  });
  const data = await parseJsonResponse<{ slot: AdminSlot }>(res);
  return data.slot;
}

export async function adminPatchSlot(
  token: string,
  slotNumber: number,
  updates: Partial<{
    status: SlotStatus;
    paymentStatus: PaymentStatus;
    isPublished: boolean;
    squadName: string;
    iglName: string;
    rusherName: string;
    sniperName: string;
    supportName: string;
    gmail: string;
  }>
): Promise<AdminSlot> {
  const res = await fetch(`/api/admin/slots/${slotNumber}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(updates),
  });
  const data = await parseJsonResponse<{ slot: AdminSlot }>(res);
  return data.slot;
}

export async function adminUpdateSchedule(
  token: string,
  payload: {
    eventTitle?: string;
    matchDate: string;
    matchTime: string;
    notes?: string;
  }
): Promise<LeagueSchedule> {
  const res = await fetch('/api/admin/schedule', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ schedule: LeagueSchedule }>(res);
  return data.schedule;
}
