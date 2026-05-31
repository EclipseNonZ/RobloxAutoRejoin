import { contextBridge, ipcRenderer } from 'electron';

export interface ElectronAPI {
  // Account management
  accounts: {
    getAll: () => Promise<unknown>;
    getById: (id: string) => Promise<unknown>;
    add: (data: { alias: string }) => Promise<unknown>;
    addWithLogin: () => Promise<unknown>;
    importFromText: (text: string) => Promise<unknown>;
    exportCsv: () => Promise<unknown>;
    remove: (id: string) => Promise<unknown>;
    rename: (id: string, alias: string) => Promise<unknown>;
    refreshInfo: (id: string) => Promise<unknown>;
    savePlaceId: (id: string, placeId: string | null) => Promise<unknown>;
  };
  // Session management
  session: {
    save: (accountId: string, cookie: string) => Promise<unknown>;
    loginBrowser: (accountId?: string) => Promise<unknown>;
    validate: (accountId: string) => Promise<unknown>;
    clear: (accountId: string) => Promise<unknown>;
  };
  // Launcher
  launcher: {
    launch: (accountId: string, placeId?: number, serverId?: string) => Promise<unknown>;
    multiLaunch: (accountIds: string[], placeId?: number, serverId?: string) => Promise<unknown>;
    getRunning: () => Promise<unknown>;
    killProcess: (pid: number) => Promise<unknown>;
  };
  // Instance Monitor
  monitor: {
    getInstances: () => Promise<unknown>;
    setAutoRelaunch: (enabled: boolean) => Promise<unknown>;
    getAutoRelaunch: () => Promise<unknown>;
    removeInstance: (accountId: string) => Promise<unknown>;
    relaunch: (accountId: string) => Promise<unknown>;
    onUpdate: (callback: (instances: unknown[]) => void) => () => void;
  };
  // Settings
  settings: {
    get: () => Promise<unknown>;
    update: (settings: Record<string, unknown>) => Promise<unknown>;
  };
  // Window controls
  window: {
    minimize: () => void;
    maximize: () => void;
    close: () => void;
  };
}

const api: ElectronAPI = {
  accounts: {
    getAll: () => ipcRenderer.invoke('accounts:getAll'),
    getById: (id) => ipcRenderer.invoke('accounts:getById', id),
    add: (data) => ipcRenderer.invoke('accounts:add', data),
    addWithLogin: () => ipcRenderer.invoke('accounts:addWithLogin'),
    importFromText: (text) => ipcRenderer.invoke('accounts:importFromText', text),
    exportCsv: () => ipcRenderer.invoke('accounts:exportCsv'),
    remove: (id) => ipcRenderer.invoke('accounts:remove', id),
    rename: (id, alias) => ipcRenderer.invoke('accounts:rename', id, alias),
    refreshInfo: (id) => ipcRenderer.invoke('accounts:refreshInfo', id),
    savePlaceId: (id, placeId) => ipcRenderer.invoke('accounts:savePlaceId', id, placeId),
  },
  session: {
    save: (accountId, cookie) => ipcRenderer.invoke('session:save', accountId, cookie),
    loginBrowser: (accountId?) => ipcRenderer.invoke('session:loginBrowser', accountId),
    validate: (accountId) => ipcRenderer.invoke('session:validate', accountId),
    clear: (accountId) => ipcRenderer.invoke('session:clear', accountId),
  },
  launcher: {
    launch: (accountId, placeId, serverId) =>
      ipcRenderer.invoke('launcher:launch', accountId, placeId, serverId),
    multiLaunch: (accountIds, placeId, serverId) =>
      ipcRenderer.invoke('launcher:multiLaunch', accountIds, placeId, serverId),
    getRunning: () => ipcRenderer.invoke('launcher:getRunning'),
    killProcess: (pid) => ipcRenderer.invoke('launcher:killProcess', pid),
  },
  monitor: {
    getInstances: () => ipcRenderer.invoke('monitor:getInstances'),
    setAutoRelaunch: (enabled) => ipcRenderer.invoke('monitor:setAutoRelaunch', enabled),
    getAutoRelaunch: () => ipcRenderer.invoke('monitor:getAutoRelaunch'),
    removeInstance: (accountId) => ipcRenderer.invoke('monitor:removeInstance', accountId),
    relaunch: (accountId) => ipcRenderer.invoke('monitor:relaunch', accountId),
    onUpdate: (callback) => {
      const handler = (_event: unknown, instances: unknown[]) => callback(instances);
      ipcRenderer.on('monitor:update', handler);
      return () => ipcRenderer.removeListener('monitor:update', handler);
    },
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (settings) => ipcRenderer.invoke('settings:update', settings),
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
