import cookieParser from 'cookie-parser';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  ActivityLog,
  AppSettings,
  BudgetCategory,
  EventRecord,
  Expense,
  Guest,
  NotificationItem,
  SafeUser,
  ScheduleSession,
  SeatingData,
  SessionRecord,
  Task,
  User,
  Vendor,
} from './src/types.ts';
import {
  addMoney,
  isValidNonNegativeMoney,
  subMoney,
  sumMoney,
  timeToMinutes,
} from './src/lib/money.ts';
import {
  createId,
  ensureDirectories,
  generateSessionToken,
  hashPassword,
  mutateJson,
  readJsonSync,
  UPLOADS_DIR,
  verifyPassword,
  writeJson,
} from './server/storage.ts';
import { buildSeedData, DEFAULT_SETTINGS } from './server/seedData.ts';
import { streamEventSpherePdf } from './server/pdfReport.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE = 'eventsphere_session';

const FILES = {
  users: 'users.json',
  sessions: 'sessions.json',
  events: 'events.json',
  guests: 'guests.json',
  seating: 'seating.json',
  vendors: 'vendors.json',
  budgets: 'budgets.json',
  expenses: 'expenses.json',
  schedules: 'schedules.json',
  tasks: 'tasks.json',
  activities: 'activities.json',
  settings: 'settings.json',
};

function sanitizeUser(user: User): SafeUser {
  const { passwordHash: _pw, salt: _s, ...safe } = user;
  return safe;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function ensureInitialSeed(): void {
  ensureDirectories();
  const seed = buildSeedData();
  readJsonSync<User[]>(FILES.users, seed.users);
  readJsonSync<SessionRecord[]>(FILES.sessions, []);
  readJsonSync<EventRecord[]>(FILES.events, seed.events);
  readJsonSync<Guest[]>(FILES.guests, seed.guests);
  readJsonSync<SeatingData>(FILES.seating, seed.seating);
  readJsonSync<Vendor[]>(FILES.vendors, seed.vendors);
  readJsonSync<BudgetCategory[]>(FILES.budgets, seed.budgets);
  readJsonSync<Expense[]>(FILES.expenses, seed.expenses);
  readJsonSync<ScheduleSession[]>(FILES.schedules, seed.schedules);
  readJsonSync<Task[]>(FILES.tasks, seed.tasks);
  readJsonSync<ActivityLog[]>(FILES.activities, seed.activities);
  readJsonSync<AppSettings>(FILES.settings, seed.settings);
}

async function logActivity(
  module: ActivityLog['module'],
  action: string,
  detail: string,
  actor: string,
  eventId?: string
): Promise<void> {
  await mutateJson<ActivityLog[]>(FILES.activities, [], (list) => {
    const entry: ActivityLog = {
      id: createId('act'),
      module,
      action,
      detail,
      actor,
      eventId,
      createdAt: new Date().toISOString(),
    };
    return [entry, ...list].slice(0, 250);
  });
}

function getAuthenticatedUser(req: Request): SafeUser | null {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token || typeof token !== 'string') return null;
  const sessions = readJsonSync<SessionRecord[]>(FILES.sessions, []);
  const session = sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    return null;
  }
  const users = readJsonSync<User[]>(FILES.users, []);
  const user = users.find((u) => u.id === session.userId);
  return user ? sanitizeUser(user) : null;
}

interface AuthedRequest extends Request {
  user?: SafeUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.user = user;
  next();
}

