import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { encryptString, decryptString } from '../utils/crypto';
import { Logger } from '../utils/logger';

const logger = new Logger('EncryptedStorage');

// --- Types ---

interface AccountRow {
  id: string;
  alias?: string;
  password?: string | null;
  roblox_user_id: string | null;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  last_login: string | null;
  saved_place_id: string | null;
  created_at: string;
  updated_at: string;
}

interface SessionRow {
  account_id: string;
  encrypted_cookie: string; // base64-encoded encrypted buffer
  created_at: string;
  updated_at: string;
}

interface StoreData {
  accounts: AccountRow[];
  sessions: SessionRow[];
  settings: Record<string, unknown>;
}

// --- File-based JSON store ---

let store: StoreData = { accounts: [], sessions: [], settings: {} };
let storePath = '';

function getDataDir(): string {
  const dir = path.join(app.getPath('userData'), 'data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function saveStore(): void {
  try {
    fs.writeFileSync(storePath, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    logger.error('Failed to save store', err);
  }
}

export async function initializeDatabase(): Promise<void> {
  storePath = path.join(getDataDir(), 'store.json');

  if (fs.existsSync(storePath)) {
    try {
      const raw = fs.readFileSync(storePath, 'utf8');
      store = JSON.parse(raw) as StoreData;
    } catch {
      logger.warn('Corrupt store file, creating fresh store');
      store = { accounts: [], sessions: [], settings: {} };
    }
  } else {
    store = { accounts: [], sessions: [], settings: {} };
    saveStore();
  }

  logger.info('Store initialized');
}

// --- Account helpers ---

export function getAllAccounts(): AccountRow[] {
  return [...store.accounts].sort((a, b) =>
    (a.username || '').localeCompare(b.username || '')
  );
}
export function getAccountById(id: string): AccountRow | undefined {
  return store.accounts.find((a) => a.id === id);
}

export function insertAccount(account: AccountRow): void {
  store.accounts.push(account);
  saveStore();
}

export function updateAccount(id: string, fields: Partial<AccountRow>): void {
  const idx = store.accounts.findIndex((a) => a.id === id);
  if (idx !== -1) {
    store.accounts[idx] = { ...store.accounts[idx], ...fields, updated_at: new Date().toISOString() };
    saveStore();
  }
}

export function deleteAccount(id: string): void {
  store.accounts = store.accounts.filter((a) => a.id !== id);
  store.sessions = store.sessions.filter((s) => s.account_id !== id);
  saveStore();
}

// --- Session helpers ---

export function getSession(accountId: string): SessionRow | undefined {
  return store.sessions.find((s) => s.account_id === accountId);
}

export function upsertSession(accountId: string, encryptedBase64: string): void {
  const now = new Date().toISOString();
  const idx = store.sessions.findIndex((s) => s.account_id === accountId);
  if (idx !== -1) {
    store.sessions[idx] = { account_id: accountId, encrypted_cookie: encryptedBase64, created_at: store.sessions[idx].created_at, updated_at: now };
  } else {
    store.sessions.push({ account_id: accountId, encrypted_cookie: encryptedBase64, created_at: now, updated_at: now });
  }
  saveStore();
}

export function deleteSession(accountId: string): void {
  store.sessions = store.sessions.filter((s) => s.account_id !== accountId);
  saveStore();
}

export function hasSession(accountId: string): boolean {
  return store.sessions.some((s) => s.account_id === accountId);
}

// --- Session encryption helpers ---

export function encryptSession(cookie: string): string {
  const buf = encryptString(cookie);
  return buf.toString('base64');
}

export function decryptSession(encryptedBase64: string): string {
  const buf = Buffer.from(encryptedBase64, 'base64');
  return decryptString(buf);
}

// --- Settings helpers ---

export function getSettings(): Record<string, unknown> {
  return { ...store.settings };
}

export function updateSettings(settings: Record<string, unknown>): void {
  store.settings = { ...store.settings, ...settings };
  saveStore();
}
