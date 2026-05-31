import { v4 as uuidv4 } from 'uuid';
import https from 'https';
import {
  getAllAccounts as storeGetAll,
  getAccountById as storeGetById,
  insertAccount,
  updateAccount,
  deleteAccount,
  hasSession as storeHasSession,
} from './encryptedStorage';
import { SessionManager } from './sessionManager';
import { Logger } from '../utils/logger';
import { ROBLOX_API } from '../utils/constants';

const logger = new Logger('AccountManager');

export interface Account {
  id: string;
  alias: string;
  password: string | null;
  roblox_user_id: string | null;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  last_login: string | null;
  saved_place_id: string | null;
  created_at: string;
  updated_at: string;
  session_valid?: boolean;
}

export class AccountManager {
  async getAllAccounts(): Promise<Account[]> {
    const rows = storeGetAll();
    const accounts: Account[] = rows.map((r) => ({
      ...r,
      alias: r.alias || r.username || 'Account',
      password: r.password ?? null,
      session_valid: storeHasSession(r.id),
    }));
    return accounts;
  }

  async getAccountById(id: string): Promise<Account | null> {
    const row = storeGetById(id);
    if (!row) return null;
    return {
      ...row,
      alias: row.alias || row.username || 'Account',
      password: row.password ?? null,
      session_valid: storeHasSession(id),
    };
  }

  async addAccount(alias: string, password: string | null = null): Promise<Account> {
    const id = uuidv4();
    const now = new Date().toISOString();

    insertAccount({
      id,
      alias,
      password,
      roblox_user_id: null,
      username: null,
      display_name: null,
      avatar_url: null,
      last_login: null,
      saved_place_id: null,
      created_at: now,
      updated_at: now,
    });

    logger.info(`Account added: ${alias} (${id})`);
    return (await this.getAccountById(id))!;
  }

  async importAccount(alias: string, password: string, cookie: string): Promise<Account | null> {
    const account = await this.addAccount(alias, password);
    const sessionManager = new SessionManager();
    await sessionManager.saveSession(account.id, cookie);
    return this.refreshAccountInfo(account.id);
  }

  async exportAccountsCsv(): Promise<string> {
    const sessionManager = new SessionManager();
    const rows = await this.getAllAccounts();
    const csvRows = ['username,password,cookie'];

    for (const row of rows) {
      const cookie = await sessionManager.getSessionCookie(row.id);
      csvRows.push(
        [row.username || '', row.password || '', cookie || '']
          .map((value) => this.escapeCsvValue(value))
          .join(',')
      );
    }

    return csvRows.join('\r\n');
  }

  async removeAccount(id: string): Promise<void> {
    deleteAccount(id);
    logger.info(`Account removed: ${id}`);
  }

  async savePlaceId(id: string, placeId: string | null): Promise<void> {
    updateAccount(id, { saved_place_id: placeId });
    logger.info(`Place ID saved for ${id}: ${placeId}`);
  }

  async refreshAccountInfo(id: string): Promise<Account | null> {
    const sessionManager = new SessionManager();
    const cookie = await sessionManager.getSessionCookie(id);

    if (!cookie) {
      logger.warn(`No session for account ${id}, cannot refresh info`);
      return this.getAccountById(id);
    }

    try {
      const userInfo = await this.fetchAuthenticatedUser(cookie);

      if (userInfo) {
        const avatarUrl = await this.fetchAvatarUrl(userInfo.id);

        updateAccount(id, {
          roblox_user_id: String(userInfo.id),
          username: userInfo.name,
          display_name: userInfo.displayName,
          avatar_url: avatarUrl,
          last_login: new Date().toISOString(),
        });

        logger.info(`Account info refreshed: ${userInfo.name} (${id})`);
      }
    } catch (err) {
      logger.error(`Failed to refresh account info for ${id}`, err);
    }

    return this.getAccountById(id);
  }

  async fetchUserFromCookie(
    cookie: string
  ): Promise<{ id: number; name: string; displayName: string } | null> {
    return this.fetchAuthenticatedUser(cookie);
  }

  private fetchAuthenticatedUser(
    cookie: string
  ): Promise<{ id: number; name: string; displayName: string } | null> {
    return new Promise((resolve, reject) => {
      const req = https.get(
        `${ROBLOX_API.USERS_V1}/users/authenticated`,
        {
          headers: {
            Cookie: `.ROBLOSECURITY=${cookie}`,
          },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk: string) => (data += chunk));
          res.on('end', () => {
            try {
              if (res.statusCode === 200) {
                resolve(JSON.parse(data));
              } else {
                resolve(null);
              }
            } catch {
              resolve(null);
            }
          });
        }
      );
      req.on('error', reject);
      req.end();
    });
  }

  private fetchAvatarUrl(userId: number): Promise<string | null> {
    return new Promise((resolve) => {
      const url = `${ROBLOX_API.THUMBNAILS_V1}/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png`;
      const req = https.get(url, (res) => {
        let data = '';
        res.on('data', (chunk: string) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed?.data?.[0]?.imageUrl || null);
          } catch {
            resolve(null);
          }
        });
      });
      req.on('error', () => resolve(null));
      req.end();
    });
  }

  private escapeCsvValue(value: string): string {
    if (value.includes('"') || value.includes(',') || value.includes('\n') || value.includes('\r')) {
      return `"${value.replace(/"/g, '""')}"`;
    }

    return value;
  }
}
