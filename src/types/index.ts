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

export interface RunningInstance {
  pid: number;
  name: string;
}

export interface LaunchResult {
  success: boolean;
  pid?: number;
  error?: string;
}

export interface IpcResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AppSettings {
  robloxPath?: string;
  maxFps?: number;
  fpsUnlockerEnabled?: boolean;
  fpsUnlockerPath?: string;
  autoRefreshSessions?: boolean;
  refreshIntervalMinutes?: number;
  theme?: 'dark' | 'light';
  [key: string]: unknown;
}

export type SessionStatus = 'valid' | 'invalid' | 'unknown' | 'none';

export interface MonitoredInstance {
  accountId: string;
  accountName: string;
  robloxUserId: string;
  pid: number;
  placeId?: number;
  serverId?: string;
  status: 'running' | 'disconnected' | 'relaunching' | 'dead';
  lastLog: string;
  startedAt: number;
  disconnectCount: number;
}

export interface ElectronAPI {
  accounts: {
    getAll: () => Promise<IpcResponse<Account[]>>;
    getById: (id: string) => Promise<IpcResponse<Account>>;
    add: (data: { alias: string }) => Promise<IpcResponse<Account>>;
    addWithLogin: () => Promise<IpcResponse<Account>>;
    importFromText: (text: string) => Promise<IpcResponse<{ imported: Array<{ alias: string; accountId: string }>; failed: Array<{ line: string; reason: string }> }>>;
    exportCsv: () => Promise<IpcResponse<string>>;
    remove: (id: string) => Promise<IpcResponse>;
    rename: (id: string, alias: string) => Promise<IpcResponse>;
    refreshInfo: (id: string) => Promise<IpcResponse<Account>>;
    savePlaceId: (id: string, placeId: string | null) => Promise<IpcResponse>;
  };
  session: {
    save: (accountId: string, cookie: string) => Promise<IpcResponse>;
    loginBrowser: (accountId?: string) => Promise<IpcResponse<Account>>;
    validate: (accountId: string) => Promise<IpcResponse<{ valid: boolean }>>;
    clear: (accountId: string) => Promise<IpcResponse>;
  };
  launcher: {
    launch: (
      accountId: string,
      placeId?: number,
      serverId?: string
    ) => Promise<IpcResponse<LaunchResult>>;
    multiLaunch: (
      accountIds: string[],
      placeId?: number,
      serverId?: string
    ) => Promise<IpcResponse<{ total: number; success: number; failed: string[] }>>;
    getRunning: () => Promise<IpcResponse<RunningInstance[]>>;
    killProcess: (pid: number) => Promise<IpcResponse>;
  };
  monitor: {
    getInstances: () => Promise<IpcResponse<MonitoredInstance[]>>;
    setAutoRelaunch: (enabled: boolean) => Promise<IpcResponse>;
    getAutoRelaunch: () => Promise<IpcResponse<boolean>>;
    removeInstance: (accountId: string) => Promise<IpcResponse>;
    relaunch: (accountId: string) => Promise<IpcResponse>;
    onUpdate: (callback: (instances: MonitoredInstance[]) => void) => () => void;
  };
  settings: {
    get: () => Promise<IpcResponse<AppSettings>>;
    update: (settings: Record<string, unknown>) => Promise<IpcResponse>;
  };
  window: {
    minimize: () => void;
    maximize: () => void;
    close: () => void;
  };
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
