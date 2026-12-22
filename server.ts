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
    const outstandingPayments = Math.max(0, subMoney(totalExpenses, totalPaid));

    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'Completed')
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
      .slice(0, 6)
      .map((t) => ({
        ...t,
        eventName: allEvents.find((e) => e.id === t.eventId)?.name ?? 'General',
        isOverdue: Boolean(t.dueDate && t.dueDate < today),
      }));

    const categoryBreakdown = Array.from(
      events.reduce((map, e) => {
        map.set(e.category, (map.get(e.category) ?? 0) + 1);
        return map;
      }, new Map<string, number>())
    ).map(([category, count]) => ({ category, count }));

    const budgetByEvent = events.slice(0, 6).map((e) => {
      const actual = sumMoney(expenses.filter((x) => x.eventId === e.id).map((x) => x.amount));
      return {
        name: e.name.length > 22 ? `${e.name.slice(0, 20)}...` : e.name,
        estimated: e.estimatedBudget,
        actual,
      };
    });

    const notifications = computeNotifications(allEvents, allTasks, allExpenses, allSchedules, settings);

    res.json({
      kpis: {
        totalEvents: events.length,
        upcomingEvents: upcomingEvents.length,
        completedEvents: completedEvents.length,
        totalGuests: guests.length,
        checkedInGuests: guests.filter((g) => g.attendanceStatus === 'Checked in').length,
        estimatedBudget,
        totalExpenses,
        totalPaid,
        outstandingPayments,
        openTasks: tasks.filter((t) => t.status !== 'Completed').length,
        overdueTasks: tasks.filter((t) => t.status !== 'Completed' && t.dueDate && t.dueDate < today).length,
        totalVendors: allVendors.length,
      },
      rsvpSummary,
      categoryBreakdown,
      budgetByEvent,
      upcomingEvents: upcomingEvents.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5),
      upcomingDeadlines,
      recentActivities: activities.slice(0, 8),
      calendarEvents: events.map((e) => ({ id: e.id, name: e.name, date: e.date, category: e.category, status: e.status })),
      upcomingSessions: schedules.slice(0, 5),
      unreadNotifications: notifications.filter((n) => !n.dismissed).length,
    });
  });

  // =========================================================================
  // Module 2 — Event Planner CRUD
  // =========================================================================
  app.get('/api/events', requireAuth, (_req: AuthedRequest, res: Response) => {
    const events = readJsonSync<EventRecord[]>(FILES.events, []);
    const guests = readJsonSync<Guest[]>(FILES.guests, []);
    const expenses = readJsonSync<Expense[]>(FILES.expenses, []);
    const tasks = readJsonSync<Task[]>(FILES.tasks, []);

    const enriched = events.map((e) => ({
      ...e,
      guestCount: guests.filter((g) => g.eventId === e.id).length,
      acceptedCount: guests.filter((g) => g.eventId === e.id && g.rsvpStatus === 'Accepted').length,
      actualSpend: sumMoney(expenses.filter((x) => x.eventId === e.id).map((x) => x.amount)),
      openTaskCount: tasks.filter((t) => t.eventId === e.id && t.status !== 'Completed').length,
    }));
    res.json({ events: enriched.sort((a, b) => a.date.localeCompare(b.date)) });
  });

  app.post('/api/events', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'Event name is required.' });
      return;
    }
    if (!body.date) {
      res.status(400).json({ error: 'Event date is required.' });
      return;
    }
    if (!isValidNonNegativeMoney(body.estimatedBudget ?? 0)) {
      res.status(400).json({ error: 'Estimated budget must be a valid non negative number.' });
      return;
    }
    const maxCapacity = Math.max(1, Number(body.maxCapacity) || 100);
    const expectedGuests = Math.max(0, Number(body.expectedGuests) || 0);
    if (expectedGuests > maxCapacity) {
      res.status(400).json({ error: 'Expected guests cannot exceed maximum venue capacity.' });
      return;
    }

    const now = new Date().toISOString();
    const record: EventRecord = {
      id: createId('evt'),
      name,
      category: body.category || 'Corporate',
      description: String(body.description ?? '').trim(),
      date: String(body.date).slice(0, 10),
      startTime: String(body.startTime ?? '18:00'),
      endTime: String(body.endTime ?? '22:00'),
      venue: String(body.venue ?? '').trim() || 'To be confirmed',
      address: String(body.address ?? '').trim(),
      organizer: String(body.organizer ?? req.user!.name).trim() || req.user!.name,
      expectedGuests,
      maxCapacity,
      estimatedBudget: Number(body.estimatedBudget) || 0,
      status: body.status || 'Planning',
      coverImage: String(body.coverImage ?? '/src/assets/images/hero_gala_ballroom_1797917346976.jpg'),
      createdAt: now,
      updatedAt: now,
    };

    await mutateJson<EventRecord[]>(FILES.events, [], (list) => [...list, record]);
    await logActivity('events', 'Created event', `Created "${record.name}" scheduled for ${record.date}.`, req.user!.name, record.id);
    res.status(201).json({ event: record });
  });

  app.put('/api/events/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body ?? {};
    if (body.estimatedBudget !== undefined && !isValidNonNegativeMoney(body.estimatedBudget)) {
      res.status(400).json({ error: 'Estimated budget must be a valid non negative amount.' });
      return;
    }
    let updated: EventRecord | null = null;
    await mutateJson<EventRecord[]>(FILES.events, [], (list) =>
      list.map((e) => {
        if (e.id !== id) return e;
        const maxCapacity = body.maxCapacity !== undefined ? Math.max(1, Number(body.maxCapacity)) : e.maxCapacity;
        const expectedGuests = body.expectedGuests !== undefined ? Math.max(0, Number(body.expectedGuests)) : e.expectedGuests;
        updated = {
          ...e,
          name: body.name !== undefined ? String(body.name).trim() || e.name : e.name,
          category: body.category ?? e.category,
          description: body.description !== undefined ? String(body.description).trim() : e.description,
          date: body.date ? String(body.date).slice(0, 10) : e.date,
          startTime: body.startTime ?? e.startTime,
          endTime: body.endTime ?? e.endTime,
          venue: body.venue !== undefined ? String(body.venue).trim() : e.venue,
          address: body.address !== undefined ? String(body.address).trim() : e.address,
          organizer: body.organizer !== undefined ? String(body.organizer).trim() : e.organizer,
          expectedGuests,
          maxCapacity,
          estimatedBudget: body.estimatedBudget !== undefined ? Number(body.estimatedBudget) : e.estimatedBudget,
          status: body.status ?? e.status,
          coverImage: body.coverImage !== undefined ? String(body.coverImage) : e.coverImage,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );
    if (!updated) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    await logActivity('events', 'Updated event', `Updated details for "${(updated as EventRecord).name}".`, req.user!.name, id);
    res.json({ event: updated });
  });

  app.post('/api/events/:id/duplicate', requireAuth, async (req: AuthedRequest, res: Response) => {
    const events = readJsonSync<EventRecord[]>(FILES.events, []);
    const source = events.find((e) => e.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const now = new Date().toISOString();
    const copy: EventRecord = {
      ...source,
      id: createId('evt'),
      name: `${source.name} Copy`,
      status: 'Draft',
      createdAt: now,
      updatedAt: now,
    };
    await mutateJson<EventRecord[]>(FILES.events, [], (list) => [...list, copy]);
    await logActivity('events', 'Duplicated event', `Created a draft copy of "${source.name}".`, req.user!.name, copy.id);
    res.status(201).json({ event: copy });
  });

  app.delete('/api/events/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const cascade = req.query.cascade !== 'false';
    const events = readJsonSync<EventRecord[]>(FILES.events, []);
    const target = events.find((e) => e.id === id);
    if (!target) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }

    await mutateJson<EventRecord[]>(FILES.events, [], (list) => list.filter((e) => e.id !== id));

    if (cascade) {
      // Remove all linked child records so no orphans remain
      await mutateJson<Guest[]>(FILES.guests, [], (list) => list.filter((g) => g.eventId !== id));
      await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => ({
        areas: s.areas.filter((a) => a.eventId !== id),
        tables: s.tables.filter((t) => t.eventId !== id),
      }));
      await mutateJson<BudgetCategory[]>(FILES.budgets, [], (list) => list.filter((b) => b.eventId !== id));
      await mutateJson<Expense[]>(FILES.expenses, [], (list) => list.filter((x) => x.eventId !== id));
      await mutateJson<ScheduleSession[]>(FILES.schedules, [], (list) => list.filter((s) => s.eventId !== id));
      await mutateJson<Task[]>(FILES.tasks, [], (list) => list.filter((t) => t.eventId !== id));
      await mutateJson<Vendor[]>(FILES.vendors, [], (list) =>
        list.map((v) => ({ ...v, eventIds: v.eventIds.filter((eid) => eid !== id) }))
      );
    }

    await logActivity(
      'events',
      'Deleted event',
      `Removed "${target.name}" and ${cascade ? 'all associated records' : 'kept linked references'}.`,
      req.user!.name
    );
    res.json({ ok: true, deletedId: id, cascade });
  });

  // =========================================================================
  // Module 3 — Guest Management CRUD + Check In + CSV Import/Export
  // =========================================================================
  app.get('/api/guests', requireAuth, (req: AuthedRequest, res: Response) => {
    const eventId = String(req.query.eventId ?? '').trim();
    const guests = readJsonSync<Guest[]>(FILES.guests, []);
    const seating = readJsonSync<SeatingData>(FILES.seating, { areas: [], tables: [] });

    const tableByGuest = new Map<string, { tableId: string; tableName: string }>();
    for (const table of seating.tables) {
      for (const gid of table.guestIds) {
        tableByGuest.set(gid, { tableId: table.id, tableName: table.name });
      }
    }

    const filtered = eventId ? guests.filter((g) => g.eventId === eventId) : guests;
    const enriched = filtered.map((g) => ({
      ...g,
      assignedTable: tableByGuest.get(g.id) ?? null,
    }));
    res.json({ guests: enriched });
  });

  app.post('/api/guests', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    const eventId = String(body.eventId ?? '').trim();
    if (!name || !eventId) {
      res.status(400).json({ error: 'Guest name and associated event are required.' });
      return;
    }
    const now = new Date().toISOString();
    const guest: Guest = {
      id: createId('gst'),
      eventId,
      name,
      email: String(body.email ?? '').trim(),
      phone: String(body.phone ?? '').trim(),
      company: String(body.company ?? '').trim(),
      category: body.category || 'General',
      invitationStatus: body.invitationStatus || 'Not sent',
      rsvpStatus: body.rsvpStatus || 'Pending',
      plusOne: Boolean(body.plusOne),
      plusOneName: String(body.plusOneName ?? '').trim(),
      dietaryPreferences: String(body.dietaryPreferences ?? 'None').trim() || 'None',
      specialRequirements: String(body.specialRequirements ?? '').trim(),
      attendanceStatus: body.attendanceStatus || 'Not checked in',
      checkInTime: body.attendanceStatus === 'Checked in' ? now : null,
      notes: String(body.notes ?? '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    await mutateJson<Guest[]>(FILES.guests, [], (list) => [guest, ...list]);
    await logActivity('guests', 'Added guest', `Added ${guest.name} to guest directory.`, req.user!.name, guest.eventId);
    res.status(201).json({ guest });
  });

  app.put('/api/guests/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body ?? {};
    let updated: Guest | null = null;
    await mutateJson<Guest[]>(FILES.guests, [], (list) =>
      list.map((g) => {
        if (g.id !== id) return g;
        const nextAttendance = body.attendanceStatus ?? g.attendanceStatus;
        updated = {
          ...g,
          eventId: body.eventId ?? g.eventId,
          name: body.name !== undefined ? String(body.name).trim() || g.name : g.name,
          email: body.email !== undefined ? String(body.email).trim() : g.email,
          phone: body.phone !== undefined ? String(body.phone).trim() : g.phone,
          company: body.company !== undefined ? String(body.company).trim() : g.company,
          category: body.category ?? g.category,
          invitationStatus: body.invitationStatus ?? g.invitationStatus,
          rsvpStatus: body.rsvpStatus ?? g.rsvpStatus,
          plusOne: body.plusOne !== undefined ? Boolean(body.plusOne) : g.plusOne,
          plusOneName: body.plusOneName !== undefined ? String(body.plusOneName).trim() : g.plusOneName,
          dietaryPreferences: body.dietaryPreferences !== undefined ? String(body.dietaryPreferences).trim() : g.dietaryPreferences,
          specialRequirements: body.specialRequirements !== undefined ? String(body.specialRequirements).trim() : g.specialRequirements,
          attendanceStatus: nextAttendance,
          checkInTime: nextAttendance === 'Checked in' ? (g.checkInTime || new Date().toISOString()) : null,
          notes: body.notes !== undefined ? String(body.notes).trim() : g.notes,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );
    if (!updated) {
      res.status(404).json({ error: 'Guest not found.' });
      return;
    }
    await logActivity('guests', 'Updated guest', `Updated record for ${(updated as Guest).name}.`, req.user!.name, (updated as Guest).eventId);
    res.json({ guest: updated });
  });

  app.post('/api/guests/:id/checkin', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const status = req.body?.attendanceStatus || 'Checked in';
    let updated: Guest | null = null;
    await mutateJson<Guest[]>(FILES.guests, [], (list) =>
      list.map((g) => {
        if (g.id !== id) return g;
        updated = {
          ...g,
          attendanceStatus: status,
          checkInTime: status === 'Checked in' ? new Date().toISOString() : null,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );
    if (!updated) {
      res.status(404).json({ error: 'Guest not found.' });
      return;
    }
    await logActivity('guests', 'Updated check in', `Marked ${(updated as Guest).name} as ${status}.`, req.user!.name, (updated as Guest).eventId);
    res.json({ guest: updated });
  });

  app.delete('/api/guests/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const guests = readJsonSync<Guest[]>(FILES.guests, []);
    const target = guests.find((g) => g.id === id);
    if (!target) {
      res.status(404).json({ error: 'Guest not found.' });
      return;
    }
    await mutateJson<Guest[]>(FILES.guests, [], (list) => list.filter((g) => g.id !== id));
    // Clean up seating chart assignments automatically
    await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => ({
      ...s,
      tables: s.tables.map((t) => ({ ...t, guestIds: t.guestIds.filter((gid) => gid !== id) })),
    }));
    await logActivity('guests', 'Removed guest', `Removed ${target.name} and cleared seating assignment.`, req.user!.name, target.eventId);
    res.json({ ok: true });
  });

  app.post('/api/guests/import', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { eventId, csvText } = req.body ?? {};
    if (!eventId || !csvText || typeof csvText !== 'string') {
      res.status(400).json({ error: 'Choose an event and provide CSV rows to import.' });
      return;
    }
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      res.status(400).json({ error: 'CSV must include a header row and at least one guest row.' });
      return;
    }
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ''));
    const idx = (key: string) => headers.findIndex((h) => h.includes(key));
    const nameIdx = idx('name');
    if (nameIdx < 0) {
      res.status(400).json({ error: 'CSV header must include a "name" column.' });
      return;
    }
    const now = new Date().toISOString();
    const created: Guest[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const name = cols[nameIdx];
      if (!name) continue;
      created.push({
        id: createId('gst'),
        eventId,
        name,
        email: cols[idx('email')] ?? '',
        phone: cols[idx('phone')] ?? '',
        company: cols[idx('company')] ?? '',
        category: (cols[idx('category')] as Guest['category']) || 'General',
        invitationStatus: 'Not sent',
        rsvpStatus: (cols[idx('rsvp')] as Guest['rsvpStatus']) || 'Pending',
        plusOne: String(cols[idx('plus')] ?? '').toLowerCase() === 'yes' || String(cols[idx('plus')] ?? '').toLowerCase() === 'true',
        plusOneName: '',
        dietaryPreferences: cols[idx('dietary')] || 'None',
        specialRequirements: cols[idx('requirement')] || '',
        attendanceStatus: 'Not checked in',
        checkInTime: null,
        notes: 'Imported from CSV',
        createdAt: now,
        updatedAt: now,
      });
    }
    await mutateJson<Guest[]>(FILES.guests, [], (list) => [...created, ...list]);
    await logActivity('guests', 'Imported guests', `Imported ${created.length} guests from CSV.`, req.user!.name, eventId);
    res.status(201).json({ count: created.length, guests: created });
  });

  app.get('/api/guests/export/csv', requireAuth, (req: AuthedRequest, res: Response) => {
    const eventId = String(req.query.eventId ?? '').trim();
    const guests = readJsonSync<Guest[]>(FILES.guests, []);
    const events = readJsonSync<EventRecord[]>(FILES.events, []);
    const filtered = eventId ? guests.filter((g) => g.eventId === eventId) : guests;
    const header = ['Name', 'Event', 'Email', 'Phone', 'Company', 'Category', 'Invitation', 'RSVP', 'Plus One', 'Dietary', 'Attendance'];
    const rows = filtered.map((g) => [
      g.name,
      events.find((e) => e.id === g.eventId)?.name ?? g.eventId,
      g.email,
      g.phone,
      g.company,
      g.category,
      g.invitationStatus,
      g.rsvpStatus,
      g.plusOne ? (g.plusOneName || 'Yes') : 'No',
      g.dietaryPreferences,
      g.attendanceStatus,
    ]);
    const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eventsphere-guests.csv"');
    res.send(csv);
  });

  // =========================================================================
  // Module 4 — Visual Seating Planner
  // =========================================================================
  app.get('/api/seating', requireAuth, (req: AuthedRequest, res: Response) => {
    const eventId = String(req.query.eventId ?? '').trim();
    const seating = readJsonSync<SeatingData>(FILES.seating, { areas: [], tables: [] });
    const guests = readJsonSync<Guest[]>(FILES.guests, []);
    const areas = eventId ? seating.areas.filter((a) => a.eventId === eventId) : seating.areas;
    const tables = eventId ? seating.tables.filter((t) => t.eventId === eventId) : seating.tables;
    const eventGuests = eventId ? guests.filter((g) => g.eventId === eventId) : guests;

    const assignedSet = new Set<string>();
    const duplicateIds = new Set<string>();
    for (const t of tables) {
      for (const gid of t.guestIds) {
        if (assignedSet.has(gid)) duplicateIds.add(gid);
        assignedSet.add(gid);
      }
    }

    res.json({
      areas,
      tables,
      guests: eventGuests,
      unassignedGuests: eventGuests.filter((g) => !assignedSet.has(g.id)),
      duplicateGuestIds: Array.from(duplicateIds),
    });
  });

  app.post('/api/seating/areas', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { eventId, name, description } = req.body ?? {};
    if (!eventId || !String(name ?? '').trim()) {
      res.status(400).json({ error: 'Event and area name are required.' });
      return;
    }
    const area = {
      id: createId('area'),
      eventId,
      name: String(name).trim(),
      description: String(description ?? '').trim(),
    };
    await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => ({
      ...s,
      areas: [...s.areas, area],
    }));
    await logActivity('seating', 'Created seating area', `Added seating area "${area.name}".`, req.user!.name, eventId);
    res.status(201).json({ area });
  });

  app.post('/api/seating/tables', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { eventId, areaId, name, shape, capacity } = req.body ?? {};
    if (!eventId || !areaId || !String(name ?? '').trim()) {
      res.status(400).json({ error: 'Event, area, and table name are required.' });
      return;
    }
    const cap = Math.max(1, Math.min(40, Number(capacity) || 8));
    const table = {
      id: createId('tbl'),
      eventId,
      areaId,
      name: String(name).trim(),
      shape: shape || 'Round',
      capacity: cap,
      posX: Number(req.body.posX) || 20,
      posY: Number(req.body.posY) || 24,
      guestIds: [] as string[],
    };
    await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => ({
      ...s,
      tables: [...s.tables, table],
    }));
    await logActivity('seating', 'Added table', `Created "${table.name}" with ${table.capacity} seats.`, req.user!.name, eventId);
    res.status(201).json({ table });
  });

  app.delete('/api/seating/tables/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => ({
      ...s,
      tables: s.tables.filter((t) => t.id !== id),
    }));
    res.json({ ok: true });
  });

  app.post('/api/seating/assign', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { tableId, guestId } = req.body ?? {};
    if (!tableId || !guestId) {
      res.status(400).json({ error: 'Table and guest are required.' });
      return;
    }
    let errorMsg = '';
    await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => {
      const target = s.tables.find((t) => t.id === tableId);
      if (!target) {
        errorMsg = 'Selected table does not exist.';
        return s;
      }
      const alreadyAt = s.tables.find((t) => t.eventId === target.eventId && t.guestIds.includes(guestId));
      if (alreadyAt && alreadyAt.id !== tableId) {
        errorMsg = `Duplicate prevented. Guest is already seated at "${alreadyAt.name}". Use Move instead.`;
        return s;
      }
      if (target.guestIds.includes(guestId)) {
        return s;
      }
      if (target.guestIds.length >= target.capacity) {
        errorMsg = `Capacity reached. "${target.name}" already holds ${target.capacity} guests.`;
        return s;
      }
      return {
        ...s,
        tables: s.tables.map((t) =>
          t.id === tableId ? { ...t, guestIds: [...t.guestIds, guestId] } : t
        ),
      };
    });
    if (errorMsg) {
      res.status(400).json({ error: errorMsg });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/seating/move', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { guestId, toTableId } = req.body ?? {};
    let errorMsg = '';
    await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => {
      const dest = s.tables.find((t) => t.id === toTableId);
      if (!dest) {
        errorMsg = 'Destination table not found.';
        return s;
      }
      if (!dest.guestIds.includes(guestId) && dest.guestIds.length >= dest.capacity) {
        errorMsg = `Destination "${dest.name}" is already at full capacity (${dest.capacity}).`;
        return s;
      }
      return {
        ...s,
        tables: s.tables.map((t) => {
          const without = t.guestIds.filter((gid) => gid !== guestId);
          if (t.id === toTableId) {
            return { ...t, guestIds: [...without, guestId] };
          }
          return { ...t, guestIds: without };
        }),
      };
    });
    if (errorMsg) {
      res.status(400).json({ error: errorMsg });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/seating/remove', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { tableId, guestId } = req.body ?? {};
    await mutateJson<SeatingData>(FILES.seating, { areas: [], tables: [] }, (s) => ({
      ...s,
      tables: s.tables.map((t) =>
        t.id === tableId ? { ...t, guestIds: t.guestIds.filter((gid) => gid !== guestId) } : t
      ),
    }));
    res.json({ ok: true });
  });

  // =========================================================================
  // Module 5 — Vendor Management (+ Automatic Budget/Expense Sync)
  // =========================================================================
  app.get('/api/vendors', requireAuth, (_req: AuthedRequest, res: Response) => {
    const vendors = readJsonSync<Vendor[]>(FILES.vendors, []);
    const enriched = vendors.map((v) => {
      const paidAmount = sumMoney(v.payments.map((p) => p.amount));
      const balance = Math.max(0, subMoney(v.contractAmount, paidAmount));
      const paymentStatus = paidAmount <= 0 ? 'Unpaid' : balance <= 0 ? 'Paid' : 'Partial';
      return { ...v, paidAmount, balance, paymentStatus };
    });
    res.json({ vendors: enriched });
  });

  app.post('/api/vendors', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'Vendor name is required.' });
      return;
    }
    if (!isValidNonNegativeMoney(body.contractAmount ?? 0)) {
      res.status(400).json({ error: 'Contract amount must be a valid non negative value.' });
      return;
    }
    const now = new Date().toISOString();
    const vendor: Vendor = {
      id: createId('vnd'),
      name,
      category: body.category || 'Other',
      contactName: String(body.contactName ?? '').trim(),
      email: String(body.email ?? '').trim(),
      phone: String(body.phone ?? '').trim(),
      services: String(body.services ?? '').trim(),
      contractAmount: Number(body.contractAmount) || 0,
      rating: Math.max(1, Math.min(5, Number(body.rating) || 4.5)),
      notes: String(body.notes ?? '').trim(),
      eventIds: Array.isArray(body.eventIds) ? body.eventIds : [],
      payments: [],
      createdAt: now,
      updatedAt: now,
    };
    await mutateJson<Vendor[]>(FILES.vendors, [], (list) => [vendor, ...list]);
    await logActivity('vendors', 'Added vendor', `Added ${vendor.name} (${vendor.category}).`, req.user!.name);
    res.status(201).json({ vendor });
  });

  app.put('/api/vendors/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body ?? {};
    if (body.contractAmount !== undefined && !isValidNonNegativeMoney(body.contractAmount)) {
      res.status(400).json({ error: 'Contract amount must be non negative.' });
      return;
    }
    let updated: Vendor | null = null;
    await mutateJson<Vendor[]>(FILES.vendors, [], (list) =>
      list.map((v) => {
        if (v.id !== id) return v;
        updated = {
          ...v,
          name: body.name !== undefined ? String(body.name).trim() || v.name : v.name,
          category: body.category ?? v.category,
          contactName: body.contactName !== undefined ? String(body.contactName).trim() : v.contactName,
          email: body.email !== undefined ? String(body.email).trim() : v.email,
          phone: body.phone !== undefined ? String(body.phone).trim() : v.phone,
          services: body.services !== undefined ? String(body.services).trim() : v.services,
          contractAmount: body.contractAmount !== undefined ? Number(body.contractAmount) : v.contractAmount,
          rating: body.rating !== undefined ? Math.max(1, Math.min(5, Number(body.rating))) : v.rating,
          notes: body.notes !== undefined ? String(body.notes).trim() : v.notes,
          eventIds: Array.isArray(body.eventIds) ? body.eventIds : v.eventIds,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );
    if (!updated) {
      res.status(404).json({ error: 'Vendor not found.' });
      return;
    }
    await logActivity('vendors', 'Updated vendor', `Updated ${(updated as Vendor).name}.`, req.user!.name);
    res.json({ vendor: updated });
  });

  app.post('/api/vendors/:id/payments', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body ?? {};
    const amount = Number(body.amount);
    if (!isValidNonNegativeMoney(amount) || amount <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than zero.' });
      return;
    }
    const vendors = readJsonSync<Vendor[]>(FILES.vendors, []);
    const vendor = vendors.find((v) => v.id === id);
    if (!vendor) {
      res.status(404).json({ error: 'Vendor not found.' });
      return;
    }

    const payment = {
      id: createId('pay'),
      amount,
      date: String(body.date || new Date().toISOString().slice(0, 10)),
      method: (body.method || 'Bank transfer') as Vendor['payments'][number]['method'],
      reference: String(body.reference ?? '').trim() || `REF-${Date.now().toString().slice(-5)}`,
      note: String(body.note ?? '').trim() || 'Vendor installment payment',
    };

    await mutateJson<Vendor[]>(FILES.vendors, [], (list) =>
      list.map((v) => (v.id === id ? { ...v, payments: [...v.payments, payment], updatedAt: new Date().toISOString() } : v))
    );

    // Automatically synchronize payment into Budget Expenses
    const targetEventId = body.eventId || vendor.eventIds[0];
    if (targetEventId) {
      const budgets = readJsonSync<BudgetCategory[]>(FILES.budgets, []);
      const matchingCat = budgets.find((b) => b.eventId === targetEventId);
      const syncedExpense: Expense = {
        id: createId('exp'),
        eventId: targetEventId,
        categoryId: matchingCat?.id ?? '',
        vendorId: vendor.id,
        title: `${vendor.name} — ${payment.note}`,
        amount: payment.amount,
        paidAmount: payment.amount,
        date: payment.date,
        dueDate: payment.date,
        status: 'Paid',
        reference: payment.reference,
        notes: `Recorded via Vendor Management (${payment.method}).`,
        source: 'vendor',
        vendorPaymentId: payment.id,
        createdAt: new Date().toISOString(),
      };
      await mutateJson<Expense[]>(FILES.expenses, [], (list) => [syncedExpense, ...list]);
    }

    await logActivity('vendors', 'Recorded payment', `Recorded ${amount.toFixed(2)} payment to ${vendor.name}.`, req.user!.name, targetEventId);
    res.status(201).json({ payment });
  });

  app.delete('/api/vendors/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const vendors = readJsonSync<Vendor[]>(FILES.vendors, []);
    const target = vendors.find((v) => v.id === id);
    if (!target) {
      res.status(404).json({ error: 'Vendor not found.' });
      return;
    }
    await mutateJson<Vendor[]>(FILES.vendors, [], (list) => list.filter((v) => v.id !== id));
    await logActivity('vendors', 'Deleted vendor', `Removed vendor "${target.name}".`, req.user!.name);
    res.json({ ok: true });
  });

  // =========================================================================
  // Module 6 — Budget Management & Expenses
  // =========================================================================
  app.get('/api/budgets', requireAuth, (req: AuthedRequest, res: Response) => {
    const eventId = String(req.query.eventId ?? '').trim();
    const events = readJsonSync<EventRecord[]>(FILES.events, []);
    const categories = readJsonSync<BudgetCategory[]>(FILES.budgets, []);
    const expenses = readJsonSync<Expense[]>(FILES.expenses, []);

    const scopedEvents = eventId ? events.filter((e) => e.id === eventId) : events;
    const scopedCategories = eventId ? categories.filter((c) => c.eventId === eventId) : categories;
    const scopedExpenses = eventId ? expenses.filter((x) => x.eventId === eventId) : expenses;

    const totalBudget = sumMoney(scopedEvents.map((e) => e.estimatedBudget));
    const totalAllocated = sumMoney(scopedCategories.map((c) => c.allocatedAmount));
    const totalSpent = sumMoney(scopedExpenses.map((x) => x.amount));
    const totalPaid = sumMoney(scopedExpenses.map((x) => x.paidAmount));
    const outstanding = Math.max(0, subMoney(totalSpent, totalPaid));
    const remaining = subMoney(totalBudget, totalSpent);
    const utilization = totalBudget > 0 ? Number(((totalSpent / totalBudget) * 100).toFixed(1)) : 0;

    const categoryStats = scopedCategories.map((c) => {
      const actual = sumMoney(scopedExpenses.filter((x) => x.categoryId === c.id).map((x) => x.amount));
      const paid = sumMoney(scopedExpenses.filter((x) => x.categoryId === c.id).map((x) => x.paidAmount));
      return { ...c, actualSpent: actual, paidAmount: paid, remaining: subMoney(c.allocatedAmount, actual) };
    });

    res.json({
      summary: { totalBudget, totalAllocated, totalSpent, totalPaid, outstanding, remaining, utilization },
      categories: categoryStats,
      expenses: scopedExpenses.sort((a, b) => b.date.localeCompare(a.date)),
    });
  });

  app.post('/api/budgets', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { eventId, name, allocatedAmount, notes } = req.body ?? {};
    if (!eventId || !String(name ?? '').trim()) {
      res.status(400).json({ error: 'Event and category name are required.' });
      return;
    }
    if (!isValidNonNegativeMoney(allocatedAmount)) {
      res.status(400).json({ error: 'Allocated amount must be a valid non negative value.' });
      return;
    }
    const category: BudgetCategory = {
      id: createId('bcat'),
      eventId,
      name: String(name).trim(),
      allocatedAmount: Number(allocatedAmount),
      notes: String(notes ?? '').trim(),
    };
    await mutateJson<BudgetCategory[]>(FILES.budgets, [], (list) => [...list, category]);
    await logActivity('budgets', 'Created budget category', `Added "${category.name}" (${category.allocatedAmount.toFixed(2)}).`, req.user!.name, eventId);
    res.status(201).json({ category });
  });

  app.delete('/api/budgets/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    await mutateJson<BudgetCategory[]>(FILES.budgets, [], (list) => list.filter((b) => b.id !== req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/expenses', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const title = String(body.title ?? '').trim();
    const amount = Number(body.amount);
    const paidAmount = Number(body.paidAmount ?? 0);

    if (!title || !body.eventId) {
      res.status(400).json({ error: 'Expense title and event are required.' });
      return;
    }
    if (!isValidNonNegativeMoney(amount) || amount <= 0) {
      res.status(400).json({ error: 'Expense amount must be greater than zero.' });
      return;
    }
    if (!isValidNonNegativeMoney(paidAmount) || paidAmount > amount) {
      res.status(400).json({ error: 'Paid amount must be between zero and the expense total.' });
      return;
    }
    const status: Expense['status'] = paidAmount >= amount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Unpaid';
    const expense: Expense = {
      id: createId('exp'),
      eventId: String(body.eventId),
      categoryId: String(body.categoryId ?? ''),
      vendorId: body.vendorId || null,
      title,
      amount,
      paidAmount,
      date: String(body.date || new Date().toISOString().slice(0, 10)),
      dueDate: String(body.dueDate || body.date || new Date().toISOString().slice(0, 10)),
      status,
      reference: String(body.reference ?? '').trim(),
      notes: String(body.notes ?? '').trim(),
      source: 'manual',
      createdAt: new Date().toISOString(),
    };
    await mutateJson<Expense[]>(FILES.expenses, [], (list) => [expense, ...list]);
    await logActivity('budgets', 'Added expense', `Recorded "${expense.title}" (${expense.amount.toFixed(2)}).`, req.user!.name, expense.eventId);
    res.status(201).json({ expense });
  });

  app.put('/api/expenses/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body ?? {};
    let errorMsg = '';
    let updated: Expense | null = null;
    await mutateJson<Expense[]>(FILES.expenses, [], (list) =>
      list.map((x) => {
        if (x.id !== id) return x;
        const amount = body.amount !== undefined ? Number(body.amount) : x.amount;
        const paidAmount = body.paidAmount !== undefined ? Number(body.paidAmount) : x.paidAmount;
        if (!isValidNonNegativeMoney(amount) || amount <= 0 || !isValidNonNegativeMoney(paidAmount) || paidAmount > amount) {
          errorMsg = 'Invalid amount or paid amount exceeds total expense.';
          return x;
        }
        const status: Expense['status'] = paidAmount >= amount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Unpaid';
        updated = {
          ...x,
          title: body.title !== undefined ? String(body.title).trim() || x.title : x.title,
          categoryId: body.categoryId ?? x.categoryId,
          amount,
          paidAmount,
          status,
          date: body.date ?? x.date,
          dueDate: body.dueDate ?? x.dueDate,
          reference: body.reference ?? x.reference,
          notes: body.notes ?? x.notes,
        };
        return updated;
      })
    );
    if (errorMsg) {
      res.status(400).json({ error: errorMsg });
      return;
    }
    if (!updated) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    await logActivity('budgets', 'Updated expense', `Updated "${(updated as Expense).title}".`, req.user!.name, (updated as Expense).eventId);
    res.json({ expense: updated });
  });

  app.delete('/api/expenses/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    await mutateJson<Expense[]>(FILES.expenses, [], (list) => list.filter((x) => x.id !== req.params.id));
    res.json({ ok: true });
  });

  app.get('/api/expenses/export/csv', requireAuth, (req: AuthedRequest, res: Response) => {
    const eventId = String(req.query.eventId ?? '').trim();
    const events = readJsonSync<EventRecord[]>(FILES.events, []);
    const categories = readJsonSync<BudgetCategory[]>(FILES.budgets, []);
    const expenses = readJsonSync<Expense[]>(FILES.expenses, []);
    const filtered = eventId ? expenses.filter((x) => x.eventId === eventId) : expenses;

    const header = ['Title', 'Event', 'Category', 'Date', 'Due Date', 'Amount', 'Paid', 'Balance', 'Status', 'Reference'];
    const rows = filtered.map((x) => [
      x.title,
      events.find((e) => e.id === x.eventId)?.name ?? x.eventId,
      categories.find((c) => c.id === x.categoryId)?.name ?? 'General',
      x.date,
      x.dueDate,
      x.amount.toFixed(2),
      x.paidAmount.toFixed(2),
      Math.max(0, subMoney(x.amount, x.paidAmount)).toFixed(2),
      x.status,
      x.reference,
    ]);
    const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eventsphere-expenses.csv"');
    res.send(csv);
  });

  // =========================================================================
  // Module 7 — Schedule & Agenda (+ Overlap Detection)
  // =========================================================================
  app.get('/api/schedules', requireAuth, (req: AuthedRequest, res: Response) => {
    const eventId = String(req.query.eventId ?? '').trim();
    const all = readJsonSync<ScheduleSession[]>(FILES.schedules, []);
    const scoped = eventId ? all.filter((s) => s.eventId === eventId) : all;
    const sorted = [...scoped].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
      return a.order - b.order;
    });
    const overlaps = detectSessionOverlaps(sorted);
    res.json({ sessions: sorted, overlaps });
  });

  app.post('/api/schedules', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const title = String(body.title ?? '').trim();
    if (!title || !body.eventId || !body.date || !body.startTime || !body.endTime) {
      res.status(400).json({ error: 'Title, event, date, start time, and end time are required.' });
      return;
    }
    if (timeToMinutes(body.endTime) <= timeToMinutes(body.startTime)) {
      res.status(400).json({ error: 'End time must be after start time.' });
      return;
    }
    const existing = readJsonSync<ScheduleSession[]>(FILES.schedules, []);
    const session: ScheduleSession = {
      id: createId('sch'),
      eventId: String(body.eventId),
      title,
      date: String(body.date).slice(0, 10),
      startTime: String(body.startTime),
      endTime: String(body.endTime),
      speaker: String(body.speaker ?? '').trim(),
      location: String(body.location ?? '').trim(),
      description: String(body.description ?? '').trim(),
      order: existing.filter((s) => s.eventId === body.eventId).length + 1,
      createdAt: new Date().toISOString(),
    };
    await mutateJson<ScheduleSession[]>(FILES.schedules, [], (list) => [...list, session]);
    await logActivity('schedules', 'Added session', `Added "${session.title}" at ${session.startTime}.`, req.user!.name, session.eventId);
    res.status(201).json({ session });
  });

  app.put('/api/schedules/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body ?? {};
    let updated: ScheduleSession | null = null;
    await mutateJson<ScheduleSession[]>(FILES.schedules, [], (list) =>
      list.map((s) => {
        if (s.id !== id) return s;
        updated = {
          ...s,
          title: body.title !== undefined ? String(body.title).trim() || s.title : s.title,
          date: body.date ? String(body.date).slice(0, 10) : s.date,
          startTime: body.startTime ?? s.startTime,
          endTime: body.endTime ?? s.endTime,
          speaker: body.speaker !== undefined ? String(body.speaker).trim() : s.speaker,
          location: body.location !== undefined ? String(body.location).trim() : s.location,
          description: body.description !== undefined ? String(body.description).trim() : s.description,
          order: body.order !== undefined ? Number(body.order) : s.order,
        };
        return updated;
      })
    );
    if (!updated) {
      res.status(404).json({ error: 'Agenda session not found.' });
      return;
    }
    res.json({ session: updated });
  });

  app.post('/api/schedules/reorder', requireAuth, async (req: AuthedRequest, res: Response) => {
    const orderedIds: string[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
    await mutateJson<ScheduleSession[]>(FILES.schedules, [], (list) =>
      list.map((s) => (orderMap.has(s.id) ? { ...s, order: orderMap.get(s.id)! } : s))
    );
    res.json({ ok: true });
  });

  app.delete('/api/schedules/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    await mutateJson<ScheduleSession[]>(FILES.schedules, [], (list) => list.filter((s) => s.id !== req.params.id));
    res.json({ ok: true });
  });

  // =========================================================================
  // Module 8 — Task Management
  // =========================================================================
  app.get('/api/tasks', requireAuth, (_req: AuthedRequest, res: Response) => {
    const tasks = readJsonSync<Task[]>(FILES.tasks, []);
    res.json({ tasks });
  });

  app.post('/api/tasks', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const title = String(body.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const now = new Date().toISOString();
    const task: Task = {
      id: createId('tsk'),
      eventId: String(body.eventId ?? ''),
      title,
      description: String(body.description ?? '').trim(),
      assignee: String(body.assignee ?? req.user!.name).trim(),
      priority: body.priority || 'Medium',
      status: body.status || 'To do',
      dueDate: String(body.dueDate ?? '').slice(0, 10),
      checklist: Array.isArray(body.checklist) ? body.checklist : [],
      completedAt: body.status === 'Completed' ? now : null,
      createdAt: now,
      updatedAt: now,
    };
    await mutateJson<Task[]>(FILES.tasks, [], (list) => [task, ...list]);
    await logActivity('tasks', 'Created task', `Created task "${task.title}".`, req.user!.name, task.eventId || undefined);
    res.status(201).json({ task });
  });

  app.put('/api/tasks/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body ?? {};
    let updated: Task | null = null;
    await mutateJson<Task[]>(FILES.tasks, [], (list) =>
      list.map((t) => {
        if (t.id !== id) return t;
        const nextStatus = body.status ?? t.status;
        updated = {
          ...t,
          eventId: body.eventId !== undefined ? String(body.eventId) : t.eventId,
          title: body.title !== undefined ? String(body.title).trim() || t.title : t.title,
          description: body.description !== undefined ? String(body.description).trim() : t.description,
          assignee: body.assignee !== undefined ? String(body.assignee).trim() : t.assignee,
          priority: body.priority ?? t.priority,
          status: nextStatus,
          dueDate: body.dueDate !== undefined ? String(body.dueDate).slice(0, 10) : t.dueDate,
          checklist: Array.isArray(body.checklist) ? body.checklist : t.checklist,
          completedAt: nextStatus === 'Completed' ? (t.completedAt || new Date().toISOString()) : null,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );
    if (!updated) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (body.status === 'Completed') {
      await logActivity('tasks', 'Completed task', `Completed "${(updated as Task).title}".`, req.user!.name, (updated as Task).eventId || undefined);
    }
    res.json({ task: updated });
  });

  app.delete('/api/tasks/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    await mutateJson<Task[]>(FILES.tasks, [], (list) => list.filter((t) => t.id !== req.params.id));
    res.json({ ok: true });
  });

  // =========================================================================
  // Module 9 — Reports & Analytics + CSV / PDF Exports
  // =========================================================================
  function buildReportScope(query: Request['query']) {
    const eventId = String(query.eventId ?? '').trim();
    const from = String(query.from ?? '').trim();
    const to = String(query.to ?? '').trim();

    const allEvents = readJsonSync<EventRecord[]>(FILES.events, []);
    const allGuests = readJsonSync<Guest[]>(FILES.guests, []);
    const allVendors = readJsonSync<Vendor[]>(FILES.vendors, []);
    const allExpenses = readJsonSync<Expense[]>(FILES.expenses, []);
    const allTasks = readJsonSync<Task[]>(FILES.tasks, []);

    const events = allEvents.filter((e) => {
      if (eventId && eventId !== 'All' && e.id !== eventId) return false;
      if (from && e.date < from) return false;
      if (to && e.date > to) return false;
      return true;
    });
    const ids = new Set(events.map((e) => e.id));
    const guests = allGuests.filter((g) => ids.has(g.eventId));
    const expenses = allExpenses.filter((x) => ids.has(x.eventId));
    const tasks = allTasks.filter((t) => ids.has(t.eventId));
    const vendors = eventId && eventId !== 'All'
      ? allVendors.filter((v) => v.eventIds.includes(eventId))
      : allVendors;

    const filterLabel = eventId && eventId !== 'All'
      ? (events[0]?.name ?? 'Selected event')
      : (from || to ? `${from || 'Start'} to ${to || 'Present'}` : 'All Events');

    return { events, guests, vendors, expenses, tasks, filterLabel };
  }

  app.get('/api/reports', requireAuth, (req: AuthedRequest, res: Response) => {
    const { events, guests, vendors, expenses, tasks } = buildReportScope(req.query);

    const rsvpData = ['Accepted', 'Pending', 'Maybe', 'Declined'].map((status) => ({
      name: status,
      value: guests.filter((g) => g.rsvpStatus === status).length,
    }));

    const attendanceData = ['Checked in', 'Not checked in', 'No show'].map((status) => ({
      name: status,
      value: guests.filter((g) => g.attendanceStatus === status).length,
    }));

    const eventComparison = events.map((e) => {
      const evtExpenses = expenses.filter((x) => x.eventId === e.id);
      const actual = sumMoney(evtExpenses.map((x) => x.amount));
      const paid = sumMoney(evtExpenses.map((x) => x.paidAmount));
      const evtGuests = guests.filter((g) => g.eventId === e.id);
      const evtTasks = tasks.filter((t) => t.eventId === e.id);
      return {
        id: e.id,
        name: e.name,
        shortName: e.name.length > 18 ? `${e.name.slice(0, 16)}...` : e.name,
        date: e.date,
        category: e.category,
        status: e.status,
        plannedBudget: e.estimatedBudget,
        actualSpend: actual,
        paidAmount: paid,
        utilization: e.estimatedBudget > 0 ? Number(((actual / e.estimatedBudget) * 100).toFixed(1)) : 0,
        registeredGuests: evtGuests.length,
        acceptedGuests: evtGuests.filter((g) => g.rsvpStatus === 'Accepted').length,
        checkedInGuests: evtGuests.filter((g) => g.attendanceStatus === 'Checked in').length,
        completedTasks: evtTasks.filter((t) => t.status === 'Completed').length,
        totalTasks: evtTasks.length,
      };
    });

    const vendorSpend = vendors.map((v) => {
      const paid = sumMoney(v.payments.map((p) => p.amount));
      return {
        id: v.id,
        name: v.name,
        category: v.category,
        contractAmount: v.contractAmount,
        paidAmount: paid,
        balance: Math.max(0, subMoney(v.contractAmount, paid)),
        rating: v.rating,
      };
    });

    const taskBreakdown = ['To do', 'In progress', 'Review', 'Completed'].map((status) => ({
      name: status,
      count: tasks.filter((t) => t.status === status).length,
    }));

    const totalBudget = sumMoney(events.map((e) => e.estimatedBudget));
    const totalActual = sumMoney(expenses.map((x) => x.amount));
    const totalPaid = sumMoney(expenses.map((x) => x.paidAmount));

    res.json({
      summary: {
        totalEvents: events.length,
        totalGuests: guests.length,
        acceptedGuests: guests.filter((g) => g.rsvpStatus === 'Accepted').length,
        checkedInGuests: guests.filter((g) => g.attendanceStatus === 'Checked in').length,
        totalBudget,
        totalActual,
        totalPaid,
        outstandingBalance: Math.max(0, subMoney(totalActual, totalPaid)),
        budgetUtilization: totalBudget > 0 ? Number(((totalActual / totalBudget) * 100).toFixed(1)) : 0,
        completedTasks: tasks.filter((t) => t.status === 'Completed').length,
        totalTasks: tasks.length,
      },
      rsvpData,
      attendanceData,
      eventComparison,
      vendorSpend,
      taskBreakdown,
    });
  });

  app.get('/api/reports/export/csv', requireAuth, (req: AuthedRequest, res: Response) => {
    const { events, guests, expenses, tasks } = buildReportScope(req.query);
    const header = ['Event', 'Date', 'Category', 'Status', 'Guests', 'Accepted', 'Checked In', 'Planned Budget', 'Actual Spend', 'Completed Tasks', 'Total Tasks'];
    const rows = events.map((e) => {
      const g = guests.filter((x) => x.eventId === e.id);
      const x = expenses.filter((y) => y.eventId === e.id);
      const t = tasks.filter((z) => z.eventId === e.id);
      return [
        e.name,
        e.date,
        e.category,
        e.status,
        g.length,
        g.filter((item) => item.rsvpStatus === 'Accepted').length,
        g.filter((item) => item.attendanceStatus === 'Checked in').length,
        e.estimatedBudget.toFixed(2),
        sumMoney(x.map((item) => item.amount)).toFixed(2),
        t.filter((item) => item.status === 'Completed').length,
        t.length,
      ];
    });
    const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eventsphere-analytics-report.csv"');
    res.send(csv);
  });

  app.get('/api/reports/export/pdf', requireAuth, (req: AuthedRequest, res: Response) => {
    const settings = readJsonSync<AppSettings>(FILES.settings, DEFAULT_SETTINGS);
    const scope = buildReportScope(req.query);
    streamEventSpherePdf(res, {
      studioName: settings.studioName,
      currency: settings.currency,
      ...scope,
    });
  });

  // =========================================================================
  // Settings, Notifications, Activities & Demo Reset
  // =========================================================================
  app.get('/api/settings', requireAuth, (_req: AuthedRequest, res: Response) => {
    const settings = readJsonSync<AppSettings>(FILES.settings, DEFAULT_SETTINGS);
    res.json({ settings });
  });

  app.put('/api/settings', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const updated = await mutateJson<AppSettings>(FILES.settings, DEFAULT_SETTINGS, (current) => ({
      ...current,
      currency: String(body.currency ?? current.currency).slice(0, 3).toUpperCase(),
      dateFormat: body.dateFormat ?? current.dateFormat,
      studioName: String(body.studioName ?? current.studioName).trim() || current.studioName,
      defaultEventCapacity: Math.max(10, Number(body.defaultEventCapacity ?? current.defaultEventCapacity)),
      sessionTimeoutHours: Math.max(1, Math.min(168, Number(body.sessionTimeoutHours ?? current.sessionTimeoutHours))),
      notificationsEnabled: body.notificationsEnabled !== undefined ? Boolean(body.notificationsEnabled) : current.notificationsEnabled,
      emailDigestEnabled: body.emailDigestEnabled !== undefined ? Boolean(body.emailDigestEnabled) : current.emailDigestEnabled,
      autoCheckInAlert: body.autoCheckInAlert !== undefined ? Boolean(body.autoCheckInAlert) : current.autoCheckInAlert,
    }));
    await logActivity('settings', 'Updated preferences', `Saved studio preferences for ${updated.studioName}.`, req.user!.name);
    res.json({ settings: updated });
  });

  app.get('/api/activities', requireAuth, (_req: AuthedRequest, res: Response) => {
    const activities = readJsonSync<ActivityLog[]>(FILES.activities, []);
    res.json({ activities });
  });

  app.get('/api/notifications', requireAuth, (_req: AuthedRequest, res: Response) => {
    const events = readJsonSync<EventRecord[]>(FILES.events, []);
    const tasks = readJsonSync<Task[]>(FILES.tasks, []);
    const expenses = readJsonSync<Expense[]>(FILES.expenses, []);
    const schedules = readJsonSync<ScheduleSession[]>(FILES.schedules, []);
    const settings = readJsonSync<AppSettings>(FILES.settings, DEFAULT_SETTINGS);
    const notifications = computeNotifications(events, tasks, expenses, schedules, settings);
    res.json({ notifications });
  });

  app.post('/api/notifications/:id/dismiss', requireAuth, async (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    await mutateJson<AppSettings>(FILES.settings, DEFAULT_SETTINGS, (current) => ({
      ...current,
      dismissedNotificationIds: Array.from(new Set([...(current.dismissedNotificationIds ?? []), id])),
    }));
    res.json({ ok: true });
  });

  app.post('/api/demo/reset', requireAuth, async (req: AuthedRequest, res: Response) => {
    const seed = buildSeedData();
    await writeJson(FILES.events, seed.events);
    await writeJson(FILES.guests, seed.guests);
    await writeJson(FILES.seating, seed.seating);
    await writeJson(FILES.vendors, seed.vendors);
    await writeJson(FILES.budgets, seed.budgets);
    await writeJson(FILES.expenses, seed.expenses);
    await writeJson(FILES.schedules, seed.schedules);
    await writeJson(FILES.tasks, seed.tasks);
    await writeJson(FILES.settings, seed.settings);
    await writeJson(FILES.activities, [
      {
        id: createId('act'),
        module: 'settings',
        action: 'Reset demo data',
        detail: 'Restored all local JSON data files to the initial demonstration records.',
        actor: req.user!.name,
        createdAt: new Date().toISOString(),
      },
    ]);
    res.json({ ok: true });
  });

  // Return JSON 404 for unknown API paths
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite middleware in dev or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Fallback error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[EventSphere Error]', err.message);
    res.status(500).json({ error: 'Something went wrong processing your request. Please try again.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EventSphere server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EventSphere server:', err);
  process.exit(1);
});
