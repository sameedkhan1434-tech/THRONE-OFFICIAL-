export type SlotStatus = 'AVAILABLE' | 'PENDING' | 'CONFIRMED' | 'REJECTED';
export type PaymentStatus = 'UNPAID' | 'PAID';

export interface PublicRoster {
  iglName: string;
  rusherName: string;
  sniperName: string;
  supportName: string;
}

export interface PublicSlot {
  slotNumber: number;
  slotLabel: string;
  status: SlotStatus;
  isPublished: boolean;
  squadName: string | null;
  roster: PublicRoster | null;
  registeredAt: string | null;
}

export interface AdminSlot {
  slotNumber: number;
  slotLabel: string;
  status: SlotStatus;
  paymentStatus: PaymentStatus;
  isPublished: boolean;
  squadName: string;
  iglName: string;
  rusherName: string;
  sniperName: string;
  supportName: string;
  gmail: string;
  registeredAt: string | null;
  updatedAt: string | null;
}

export interface LeagueSchedule {
  eventTitle: string;
  matchDate: string;
  matchTime: string;
  timezone: string;
  notes: string;
  updatedAt: string;
  formattedDate: string;
  formattedTime: string;
}

export interface RegistrationReceipt {
  slotNumber: number;
  slotLabel: string;
  gmail: string;
  squadName: string;
  iglName: string;
  rusherName: string;
  sniperName: string;
  supportName: string;
  status: SlotStatus;
  registeredAt: string;
}

export interface ActivityLog {
  id: number;
  slotNumber: number;
  action: string;
  squadName: string;
  gmail: string;
  details: string;
  createdAt: string;
}
