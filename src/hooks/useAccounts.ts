import { useState, useEffect, useCallback } from 'react';
import type { Account } from '../types';
import { getAPI } from '../utils/ipc';

interface UseAccountsReturn {
  accounts: Account[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addAccount: (alias: string) => Promise<Account | null>;
  addAccountWithLogin: () => Promise<Account | null>;
  importAccountsFromText: (text: string) => Promise<{ imported: Array<{ alias: string; accountId: string }>; failed: Array<{ line: string; reason: string }> }>;
  loginBrowser: (accountId: string) => Promise<Account | null>;
  removeAccount: (id: string) => Promise<boolean>;
  renameAccount: (id: string, alias: string) => Promise<boolean>;
  refreshAccountInfo: (id: string) => Promise<Account | null>;
  saveSession: (accountId: string, cookie: string) => Promise<boolean>;
  validateSession: (accountId: string) => Promise<boolean>;
  clearSession: (accountId: string) => Promise<boolean>;
  savePlaceId: (id: string, placeId: string | null) => Promise<boolean>;
}

export function useAccounts(): UseAccountsReturn {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const api = getAPI();
      const result = await api.accounts.getAll();
      if (result.success && result.data) {
        setAccounts(result.data);
      } else {
        setError(result.error || 'Failed to load accounts');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addAccount = useCallback(
    async (alias: string): Promise<Account | null> => {
      try {
        const api = getAPI();
        const result = await api.accounts.add({ alias });
        if (result.success && result.data) {
          await refresh();
          return result.data;
        }
        setError(result.error || 'Failed to add account');
        return null;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        return null;
      }
    },
    [refresh]
  );

  const addAccountWithLogin = useCallback(
    async (): Promise<Account | null> => {
      try {
        const api = getAPI();
        const result = await api.accounts.addWithLogin();
        if (result.success && result.data) {
          await refresh();
          return result.data;
        }
        setError(result.error || 'Login cancelled');
        return null;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        return null;
      }
    },
    [refresh]
  );

  const importAccountsFromText = useCallback(
    async (text: string): Promise<{ imported: Array<{ alias: string; accountId: string }>; failed: Array<{ line: string; reason: string }> }> => {
      try {
        const api = getAPI();
        const result = await api.accounts.importFromText(text);
        if (result.success && result.data) {
          await refresh();
          return result.data;
        }
        setError(result.error || 'Failed to import accounts');
        return { imported: [], failed: [] };
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        return { imported: [], failed: [] };
      }
    },
    [refresh]
  );

  const loginBrowser = useCallback(
    async (accountId: string): Promise<Account | null> => {
      try {
        const api = getAPI();
        const result = await api.session.loginBrowser(accountId);
        if (result.success && result.data) {
          await refresh();
          return result.data;
        }
        setError(result.error || 'Login cancelled');
        return null;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        return null;
      }
    },
    [refresh]
  );

  const removeAccount = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const api = getAPI();
        const result = await api.accounts.remove(id);
        if (result.success) {
          await refresh();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refresh]
  );

  const renameAccount = useCallback(
    async (id: string, alias: string): Promise<boolean> => {
      try {
        const api = getAPI();
        const result = await api.accounts.rename(id, alias);
        if (result.success) {
          await refresh();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refresh]
  );

  const refreshAccountInfo = useCallback(
    async (id: string): Promise<Account | null> => {
      try {
        const api = getAPI();
        const result = await api.accounts.refreshInfo(id);
        if (result.success && result.data) {
          await refresh();
          return result.data;
        }
        return null;
      } catch {
        return null;
      }
    },
    [refresh]
  );

  const saveSession = useCallback(
    async (accountId: string, cookie: string): Promise<boolean> => {
      try {
        const api = getAPI();
        const result = await api.session.save(accountId, cookie);
        if (result.success) {
          await refresh();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refresh]
  );

  const validateSession = useCallback(async (accountId: string): Promise<boolean> => {
    try {
      const api = getAPI();
      const result = await api.session.validate(accountId);
      return result.success && result.data?.valid === true;
    } catch {
      return false;
    }
  }, []);

  const clearSession = useCallback(
    async (accountId: string): Promise<boolean> => {
      try {
        const api = getAPI();
        const result = await api.session.clear(accountId);
        if (result.success) {
          await refresh();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refresh]
  );

  const savePlaceId = useCallback(
    async (id: string, placeId: string | null): Promise<boolean> => {
      try {
        const api = getAPI();
        const result = await api.accounts.savePlaceId(id, placeId);
        if (result.success) {
          await refresh();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refresh]
  );

  return {
    accounts,
    loading,
    error,
    refresh,
    addAccount,
    addAccountWithLogin,
    importAccountsFromText,
    loginBrowser,
    removeAccount,
    renameAccount,
    refreshAccountInfo,
    saveSession,
    validateSession,
    clearSession,
    savePlaceId,
  };
}
