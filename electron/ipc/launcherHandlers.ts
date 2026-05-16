import { IpcMain, IpcMainInvokeEvent, BrowserWindow } from 'electron';
import { RobloxLauncher } from '../services/robloxLauncher';
import { InstanceMonitor } from '../services/instanceMonitor';
import { AccountManager } from '../services/accountManager';
import { Logger } from '../utils/logger';

const logger = new Logger('LauncherIPC');
const launcher = new RobloxLauncher();
const monitor = new InstanceMonitor(launcher);
const accountManager = new AccountManager();

// Start monitoring on module load
monitor.startMonitoring();

export function registerLauncherHandlers(ipcMain: IpcMain): void {
  // Helper: send monitor updates to renderer
  const sendMonitorUpdate = () => {
    try {
      const windows = BrowserWindow.getAllWindows();
      for (const win of windows) {
        if (!win.isDestroyed()) {
          win.webContents.send('monitor:update', monitor.getInstances());
        }
      }
    } catch {
      // ignore
    }
  };

  monitor.setOnUpdate(sendMonitorUpdate);

  ipcMain.handle(
    'launcher:launch',
    async (
      _event: IpcMainInvokeEvent,
      accountId: string,
      placeId?: number,
      serverId?: string
    ) => {
      try {
        const result = await launcher.launch(accountId, placeId, serverId);
        return { success: true, data: result };
      } catch (err) {
        logger.error('Failed to launch Roblox', err);
        return { success: false, error: 'Failed to launch Roblox' };
      }
    }
  );

  ipcMain.handle(
    'launcher:multiLaunch',
    async (
      _event: IpcMainInvokeEvent,
      accountIds: string[],
      placeId?: number,
      serverId?: string
    ) => {
      try {
        // Launch each instance one-by-one, register (id→pid→log) immediately after each
        let success = 0;
        const failed: string[] = [];

        for (let i = 0; i < accountIds.length; i++) {
          const id = accountIds[i];
          const account = await accountManager.getAccountById(id);
          const name = account?.username || account?.display_name || id;

          logger.info(`[${i + 1}/${accountIds.length}] Launching ${name}...`);

          try {
            const result = await launcher.launch(id, placeId, serverId);
            if (result.success) {
              success++;

              // Register instance immediately → finds PID + waits for log
              await monitor.registerInstance(id, name, placeId, serverId);

              logger.info(`[${i + 1}/${accountIds.length}] ${name} registered, ready for next`);
            } else {
              failed.push(id);
              logger.warn(`[${i + 1}/${accountIds.length}] ${name} launch failed: ${result.error}`);
            }
          } catch (err) {
            failed.push(id);
            logger.error(`[${i + 1}/${accountIds.length}] ${name} error`, err);
          }

          // Wait between launches
          if (i < accountIds.length - 1) {
            logger.info('Waiting 5s before next launch...');
            await new Promise((r) => setTimeout(r, 5000));
          }
        }

        logger.info(`Multi-launch complete: ${success}/${accountIds.length} succeeded`);
        return { success: true, data: { total: accountIds.length, success, failed } };
      } catch (err) {
        logger.error('Failed to multi-launch', err);
        return { success: false, error: 'Failed to multi-launch Roblox' };
      }
    }
  );

  ipcMain.handle('launcher:getRunning', async () => {
    try {
      const processes = await launcher.getRunningInstances();
      return { success: true, data: processes };
    } catch (err) {
      logger.error('Failed to get running instances', err);
      return { success: false, error: 'Failed to get running instances' };
    }
  });

  ipcMain.handle('launcher:killProcess', async (_event: IpcMainInvokeEvent, pid: number) => {
    try {
      await launcher.killProcess(pid);
      return { success: true };
    } catch (err) {
      logger.error('Failed to kill process', err);
      return { success: false, error: 'Failed to kill process' };
    }
  });

  // --- Instance Monitor IPC ---
  ipcMain.handle('monitor:getInstances', () => {
    return { success: true, data: monitor.getInstances() };
  });

  ipcMain.handle('monitor:setAutoRelaunch', (_event: IpcMainInvokeEvent, enabled: boolean) => {
    monitor.setAutoRelaunch(enabled);
    return { success: true };
  });

  ipcMain.handle('monitor:getAutoRelaunch', () => {
    return { success: true, data: monitor.getAutoRelaunch() };
  });

  ipcMain.handle('monitor:removeInstance', (_event: IpcMainInvokeEvent, accountId: string) => {
    monitor.removeInstance(accountId);
    return { success: true };
  });

  ipcMain.handle('monitor:relaunch', async (_event: IpcMainInvokeEvent, accountId: string) => {
    try {
      await monitor.manualRelaunch(accountId);
      return { success: true };
    } catch (err) {
      logger.error('Manual relaunch failed', err);
      return { success: false, error: 'Relaunch failed' };
    }
  });
}
