import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral fallback secret for HMAC signing if SESSION_SECRET is not injected
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const CODE_SALT = 'throne_pkt_salt_2026';
const DEFAULT_CODE_DIGEST_HEX = '58f6de6f80c04e92fc6b138ce034714002b8f5a4969554dcd5cd7e6273cbc732';

const DATA_DIR = path.resolve(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.resolve(DATA_DIR, 'throne.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS slots (
    slot_number INTEGER PRIMARY KEY CHECK (slot_number >= 1 AND slot_number <= 15),
    status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'PENDING', 'CONFIRMED', 'REJECTED')),
    payment_status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID', 'PAID')),
    is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
    squad_name TEXT NOT NULL DEFAULT '',
    igl_name TEXT NOT NULL DEFAULT '',
    rusher_name TEXT NOT NULL DEFAULT '',
    sniper_name TEXT NOT NULL DEFAULT '',
    support_name TEXT NOT NULL DEFAULT '',
    gmail TEXT NOT NULL DEFAULT '',
    registered_at TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS league_schedule (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    event_title TEXT NOT NULL,
    match_date TEXT NOT NULL,
    match_time TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
    notes TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS registration_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_number INTEGER NOT NULL,
    action TEXT NOT NULL,
    squad_name TEXT NOT NULL DEFAULT '',
    gmail TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
`);

// Migrate legacy slots table constraints safely if an older DB file exists
const existingSlotsTable = db
  .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'slots'")
  .get() as { sql?: string } | undefined;

if (
  existingSlotsTable?.sql &&
  (!existingSlotsTable.sql.includes("'REJECTED'") || !existingSlotsTable.sql.includes("'UNPAID'"))
) {
  db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE slots_migrated (
      slot_number INTEGER PRIMARY KEY CHECK (slot_number >= 1 AND slot_number <= 15),
      status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'PENDING', 'CONFIRMED', 'REJECTED')),
      payment_status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID', 'PAID')),
      is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
      squad_name TEXT NOT NULL DEFAULT '',
      igl_name TEXT NOT NULL DEFAULT '',
      rusher_name TEXT NOT NULL DEFAULT '',
      sniper_name TEXT NOT NULL DEFAULT '',
      support_name TEXT NOT NULL DEFAULT '',
      gmail TEXT NOT NULL DEFAULT '',
      registered_at TEXT,
      updated_at TEXT
    );

    INSERT INTO slots_migrated (
      slot_number, status, payment_status, is_published,
      squad_name, igl_name, rusher_name, sniper_name, support_name, gmail,
      registered_at, updated_at
    )
    SELECT
      slot_number,
      CASE UPPER(status)
        WHEN 'PENDING' THEN 'PENDING'
        WHEN 'CONFIRMED' THEN 'CONFIRMED'
        WHEN 'REJECTED' THEN 'REJECTED'
        ELSE 'AVAILABLE'
      END,
      CASE UPPER(payment_status)
        WHEN 'VERIFIED' THEN 'PAID'
        WHEN 'PAID' THEN 'PAID'
        ELSE 'UNPAID'
      END,
      is_published,
      squad_name, igl_name, rusher_name, sniper_name, support_name, gmail,
      registered_at, updated_at
    FROM slots;

    DROP TABLE slots;
    ALTER TABLE slots_migrated RENAME TO slots;
    COMMIT;
  `);
}

// Seed exactly 15 League Room Slots (01-15)
const insertSlotStmt = db.prepare(`
  INSERT OR IGNORE INTO slots (slot_number, status, payment_status, is_published)
  VALUES (?, 'AVAILABLE', 'UNPAID', 0)
`);
for (let i = 1; i <= 15; i += 1) {
  insertSlotStmt.run(i);
}

// Seed default league schedule in Asia/Karachi
const existingSchedule = db.prepare('SELECT id FROM league_schedule WHERE id = 1').get();
if (!existingSchedule) {
  const nowPkt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  db.prepare(`
    INSERT INTO league_schedule (id, event_title, match_date, match_time, timezone, notes, updated_at)
    VALUES (1, ?, ?, ?, 'Asia/Karachi', ?, ?)
  `).run(
    'THRONE OFFICIAL League Room',
    nowPkt,
    '21:00',
    'Room ID and password are shared privately with confirmed squads 15 minutes before match start.',
    new Date().toISOString()
  );
}

