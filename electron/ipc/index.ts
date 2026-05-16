import { IpcMain } from 'electron';
import { registerAccountHandlers } from './accountHandlers';
import { registerLauncherHandlers } from './launcherHandlers';
import { registerSettingsHandlers } from './settingsHandlers';

export function registerAllHandlers(ipcMain: IpcMain): void {
  registerAccountHandlers(ipcMain);
  registerLauncherHandlers(ipcMain);
  registerSettingsHandlers(ipcMain);
}
