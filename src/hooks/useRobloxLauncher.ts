import { useState, useCallback } from 'react';
import type { RunningInstance, LaunchResult } from '../types';
import { getAPI } from '../utils/ipc';

interface MultiLaunchResult {
  total: number;
  success: number;
  failed: string[];
}

interface UseRobloxLauncherReturn {
  running: RunningInstance[];
  launching: boolean;
  launch: (accountId: string, placeId?: number, serverId?: string) => Promise<LaunchResult | null>;
  multiLaunch: (accountIds: string[], placeId?: number, serverId?: string) => Promise<MultiLaunchResult | null>;
  refreshRunning: () => Promise<void>;
  killProcess: (pid: number) => Promise<boolean>;
}

export function useRobloxLauncher(): UseRobloxLauncherReturn {
  const [running, setRunning] = useState<RunningInstance[]>([]);
  const [launching, setLaunching] = useState(false);

  const refreshRunning = useCallback(async () => {
    try {
      const api = getAPI();
      const result = await api.launcher.getRunning();
      if (result.success && result.data) {
        setRunning(result.data);
      }
    } catch {
      // silently fail
    }
  }, []);

  const launch = useCallback(
    async (
      accountId: string,
      placeId?: number,
      serverId?: string
    ): Promise<LaunchResult | null> => {
      try {
        setLaunching(true);
        const api = getAPI();
        const result = await api.launcher.launch(accountId, placeId, serverId);
        await refreshRunning();
        return result.data || null;
      } catch {
        return null;
      } finally {
        setLaunching(false);
      }
    },
    [refreshRunning]
  );

  const multiLaunch = useCallback(
    async (
      accountIds: string[],
      placeId?: number,
      serverId?: string
    ): Promise<MultiLaunchResult | null> => {
      try {
        setLaunching(true);
        const api = getAPI();
        const result = await api.launcher.multiLaunch(accountIds, placeId, serverId);
        await refreshRunning();
        return result.data || null;
      } catch {
        return null;
      } finally {
        setLaunching(false);
      }
    },
    [refreshRunning]
  );

  const killProcess = useCallback(
    async (pid: number): Promise<boolean> => {
      try {
        const api = getAPI();
        const result = await api.launcher.killProcess(pid);
        if (result.success) {
          await refreshRunning();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refreshRunning]
  );

  return { running, launching, launch, multiLaunch, refreshRunning, killProcess };
}
