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