function detectSessionOverlaps(sessions: ScheduleSession[]): Record<string, string[]> {
  const overlaps: Record<string, string[]> = {};
  const byEventDate = new Map<string, ScheduleSession[]>();
  for (const s of sessions) {
    const key = `${s.eventId}__${s.date}`;
    const arr = byEventDate.get(key) ?? [];
    arr.push(s);
    byEventDate.set(key, arr);
  }
  for (const group of byEventDate.values()) {
    for (let i = 0; i < group.length; i++) {
      const a = group[i];
      const aStart = timeToMinutes(a.startTime);
      const aEnd = timeToMinutes(a.endTime);
      for (let j = i + 1; j < group.length; j++) {
        const b = group[j];
        const bStart = timeToMinutes(b.startTime);
        const bEnd = timeToMinutes(b.endTime);
        if (aStart < bEnd && bStart < aEnd) {
          overlaps[a.id] = [...(overlaps[a.id] ?? []), b.title];
          overlaps[b.id] = [...(overlaps[b.id] ?? []), a.title];
        }
      }
    }
  }
  return overlaps;
}

function computeNotifications(
  events: EventRecord[],
  tasks: Task[],
  expenses: Expense[],
  schedules: ScheduleSession[],
  settings: AppSettings
): NotificationItem[] {
  const today = new Date().toISOString().slice(0, 10);
  const dismissed = new Set(settings.dismissedNotificationIds ?? []);
  const items: NotificationItem[] = [];

  for (const task of tasks) {
    if (task.status !== 'Completed' && task.dueDate && task.dueDate < today) {
      items.push({
        id: `ntf_overdue_${task.id}`,
        title: `Overdue task: ${task.title}`,
        detail: `Due ${task.dueDate} and assigned to ${task.assignee || 'Unassigned'}.`,
        category: 'Task',
        severity: 'danger',
        date: task.dueDate,
        targetPath: '/tasks',
        dismissed: dismissed.has(`ntf_overdue_${task.id}`),
      });
    }
  }

  for (const exp of expenses) {
    const due = subMoney(exp.amount, exp.paidAmount);
    if (due > 0 && exp.status !== 'Paid') {
      const isLate = Boolean(exp.dueDate && exp.dueDate < today);
      items.push({
        id: `ntf_exp_${exp.id}`,
        title: isLate ? `Past due balance: ${exp.title}` : `Outstanding balance: ${exp.title}`,
        detail: `${due.toFixed(2)} ${settings.currency} remaining${exp.dueDate ? `, due ${exp.dueDate}` : ''}.`,
        category: 'Payment',
        severity: isLate ? 'danger' : 'warning',
        date: exp.dueDate || exp.date,
        targetPath: '/budgets',
        dismissed: dismissed.has(`ntf_exp_${exp.id}`),
      });
    }
  }

  const overlaps = detectSessionOverlaps(schedules);
  for (const [sessionId, conflicts] of Object.entries(overlaps)) {
    const s = schedules.find((x) => x.id === sessionId);
    if (!s) continue;
    items.push({
      id: `ntf_ovl_${sessionId}`,
      title: `Schedule overlap: ${s.title}`,
      detail: `Overlaps with ${conflicts.join(', ')} on ${s.date}.`,
      category: 'Schedule',
      severity: 'warning',
      date: s.date,
      targetPath: '/schedules',
      dismissed: dismissed.has(`ntf_ovl_${sessionId}`),
    });
  }

  for (const evt of events) {
    if (evt.status !== 'Completed' && evt.status !== 'Archived' && evt.status !== 'Cancelled' && evt.date >= today) {
      const diffDays = Math.ceil((new Date(evt.date).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 45) {
        items.push({
          id: `ntf_evt_${evt.id}`,
          title: `Upcoming event in ${diffDays} days`,
          detail: `${evt.name} at ${evt.venue} on ${evt.date}.`,
          category: 'Event',
          severity: 'info',
          date: evt.date,
          targetPath: '/events',
          dismissed: dismissed.has(`ntf_evt_${evt.id}`),
        });
      }
    }
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}

function getCookieOptions(req: Request, maxAgeMs: number) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    sameSite: isSecure ? ('none' as const) : ('lax' as const),
    secure: isSecure,
    maxAge: maxAgeMs,
    path: '/',
  };
}

