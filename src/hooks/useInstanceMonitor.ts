import { useState, useEffect, useCallback } from 'react';
import type { MonitoredInstance } from '../types';
import { getAPI } from '../utils/ipc';

interface UseInstanceMonitorReturn {
  instances: MonitoredInstance[];
  autoRelaunch: boolean;
  setAutoRelaunch: (enabled: boolean) => Promise<void>;
  removeInstance: (accountId: string) => Promise<void>;
  relaunch: (accountId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

export function useInstanceMonitor(): UseInstanceMonitorReturn {
  const [instances, setInstances] = useState<MonitoredInstance[]>([]);
  const [autoRelaunch, setAutoRelaunchState] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const api = getAPI();
      const result = await api.monitor.getInstances();
      if (result.success && result.data) {
        setInstances(result.data);
      }
    } catch {
      // silently fail
    }
  }, []);

  // Subscribe to real-time updates from main process
  useEffect(() => {
    const api = getAPI();

    // Initial fetch
    refresh();

    // Fetch auto-relaunch state
    api.monitor.getAutoRelaunch().then((res) => {
      if (res.success && res.data !== undefined) {
        setAutoRelaunchState(res.data);
      }
    });

    // Listen for updates pushed from main process
    const unsubscribe = api.monitor.onUpdate((newInstances) => {
      setInstances(newInstances as MonitoredInstance[]);
    });

    // Also poll periodically as backup
    const interval = setInterval(refresh, 60000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [refresh]);

  const setAutoRelaunch = useCallback(async (enabled: boolean) => {
    try {
      const api = getAPI();
      await api.monitor.setAutoRelaunch(enabled);
      setAutoRelaunchState(enabled);
    } catch {
      // ignore
    }
  }, []);

  const removeInstance = useCallback(async (accountId: string) => {
    try {
      const api = getAPI();
      await api.monitor.removeInstance(accountId);
      await refresh();
    } catch {
      // ignore
    }
  }, [refresh]);

  const relaunch = useCallback(async (accountId: string) => {
    try {
      const api = getAPI();
      await api.monitor.relaunch(accountId);
    } catch {
      // ignore
    }
  }, []);

  return {
    instances,
    autoRelaunch,
    setAutoRelaunch,
    removeInstance,
    relaunch,
    refresh,
  };
}
