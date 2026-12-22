import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

// In-process async mutex queue per file name to serialize concurrent local writes.
const locks = new Map<string, Promise<unknown>>();

export function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function hashPassword(password: string, existingSalt?: string): { passwordHash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { passwordHash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { passwordHash } = hashPassword(password, salt);
  const a = Buffer.from(passwordHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function getFilePath(filename: string): string {
  const safeName = path.basename(filename);
  return path.join(DATA_DIR, safeName);
}

function writeAtomicSync(filePath: string, data: unknown): void {
  ensureDirectories();
  const tempPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  const serialized = JSON.stringify(data, null, 2);
  fs.writeFileSync(tempPath, serialized, 'utf8');
  fs.renameSync(tempPath, filePath);
}

export function readJsonSync<T>(filename: string, fallback: T): T {
  ensureDirectories();
  const filePath = getFilePath(filename);
  if (!fs.existsSync(filePath)) {
    writeAtomicSync(filePath, fallback);
    return structuredClone(fallback);
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) {
      writeAtomicSync(filePath, fallback);
      return structuredClone(fallback);
    }
    return JSON.parse(raw) as T;
  } catch {
    // Preserve corrupted file as a timestamped backup and recover gracefully.
    try {
      const backupPath = `${filePath}.corrupted.${Date.now()}.bak`;
      fs.copyFileSync(filePath, backupPath);
    } catch {
      // Ignore backup failure
    }
    writeAtomicSync(filePath, fallback);
    return structuredClone(fallback);
  }
}

export async function withFileLock<T>(filename: string, work: () => T | Promise<T>): Promise<T> {
  const previous = locks.get(filename) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  locks.set(filename, previous.then(() => current));

  await previous;
  try {
    return await work();
  } finally {
    release();
    if (locks.get(filename) === current) {
      locks.delete(filename);
    }
  }
}

export async function writeJson<T>(filename: string, data: T): Promise<void> {
  await withFileLock(filename, () => {
    const filePath = getFilePath(filename);
    writeAtomicSync(filePath, data);
  });
}

export async function mutateJson<T>(
  filename: string,
  fallback: T,
  mutator: (current: T) => T | Promise<T>
): Promise<T> {
  return withFileLock(filename, async () => {
    const current = readJsonSync<T>(filename, fallback);
    const updated = await mutator(current);
    const filePath = getFilePath(filename);
    writeAtomicSync(filePath, updated);
    return updated;
  });
}