interface SlotRow {
  slot_number: number;
  status: 'AVAILABLE' | 'PENDING' | 'CONFIRMED' | 'REJECTED';
  payment_status: 'UNPAID' | 'PAID';
  is_published: number;
  squad_name: string;
  igl_name: string;
  rusher_name: string;
  sniper_name: string;
  support_name: string;
  gmail: string;
  registered_at: string | null;
  updated_at: string | null;
}

interface ScheduleRow {
  id: number;
  event_title: string;
  match_date: string;
  match_time: string;
  timezone: string;
  notes: string;
  updated_at: string;
}

interface LogRow {
  id: number;
  slot_number: number;
  action: string;
  squad_name: string;
  gmail: string;
  details: string;
  created_at: string;
}

// Rate limiter for admin code verification
const verifyAttempts = new Map<string, { count: number; resetAt: number }>();

function checkVerifyRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = verifyAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    verifyAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 15) {
    return false;
  }
  entry.count += 1;
  return true;
}

function resetVerifyRateLimit(ip: string): void {
  verifyAttempts.delete(ip);
}

function verifyAccessCode(submittedCode: string): boolean {
  const normalized = submittedCode.trim();
  if (!normalized || normalized.length > 128) return false;

  const envCode = process.env.ADMIN_ACCESS_CODE?.trim();
  const submittedDigest = crypto
    .createHash('sha256')
    .update(`${CODE_SALT}:${normalized}`)
    .digest();

  const expectedDigest = envCode
    ? crypto.createHash('sha256').update(`${CODE_SALT}:${envCode}`).digest()
    : Buffer.from(DEFAULT_CODE_DIGEST_HEX, 'hex');

  if (submittedDigest.length !== expectedDigest.length) return false;
  return crypto.timingSafeEqual(submittedDigest, expectedDigest);
}

function createAdminToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 4 * 60 * 60 * 1000; // 4 hours
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: expiresAt, nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${signature}`, expiresAt };
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'admin') return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization is required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Invalid or expired admin session. Please re-enter the access code.' });
    return;
  }
  next();
}

function isValidGmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const normalized = value.trim().toLowerCase();
  if (normalized.length < 11 || normalized.length > 100) return false;
  return /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@gmail\.com$/i.test(normalized);
}

function sanitizePlayerField(value: unknown, minLen = 2, maxLen = 40): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().replace(/\s+/g, ' ');
  if (cleaned.length < minLen || cleaned.length > maxLen) return null;
  return cleaned;
}

function parseSlotNumber(raw: string | string[] | undefined): number | null {
  if (typeof raw !== 'string' || !/^\d{1,2}$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 15) return null;
  return num;
}

function formatPktSchedule(matchDate: string, matchTime: string) {
  const dateParts = matchDate.split('-').map(Number);
  const timeParts = matchTime.split(':').map(Number);
  if (dateParts.length !== 3 || timeParts.length !== 2) {
    return { formattedDate: matchDate, formattedTime: matchTime };
  }
  const [y, m, d] = dateParts;
  const [hh, mm] = timeParts;
  // Build UTC timestamp corresponding to Asia/Karachi (+05:00)
  const utcMs = Date.UTC(y, m - 1, d, hh - 5, mm, 0);
  const dt = new Date(utcMs);
  if (Number.isNaN(dt.getTime())) {
    return { formattedDate: matchDate, formattedTime: matchTime };
  }
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(dt);

  const formattedTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(dt);

  return { formattedDate, formattedTime };
}

function toPublicSlot(row: SlotRow) {
  const isOccupied = row.status !== 'AVAILABLE';
  const isPublished = row.is_published === 1;

  // Keep player details strictly private unless Admin explicitly publishes them
  return {
    slotNumber: row.slot_number,
    slotLabel: String(row.slot_number).padStart(2, '0'),
    status: row.status,
    isPublished,
    squadName: isOccupied && isPublished ? row.squad_name : null,
    roster:
      isOccupied && isPublished
        ? {
            iglName: row.igl_name,
            rusherName: row.rusher_name,
            sniperName: row.sniper_name,
            supportName: row.support_name,
          }
        : null,
    registeredAt: isOccupied ? row.registered_at : null,
  };
}

function toAdminSlot(row: SlotRow) {
  return {
    slotNumber: row.slot_number,
    slotLabel: String(row.slot_number).padStart(2, '0'),
    status: row.status,
    paymentStatus: row.payment_status,
    isPublished: row.is_published === 1,
    squadName: row.squad_name,
    iglName: row.igl_name,
    rusherName: row.rusher_name,
    sniperName: row.sniper_name,
    supportName: row.support_name,
    gmail: row.gmail,
    registeredAt: row.registered_at,
    updatedAt: row.updated_at,
  };
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public: Get all 15 slots (redacts private player details unless published by Admin)
app.get('/api/slots', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM slots ORDER BY slot_number ASC')
    .all() as unknown as SlotRow[];
  res.json({ slots: rows.map(toPublicSlot) });
});

// Public: Register a squad into an Available slot
app.post('/api/slots/:slotNumber/register', (req, res) => {
  const slotNumber = parseSlotNumber(req.params.slotNumber);
  if (slotNumber === null) {
    res.status(400).json({ error: 'Invalid slot number. Choose a slot between 01 and 15.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  if (!isValidGmail(body?.gmail)) {
    res.status(400).json({ error: 'A valid Gmail address ending in @gmail.com is required.' });
    return;
  }
  const gmail = body.gmail.trim().toLowerCase();

  const squadName = sanitizePlayerField(body?.squadName, 2, 40);
  const iglName = sanitizePlayerField(body?.iglName, 2, 32);
  const rusherName = sanitizePlayerField(body?.rusherName, 2, 32);
  const sniperName = sanitizePlayerField(body?.sniperName, 2, 32);
  const supportName = sanitizePlayerField(body?.supportName, 2, 32);

  if (!squadName || !iglName || !rusherName || !sniperName || !supportName) {
    res.status(400).json({
      error:
        'All five names (Squad Name, IGL Name, Rusher Name, Sniper Name, Support Name) are required (2–40 characters each).',
    });
    return;
  }

  const nowIso = new Date().toISOString();

  try {
    db.exec('BEGIN IMMEDIATE');

    const existing = db
      .prepare('SELECT status FROM slots WHERE slot_number = ?')
      .get(slotNumber) as { status: string } | undefined;

    if (!existing) {
      db.exec('ROLLBACK');
      res.status(404).json({ error: 'League room slot not found.' });
      return;
    }

    if (existing.status !== 'AVAILABLE') {
      db.exec('ROLLBACK');
      res.status(409).json({
        error: `Slot ${String(slotNumber).padStart(2, '0')} is already occupied (${existing.status}). Duplicate registrations are not permitted.`,
      });
      return;
    }

    const updateResult = db
      .prepare(`
        UPDATE slots
        SET
          status = 'PENDING',
          payment_status = 'UNPAID',
          is_published = 0,
          squad_name = ?,
          igl_name = ?,
          rusher_name = ?,
          sniper_name = ?,
          support_name = ?,
          gmail = ?,
          registered_at = ?,
          updated_at = ?
        WHERE slot_number = ? AND status = 'AVAILABLE'
      `)
      .run(
        squadName,
        iglName,
        rusherName,
        sniperName,
        supportName,
        gmail,
        nowIso,
        nowIso,
        slotNumber
      );

    if (updateResult.changes !== 1) {
      db.exec('ROLLBACK');
      res.status(409).json({
        error: `Slot ${String(slotNumber).padStart(2, '0')} could not be reserved because it is no longer available.`,
      });
      return;
    }

    db.prepare(`
      INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
      VALUES (?, 'REGISTERED', ?, ?, 'Squad registered with PENDING status', ?)
    `).run(slotNumber, squadName, gmail, nowIso);

    db.exec('COMMIT');

    const updatedRow = db
      .prepare('SELECT * FROM slots WHERE slot_number = ?')
      .get(slotNumber) as unknown as SlotRow;

    res.status(201).json({
      slot: toPublicSlot(updatedRow),
      receipt: {
        slotNumber,
        slotLabel: String(slotNumber).padStart(2, '0'),
        gmail,
        squadName,
        iglName,
        rusherName,
        sniperName,
        supportName,
        status: 'PENDING',
        registeredAt: nowIso,
      },
    });
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Unable to save squad registration. Please try again.' });
  }
});

// Public: Get current league schedule in Asia/Karachi
app.get('/api/schedule', (_req, res) => {
  const row = db
    .prepare('SELECT * FROM league_schedule WHERE id = 1')
    .get() as unknown as ScheduleRow;
  const formatted = formatPktSchedule(row.match_date, row.match_time);
  res.json({
    schedule: {
      eventTitle: row.event_title,
      matchDate: row.match_date,
      matchTime: row.match_time,
      timezone: 'Asia/Karachi',
      notes: row.notes,
      updatedAt: row.updated_at,
      formattedDate: formatted.formattedDate,
      formattedTime: formatted.formattedTime,
    },
  });
});

// Admin: Verify access code (HAMDANKHAN) strictly on backend
app.post('/api/admin/verify', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkVerifyRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Too many failed access code attempts. Please wait 10 minutes before trying again.',
    });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const code = typeof body?.accessCode === 'string' ? body.accessCode : '';

  if (!verifyAccessCode(code)) {
    res.status(401).json({ error: 'Invalid access code. Access denied.' });
    return;
  }

  resetVerifyRateLimit(clientIp);
  const session = createAdminToken();
  res.json({
    authorized: true,
    token: session.token,
    expiresAt: session.expiresAt,
  });
});

// Admin: Check session token validity
app.get('/api/admin/session', requireAdmin, (_req, res) => {
  res.json({ authorized: true });
});

// Admin: Get all 15 slots with full private player & payment details + recent logs
app.get('/api/admin/slots', requireAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM slots ORDER BY slot_number ASC')
    .all() as unknown as SlotRow[];
  const logs = db
    .prepare('SELECT * FROM registration_logs ORDER BY id DESC LIMIT 30')
    .all() as unknown as LogRow[];

  res.json({
    slots: rows.map(toAdminSlot),
    logs: logs.map((l) => ({
      id: l.id,
      slotNumber: l.slot_number,
      action: l.action,
      squadName: l.squad_name,
      gmail: l.gmail,
      details: l.details,
      createdAt: l.created_at,
    })),
  });
});

// Admin: Update public Time Section (Asia/Karachi)
app.put('/api/admin/schedule', requireAdmin, (req, res) => {
  const currentSchedule = db
    .prepare('SELECT * FROM league_schedule WHERE id = 1')
    .get() as unknown as ScheduleRow;

  const body = req.body as Record<string, unknown>;
  const matchDate = typeof body?.matchDate === 'string' ? body.matchDate.trim() : '';
  const matchTime = typeof body?.matchTime === 'string' ? body.matchTime.trim() : '';
  const eventTitle =
    body?.eventTitle !== undefined
      ? sanitizePlayerField(body.eventTitle, 3, 80) || currentSchedule.event_title
      : currentSchedule.event_title;
  const notes =
    typeof body?.notes === 'string'
      ? body.notes.trim().slice(0, 240)
      : currentSchedule.notes;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(matchDate)) {
    res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
    return;
  }

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(matchTime)) {
    res.status(400).json({ error: 'Invalid time format. Use 24-hour HH:MM.' });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE league_schedule
    SET event_title = ?, match_date = ?, match_time = ?, timezone = 'Asia/Karachi', notes = ?, updated_at = ?
    WHERE id = 1
  `).run(eventTitle, matchDate, matchTime, notes, nowIso);

  db.prepare(`
    INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
    VALUES (0, 'SCHEDULE_UPDATED', ?, '', ?, ?)
  `).run(eventTitle, `${matchDate} ${matchTime} Asia/Karachi`, nowIso);

  const row = db
    .prepare('SELECT * FROM league_schedule WHERE id = 1')
    .get() as unknown as ScheduleRow;
  const formatted = formatPktSchedule(row.match_date, row.match_time);

  res.json({
    schedule: {
      eventTitle: row.event_title,
      matchDate: row.match_date,
      matchTime: row.match_time,
      timezone: 'Asia/Karachi',
      notes: row.notes,
      updatedAt: row.updated_at,
      formattedDate: formatted.formattedDate,
      formattedTime: formatted.formattedTime,
    },
  });
});

