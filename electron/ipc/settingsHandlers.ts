import { IpcMain, IpcMainInvokeEvent } from 'electron';
import fs from 'fs';
import path from 'path';
import { getSettings, updateSettings } from '../services/encryptedStorage';
import { Logger } from '../utils/logger';

const logger = new Logger('SettingsIPC');

const ROBLOX_VERSIONS_DIR = path.join(
  process.env.LOCALAPPDATA || '',
  'Roblox',
  'Versions'
);

/**
 * Apply max FPS to all Roblox version folders via ClientAppSettings.json
 */
function applyMaxFps(maxFps: number | undefined): void {
  try {
    if (!fs.existsSync(ROBLOX_VERSIONS_DIR)) {
      logger.warn('Roblox Versions directory not found');
      return;
    }

    const dirs = fs.readdirSync(ROBLOX_VERSIONS_DIR).filter((d) => {
      const full = path.join(ROBLOX_VERSIONS_DIR, d);
      return fs.statSync(full).isDirectory() && d.startsWith('version-');
    });

    for (const dir of dirs) {
      const clientSettingsDir = path.join(ROBLOX_VERSIONS_DIR, dir, 'ClientSettings');
      const settingsFile = path.join(clientSettingsDir, 'ClientAppSettings.json');

      if (!maxFps || maxFps <= 0) {
        // Remove the file if no FPS limit
        if (fs.existsSync(settingsFile)) {
          fs.unlinkSync(settingsFile);
          logger.info(`Removed FPS cap: ${settingsFile}`);
        }
        continue;
      }

      // Create dir if needed
      if (!fs.existsSync(clientSettingsDir)) {
        fs.mkdirSync(clientSettingsDir, { recursive: true });
      }

      // Read existing settings or start fresh
      let existing: Record<string, unknown> = {};
      if (fs.existsSync(settingsFile)) {
        try {
          existing = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
        } catch {
          existing = {};
        }
      }

      existing['DFIntTaskSchedulerTargetFps'] = maxFps;
      fs.writeFileSync(settingsFile, JSON.stringify(existing, null, 2), 'utf8');
      logger.info(`Set FPS cap to ${maxFps} in ${dir}`);
    }
  } catch (err) {
    logger.error('Failed to apply FPS settings', err);
  }
}

export function registerSettingsHandlers(ipcMain: IpcMain): void {
  ipcMain.handle('settings:get', async () => {
    try {
      const settings = getSettings();
      return { success: true, data: settings };
    } catch (err) {
      logger.error('Failed to get settings', err);
      return { success: false, error: 'Failed to get settings' };
    }
  });

  ipcMain.handle(
    'settings:update',
    async (_event: IpcMainInvokeEvent, settings: Record<string, unknown>) => {
      try {
        updateSettings(settings);

        // Apply FPS setting immediately
        if ('maxFps' in settings) {
          applyMaxFps(settings.maxFps as number | undefined);
        }

        return { success: true };
      } catch (err) {
        logger.error('Failed to update settings', err);
        return { success: false, error: 'Failed to update settings' };
      }
    }
  );
}
