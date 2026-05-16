import https from 'https';
import {
  getSession,
  upsertSession,
  deleteSession,
  hasSession as storeHasSession,
  encryptSession,
  decryptSession,
} from './encryptedStorage';
import { Logger } from '../utils/logger';
import { ROBLOX_API } from '../utils/constants';

const logger = new Logger('SessionManager');

export class SessionManager {
  async saveSession(accountId: string, cookie: string): Promise<void> {
    if (!cookie || cookie.length < 100) {
      throw new Error('Invalid cookie format');
    }

    // Strip prefix if user pasted with _|WARNING:-... prefix
    const cleanCookie = cookie.replace(/^_\|WARNING.*_\|/, '').trim();

    const encryptedBase64 = encryptSession(cleanCookie);
    upsertSession(accountId, encryptedBase64);

    logger.info(`Session saved for account ${accountId}`);
  }

  async getSessionCookie(accountId: string): Promise<string | null> {
    const row = getSession(accountId);
    if (!row) return null;

    try {
      return decryptSession(row.encrypted_cookie);
    } catch (err) {
      logger.error(`Failed to decrypt session for ${accountId}`, err);
      return null;
    }
  }

  async validateSession(accountId: string): Promise<boolean> {
    const cookie = await this.getSessionCookie(accountId);
    if (!cookie) return false;

    return new Promise((resolve) => {
      const req = https.get(
        `${ROBLOX_API.USERS_V1}/users/authenticated`,
        {
          headers: {
            Cookie: `.ROBLOSECURITY=${cookie}`,
          },
        },
        (res: { statusCode?: number }) => {
          resolve(res.statusCode === 200);
        }
      );
      req.on('error', () => resolve(false));
      req.end();
    });
  }

  async clearSession(accountId: string): Promise<void> {
    deleteSession(accountId);
    logger.info(`Session cleared for account ${accountId}`);
  }

  async hasSession(accountId: string): Promise<boolean> {
    return storeHasSession(accountId);
  }
}
