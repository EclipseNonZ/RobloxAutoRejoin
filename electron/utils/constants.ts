import { app } from 'electron';
import path from 'path';

export const APP_NAME = 'RobloxAccountManager';
export const DATA_DIR = path.join(app.getPath('userData'), 'data');
export const DB_PATH = path.join(DATA_DIR, 'accounts.db');
export const LOG_PATH = path.join(DATA_DIR, 'app.log');

export const ROBLOX_API = {
  USERS_V1: 'https://users.roblox.com/v1',
  AUTH_V1: 'https://auth.roblox.com/v1',
  THUMBNAILS_V1: 'https://thumbnails.roblox.com/v1',
} as const;

export const ROBLOX_PROTOCOL = 'roblox-player:1';

export const ROBLOX_PLAYER_PATHS = [
  path.join(
    process.env.LOCALAPPDATA || '',
    'Roblox',
    'Versions'
  ),
] as const;

export const SESSION_COOKIE_NAME = '.ROBLOSECURITY';