async function startServer() {
  ensureInitialSeed();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Local image upload configuration
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureDirectories();
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
      const safeExt = allowed.includes(ext) ? ext : '.jpg';
      cb(null, `cover_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${safeExt}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
      cb(null, ok);
    },
  });

  // =========================================================================
  // Auth Routes
  // =========================================================================
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    const settings = readJsonSync<AppSettings>(FILES.settings, DEFAULT_SETTINGS);
    res.json({ user, settings });
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const { name, email, password, organization, role } = req.body ?? {};
    const cleanName = String(name ?? '').trim();
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const cleanPassword = String(password ?? '');

    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (cleanPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const users = readJsonSync<User[]>(FILES.users, []);
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { passwordHash, salt } = hashPassword(cleanPassword);
    const newUser: User = {
      id: createId('usr'),
      name: cleanName,
      email: cleanEmail,
      role: String(role ?? 'Event Producer').trim() || 'Event Producer',
      organization: String(organization ?? 'EventSphere Atelier').trim() || 'EventSphere Atelier',
      phone: '',
      passwordHash,
      salt,
      createdAt: new Date().toISOString(),
    };

    await mutateJson<User[]>(FILES.users, [], (list) => [...list, newUser]);

    const settings = readJsonSync<AppSettings>(FILES.settings, DEFAULT_SETTINGS);
    const maxAgeMs = Math.max(1, settings.sessionTimeoutHours || 24) * 60 * 60 * 1000;
    const token = generateSessionToken();
    const session: SessionRecord = {
      token,
      userId: newUser.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + maxAgeMs).toISOString(),
    };
    await mutateJson<SessionRecord[]>(FILES.sessions, [], (list) => [...list, session]);
    await logActivity('auth', 'Registered account', `Created studio account for ${newUser.name}.`, newUser.name);

    res.cookie(SESSION_COOKIE, token, getCookieOptions(req, maxAgeMs));
    res.status(201).json({ user: sanitizeUser(newUser), settings });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const cleanEmail = String(req.body?.email ?? '').trim().toLowerCase();
    const cleanPassword = String(req.body?.password ?? '');
    if (!cleanEmail || !cleanPassword) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const users = readJsonSync<User[]>(FILES.users, []);
    const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || !verifyPassword(cleanPassword, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'Invalid email or password. Please check your credentials and try again.' });
      return;
    }

    const settings = readJsonSync<AppSettings>(FILES.settings, DEFAULT_SETTINGS);
    const maxAgeMs = Math.max(1, settings.sessionTimeoutHours || 24) * 60 * 60 * 1000;
    const token = generateSessionToken();
    const session: SessionRecord = {
      token,
      userId: user.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + maxAgeMs).toISOString(),
    };
    await mutateJson<SessionRecord[]>(FILES.sessions, [], (list) => [
      ...list.filter((s) => new Date(s.expiresAt).getTime() > Date.now()),
      session,
    ]);
    await logActivity('auth', 'Signed in', `${user.name} signed in to the studio.`, user.name);

    res.cookie(SESSION_COOKIE, token, getCookieOptions(req, maxAgeMs));
    res.json({ user: sanitizeUser(user), settings });
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    const token = req.cookies?.[SESSION_COOKIE];
    const user = getAuthenticatedUser(req);
    if (token) {
      await mutateJson<SessionRecord[]>(FILES.sessions, [], (list) => list.filter((s) => s.token !== token));
    }
    if (user) {
      await logActivity('auth', 'Signed out', `${user.name} signed out.`, user.name);
    }
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  app.put('/api/auth/profile', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { name, role, organization, phone } = req.body ?? {};
    const cleanName = String(name ?? '').trim();
    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    let updatedUser: User | undefined;
    await mutateJson<User[]>(FILES.users, [], (list) =>
      list.map((u) => {
        if (u.id === req.user!.id) {
          updatedUser = {
            ...u,
            name: cleanName,
            role: String(role ?? u.role).trim(),
            organization: String(organization ?? u.organization).trim(),
            phone: String(phone ?? u.phone).trim(),
          };
          return updatedUser;
        }
        return u;
      })
    );
    await logActivity('settings', 'Updated profile', `Updated profile details for ${cleanName}.`, cleanName);
    res.json({ user: updatedUser ? sanitizeUser(updatedUser) : req.user });
  });

  app.put('/api/auth/password', requireAuth, async (req: AuthedRequest, res: Response) => {
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    const users = readJsonSync<User[]>(FILES.users, []);
    const target = users.find((u) => u.id === req.user!.id);
    if (!target || !verifyPassword(currentPassword, target.passwordHash, target.salt)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const { passwordHash, salt } = hashPassword(newPassword);
    await mutateJson<User[]>(FILES.users, [], (list) =>
      list.map((u) => (u.id === target.id ? { ...u, passwordHash, salt } : u))
    );
    await logActivity('auth', 'Changed password', `Updated account password for ${target.email}.`, target.name);
    res.json({ ok: true });
  });

  // =========================================================================
  // Local File Uploads
  // =========================================================================
  app.post('/api/uploads', requireAuth, upload.single('image'), (req: AuthedRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Upload failed. Choose a JPG, PNG, or WebP image under 5 MB.' });
      return;
    }
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });

  // =========================================================================
  // Module 1 — Dashboard Summary
  // =========================================================================
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const categoryFilter = String(req.query.category ?? '').trim();
    const statusFilter = String(req.query.status ?? '').trim();
    const fromDate = String(req.query.from ?? '').trim();
    const toDate = String(req.query.to ?? '').trim();

    const allEvents = readJsonSync<EventRecord[]>(FILES.events, []);
    const allGuests = readJsonSync<Guest[]>(FILES.guests, []);
    const allVendors = readJsonSync<Vendor[]>(FILES.vendors, []);
    const allExpenses = readJsonSync<Expense[]>(FILES.expenses, []);
    const allTasks = readJsonSync<Task[]>(FILES.tasks, []);
    const allSchedules = readJsonSync<ScheduleSession[]>(FILES.schedules, []);
    const activities = readJsonSync<ActivityLog[]>(FILES.activities, []);
    const settings = readJsonSync<AppSettings>(FILES.settings, DEFAULT_SETTINGS);

    const events = allEvents.filter((e) => {
      if (categoryFilter && categoryFilter !== 'All' && e.category !== categoryFilter) return false;
      if (statusFilter && statusFilter !== 'All' && e.status !== statusFilter) return false;
      if (fromDate && e.date < fromDate) return false;
      if (toDate && e.date > toDate) return false;
      return true;
    });
    const eventIds = new Set(events.map((e) => e.id));
    const guests = allGuests.filter((g) => eventIds.has(g.eventId));
    const expenses = allExpenses.filter((x) => eventIds.has(x.eventId));
    const tasks = allTasks.filter((t) => eventIds.has(t.eventId));
    const schedules = allSchedules.filter((s) => eventIds.has(s.eventId));

    const today = new Date().toISOString().slice(0, 10);
    const upcomingEvents = events.filter(
      (e) => e.date >= today && e.status !== 'Completed' && e.status !== 'Archived' && e.status !== 'Cancelled'
    );
    const completedEvents = events.filter((e) => e.status === 'Completed');

    const rsvpSummary = {
      Accepted: guests.filter((g) => g.rsvpStatus === 'Accepted').length,
      Pending: guests.filter((g) => g.rsvpStatus === 'Pending').length,
      Maybe: guests.filter((g) => g.rsvpStatus === 'Maybe').length,
      Declined: guests.filter((g) => g.rsvpStatus === 'Declined').length,
    };

    const estimatedBudget = sumMoney(events.map((e) => e.estimatedBudget));
    const totalExpenses = sumMoney(expenses.map((x) => x.amount));
    const totalPaid = sumMoney(expenses.map((x) => x.paidAmount));