// Admin: Edit squad/player details, availability, payment status, or publish visibility
app.patch('/api/admin/slots/:slotNumber', requireAdmin, (req, res) => {
  const slotNumber = parseSlotNumber(req.params.slotNumber);
  if (slotNumber === null) {
    res.status(400).json({ error: 'Invalid slot number.' });
    return;
  }

  const current = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow | undefined;

  if (!current) {
    res.status(404).json({ error: 'Slot not found.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const nowIso = new Date().toISOString();

  // If resetting to AVAILABLE, clear squad data cleanly
  if (body.status === 'AVAILABLE') {
    db.prepare(`
      UPDATE slots
      SET
        status = 'AVAILABLE',
        payment_status = 'UNPAID',
        is_published = 0,
        squad_name = '',
        igl_name = '',
        rusher_name = '',
        sniper_name = '',
        support_name = '',
        gmail = '',
        registered_at = NULL,
        updated_at = ?
      WHERE slot_number = ?
    `).run(nowIso, slotNumber);

    db.prepare(`
      INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
      VALUES (?, 'SLOT_MADE_AVAILABLE', ?, ?, 'Slot cleared and made AVAILABLE by Admin', ?)
    `).run(slotNumber, current.squad_name, current.gmail, nowIso);

    const updated = db
      .prepare('SELECT * FROM slots WHERE slot_number = ?')
      .get(slotNumber) as unknown as SlotRow;
    res.json({ slot: toAdminSlot(updated) });
    return;
  }

  const nextStatus =
    body.status === 'PENDING' ||
    body.status === 'CONFIRMED' ||
    body.status === 'REJECTED'
      ? body.status
      : current.status === 'AVAILABLE'
        ? 'PENDING'
        : current.status;

  const nextPaymentStatus =
    body.paymentStatus === 'UNPAID' || body.paymentStatus === 'PAID'
      ? body.paymentStatus
      : current.payment_status;

  const nextPublished =
    typeof body.isPublished === 'boolean'
      ? body.isPublished
        ? 1
        : 0
      : current.is_published;

  const nextSquadName =
    body.squadName !== undefined
      ? sanitizePlayerField(body.squadName, 2, 40)
      : current.squad_name;
  const nextIglName =
    body.iglName !== undefined
      ? sanitizePlayerField(body.iglName, 2, 32)
      : current.igl_name;
  const nextRusherName =
    body.rusherName !== undefined
      ? sanitizePlayerField(body.rusherName, 2, 32)
      : current.rusher_name;
  const nextSniperName =
    body.sniperName !== undefined
      ? sanitizePlayerField(body.sniperName, 2, 32)
      : current.sniper_name;
  const nextSupportName =
    body.supportName !== undefined
      ? sanitizePlayerField(body.supportName, 2, 32)
      : current.support_name;

  let nextGmail = current.gmail;
  if (body.gmail !== undefined) {
    if (!isValidGmail(body.gmail)) {
      res.status(400).json({ error: 'Gmail must be a valid @gmail.com address.' });
      return;
    }
    nextGmail = body.gmail.trim().toLowerCase();
  }

  if (
    !nextSquadName ||
    !nextIglName ||
    !nextRusherName ||
    !nextSniperName ||
    !nextSupportName ||
    !isValidGmail(nextGmail)
  ) {
    res.status(400).json({
      error: 'All five squad/player names and a valid @gmail.com address are required.',
    });
    return;
  }

  const registeredAt = current.registered_at || nowIso;

  db.prepare(`
    UPDATE slots
    SET
      status = ?,
      payment_status = ?,
      is_published = ?,
      squad_name = ?,
      igl_name = ?,
      rusher_name = ?,
      sniper_name = ?,
      support_name = ?,
      gmail = ?,
      registered_at = ?,
      updated_at = ?
    WHERE slot_number = ?
  `).run(
    nextStatus,
    nextPaymentStatus,
    nextPublished,
    nextSquadName ?? '',
    nextIglName ?? '',
    nextRusherName ?? '',
    nextSniperName ?? '',
    nextSupportName ?? '',
    nextGmail,
    registeredAt,
    nowIso,
    slotNumber
  );

  db.prepare(`
    INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
    VALUES (?, 'SLOT_UPDATED', ?, ?, ?, ?)
  `).run(
    slotNumber,
    nextSquadName ?? '',
    nextGmail,
    `Status: ${nextStatus}, Payment: ${nextPaymentStatus}, Published: ${nextPublished === 1 ? 'Yes' : 'No'}`,
    nowIso
  );

  const updated = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow;
  res.json({ slot: toAdminSlot(updated) });
});

// Admin: Approve registration (CONFIRMED)
app.post('/api/admin/slots/:slotNumber/approve', requireAdmin, (req, res) => {
  const slotNumber = parseSlotNumber(req.params.slotNumber);
  if (slotNumber === null) {
    res.status(400).json({ error: 'Invalid slot number.' });
    return;
  }
  const current = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow | undefined;

  if (!current || current.status === 'AVAILABLE') {
    res.status(400).json({ error: 'No squad registration exists in this slot to approve.' });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE slots
    SET status = 'CONFIRMED', updated_at = ?
    WHERE slot_number = ?
  `).run(nowIso, slotNumber);

  db.prepare(`
    INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
    VALUES (?, 'APPROVED', ?, ?, 'Squad registration approved (CONFIRMED)', ?)
  `).run(slotNumber, current.squad_name, current.gmail, nowIso);

  const updated = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow;
  res.json({ slot: toAdminSlot(updated) });
});

// Admin: Reject registration (sets status to REJECTED while keeping record visible to Admin)
app.post('/api/admin/slots/:slotNumber/reject', requireAdmin, (req, res) => {
  const slotNumber = parseSlotNumber(req.params.slotNumber);
  if (slotNumber === null) {
    res.status(400).json({ error: 'Invalid slot number.' });
    return;
  }
  const current = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow | undefined;

  if (!current || current.status === 'AVAILABLE') {
    res.status(400).json({ error: 'Slot is currently AVAILABLE with no registration to reject.' });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE slots
    SET status = 'REJECTED', is_published = 0, updated_at = ?
    WHERE slot_number = ?
  `).run(nowIso, slotNumber);

  db.prepare(`
    INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
    VALUES (?, 'REJECTED', ?, ?, 'Registration marked REJECTED by Admin', ?)
  `).run(slotNumber, current.squad_name, current.gmail, nowIso);

  const updated = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow;
  res.json({ slot: toAdminSlot(updated) });
});

// Admin: Kick/remove registered player and make slot AVAILABLE again
app.post('/api/admin/slots/:slotNumber/kick', requireAdmin, (req, res) => {
  const slotNumber = parseSlotNumber(req.params.slotNumber);
  if (slotNumber === null) {
    res.status(400).json({ error: 'Invalid slot number.' });
    return;
  }
  const current = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow | undefined;

  if (!current || current.status === 'AVAILABLE') {
    res.status(400).json({ error: 'Slot is already AVAILABLE.' });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE slots
    SET
      status = 'AVAILABLE',
      payment_status = 'UNPAID',
      is_published = 0,
      squad_name = '',
      igl_name = '',
      rusher_name = '',
      sniper_name = '',
      support_name = '',
      gmail = '',
      registered_at = NULL,
      updated_at = ?
    WHERE slot_number = ?
  `).run(nowIso, slotNumber);

  db.prepare(`
    INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
    VALUES (?, 'KICKED', ?, ?, 'Squad kicked and slot made AVAILABLE again', ?)
  `).run(slotNumber, current.squad_name, current.gmail, nowIso);

  const updated = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow;
  res.json({ slot: toAdminSlot(updated) });
});

// Admin: Manually mark payment as PAID or UNPAID (marking PAID confirms registration status)
app.post('/api/admin/slots/:slotNumber/payment', requireAdmin, (req, res) => {
  const slotNumber = parseSlotNumber(req.params.slotNumber);
  if (slotNumber === null) {
    res.status(400).json({ error: 'Invalid slot number.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const paymentStatus = body?.paymentStatus;
  if (paymentStatus !== 'PAID' && paymentStatus !== 'UNPAID') {
    res.status(400).json({ error: 'Payment status must be PAID or UNPAID.' });
    return;
  }

  const current = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow | undefined;
  if (!current || current.status === 'AVAILABLE') {
    res.status(400).json({ error: 'Cannot update payment for an unoccupied slot.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const nextStatus = paymentStatus === 'PAID' ? 'CONFIRMED' : current.status;

  db.prepare(`
    UPDATE slots
    SET payment_status = ?, status = ?, updated_at = ?
    WHERE slot_number = ?
  `).run(paymentStatus, nextStatus, nowIso, slotNumber);

  db.prepare(`
    INSERT INTO registration_logs (slot_number, action, squad_name, gmail, details, created_at)
    VALUES (?, 'PAYMENT_UPDATED', ?, ?, ?, ?)
  `).run(
    slotNumber,
    current.squad_name,
    current.gmail,
    `Payment marked ${paymentStatus} (Status: ${nextStatus})`,
    nowIso
  );

  const updated = db
    .prepare('SELECT * FROM slots WHERE slot_number = ?')
    .get(slotNumber) as unknown as SlotRow;
  res.json({ slot: toAdminSlot(updated) });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THRONE OFFICIAL server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
