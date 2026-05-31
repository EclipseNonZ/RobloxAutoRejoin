import { IpcMain, IpcMainInvokeEvent, BrowserWindow } from 'electron';
import { AccountManager } from '../services/accountManager';
import { SessionManager } from '../services/sessionManager';
import { openRobloxLogin } from '../services/robloxLogin';
import { Logger } from '../utils/logger';

const logger = new Logger('AccountIPC');
const accountManager = new AccountManager();
const sessionManager = new SessionManager();

function normalizeImportedCookie(cookie: string): string {
  return cookie.replace(/^_\|WARNING.*?_\|/, '').trim();
}

function parseImportedAccountLine(line: string): { alias: string; password: string; cookie: string } | null {
  const trimmed = line.trim();

  if (!trimmed || trimmed.startsWith('#')) {
    return null;
  }

  const firstColon = trimmed.indexOf(':');
  const secondColon = trimmed.indexOf(':', firstColon + 1);

  if (firstColon <= 0 || secondColon <= firstColon) {
    return null;
  }

  const alias = trimmed.slice(0, firstColon).trim();
  const password = trimmed.slice(firstColon + 1, secondColon).trim();
  const cookie = trimmed.slice(secondColon + 1).trim();

  if (!alias || !cookie) {
    return null;
  }

  return { alias, password, cookie };
}

export function registerAccountHandlers(ipcMain: IpcMain): void {
  // --- Browser login: open Chromium window → Roblox login → extract cookie ---
  ipcMain.handle('session:loginBrowser', async (event: IpcMainInvokeEvent, accountId?: string) => {
    try {
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      const result = await openRobloxLogin(parentWindow);

      if (!result.success || !result.cookie) {
        return { success: false, error: result.error || 'Login cancelled' };
      }

      // If accountId is provided, save to existing account
      if (accountId) {
        await sessionManager.saveSession(accountId, result.cookie);
        const updated = await accountManager.refreshAccountInfo(accountId);
        return { success: true, data: updated };
      }

      // No accountId → return cookie so frontend can create account + save
      return { success: true, data: { cookie: result.cookie } };
    } catch (err) {
      logger.error('Browser login failed', err);
      return { success: false, error: 'Browser login failed' };
    }
  });

  // --- Add account with browser login in one step ---
  ipcMain.handle('accounts:addWithLogin', async (event: IpcMainInvokeEvent, alias: string) => {
    try {
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      const loginResult = await openRobloxLogin(parentWindow);

      if (!loginResult.success || !loginResult.cookie) {
        return { success: false, error: loginResult.error || 'Login cancelled' };
      }

      // Create account
      const account = await accountManager.addAccount(alias);

      // Save session
      await sessionManager.saveSession(account.id, loginResult.cookie);

      // Refresh info (username, avatar, etc.)
      const updated = await accountManager.refreshAccountInfo(account.id);

      return { success: true, data: updated };
    } catch (err) {
      logger.error('Failed to add account with login', err);
      return { success: false, error: 'Failed to add account with login' };
    }
  });

  ipcMain.handle('accounts:importFromText', async (_event: IpcMainInvokeEvent, text: string) => {
    try {
      const imported: Array<{ alias: string; accountId: string }> = [];
      const failed: Array<{ line: string; reason: string }> = [];

      for (const line of text.split(/\r?\n/)) {
        const parsed = parseImportedAccountLine(line);
        if (!parsed) {
          continue;
        }

        const cookie = normalizeImportedCookie(parsed.cookie);
        const userInfo = await accountManager.fetchUserFromCookie(cookie);
        if (!userInfo) {
          failed.push({ line: line.trim(), reason: 'Invalid or expired cookie' });
          continue;
        }

        const account = await accountManager.importAccount(parsed.alias, parsed.password, cookie);
        if (!account) {
          failed.push({ line: line.trim(), reason: 'Failed to create account' });
          continue;
        }

        imported.push({ alias: account.alias, accountId: account.id });
      }

      return { success: true, data: { imported, failed } };
    } catch (err) {
      logger.error('Failed to import accounts from text', err);
      return { success: false, error: 'Failed to import accounts from text' };
    }
  });

  ipcMain.handle('accounts:exportCsv', async () => {
    try {
      const csv = await accountManager.exportAccountsCsv();
      return { success: true, data: csv };
    } catch (err) {
      logger.error('Failed to export accounts as CSV', err);
      return { success: false, error: 'Failed to export accounts as CSV' };
    }
  });

  // --- Save place ID for an account ---
  ipcMain.handle('accounts:savePlaceId', async (_event: IpcMainInvokeEvent, id: string, placeId: string | null) => {
    try {
      await accountManager.savePlaceId(id, placeId);
      return { success: true };
    } catch (err) {
      logger.error('Failed to save place ID', err);
      return { success: false, error: 'Failed to save place ID' };
    }
  });

  ipcMain.handle('accounts:getAll', async () => {
    try {
      return { success: true, data: await accountManager.getAllAccounts() };
    } catch (err) {
      logger.error('Failed to get accounts', err);
      return { success: false, error: 'Failed to get accounts' };
    }
  });

  ipcMain.handle('accounts:getById', async (_event: IpcMainInvokeEvent, id: string) => {
    try {
      return { success: true, data: await accountManager.getAccountById(id) };
    } catch (err) {
      logger.error('Failed to get account', err);
      return { success: false, error: 'Failed to get account' };
    }
  });

  ipcMain.handle('accounts:add', async (_event: IpcMainInvokeEvent, data: { alias: string }) => {
    try {
      const account = await accountManager.addAccount(data.alias);
      return { success: true, data: account };
    } catch (err) {
      logger.error('Failed to add account', err);
      return { success: false, error: 'Failed to add account' };
    }
  });

  ipcMain.handle('accounts:remove', async (_event: IpcMainInvokeEvent, id: string) => {
    try {
      await sessionManager.clearSession(id);
      await accountManager.removeAccount(id);
      return { success: true };
    } catch (err) {
      logger.error('Failed to remove account', err);
      return { success: false, error: 'Failed to remove account' };
    }
  });

  ipcMain.handle('accounts:refreshInfo', async (_event: IpcMainInvokeEvent, id: string) => {
    try {
      const info = await accountManager.refreshAccountInfo(id);
      return { success: true, data: info };
    } catch (err) {
      logger.error('Failed to refresh account info', err);
      return { success: false, error: 'Failed to refresh account info' };
    }
  });

  // Session handlers
  ipcMain.handle(
    'session:save',
    async (_event: IpcMainInvokeEvent, accountId: string, cookie: string) => {
      try {
        await sessionManager.saveSession(accountId, cookie);
        return { success: true };
      } catch (err) {
        logger.error('Failed to save session', err);
        return { success: false, error: 'Failed to save session' };
      }
    }
  );

  ipcMain.handle('session:validate', async (_event: IpcMainInvokeEvent, accountId: string) => {
    try {
      const valid = await sessionManager.validateSession(accountId);
      return { success: true, data: { valid } };
    } catch (err) {
      logger.error('Failed to validate session', err);
      return { success: false, error: 'Failed to validate session' };
    }
  });

  ipcMain.handle('session:clear', async (_event: IpcMainInvokeEvent, accountId: string) => {
    try {
      await sessionManager.clearSession(accountId);
      return { success: true };
    } catch (err) {
      logger.error('Failed to clear session', err);
      return { success: false, error: 'Failed to clear session' };
    }
  });
}
