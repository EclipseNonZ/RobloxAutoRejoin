import React, { useEffect, useState } from 'react';
import { Save, FolderOpen, Zap, Puzzle, Server, Download } from 'lucide-react';
import { getAPI } from '../utils/ipc';
import type { AppSettings } from '../types';

const Settings: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const api = getAPI();
      const result = await api.settings.get();
      if (result.success && result.data) {
        setSettings(result.data);
      }
    } catch {
      // fallback to defaults
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const api = getAPI();
      await api.settings.update(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // handle error
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const api = getAPI();
      const result = await api.accounts.exportCsv();
      if (!result.success || !result.data) {
        return;
      }

      const blob = new Blob([result.data], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'roblox-accounts.csv';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      // handle error
    } finally {
      setExporting(false);
    }
  };

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-sm text-surface-200/60 mt-1">Configure application preferences</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary flex items-center gap-2"
        >
          <Save size={16} />
          {saved ? 'Saved!' : saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      <div className="mb-6 card flex items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-white">Export Accounts</h2>
          <p className="text-sm text-surface-200/60 mt-1">
            Download all accounts as CSV in username,password,cookie format.
          </p>
          <p className="text-xs text-surface-200/40 mt-1">
            Example: test,pass,cookie
          </p>
        </div>
        <button
          onClick={handleExportCsv}
          disabled={exporting}
          className="btn-secondary flex items-center gap-2 whitespace-nowrap"
        >
          <Download size={16} />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      <div className="space-y-6">
        {/* General */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <FolderOpen size={16} />
            General
          </h2>

          <div>
            <label className="block text-sm font-medium text-surface-200 mb-1.5">
              Roblox Installation Path
            </label>
            <input
              type="text"
              value={settings.robloxPath || ''}
              onChange={(e) => updateSetting('robloxPath', e.target.value)}
              placeholder="Auto-detect (leave empty)"
              className="input-field w-full"
            />
            <p className="mt-1 text-xs text-surface-200/40">
              Leave empty to auto-detect. Set manually if Roblox is in a custom location.
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-surface-200">Auto-refresh Sessions</p>
              <p className="text-xs text-surface-200/40">
                Periodically validate session cookies
              </p>
            </div>
            <button
              onClick={() =>
                updateSetting('autoRefreshSessions', !settings.autoRefreshSessions)
              }
              className={`w-11 h-6 rounded-full transition-colors relative ${
                settings.autoRefreshSessions ? 'bg-brand-600' : 'bg-surface-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                  settings.autoRefreshSessions ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {settings.autoRefreshSessions && (
            <div>
              <label className="block text-sm font-medium text-surface-200 mb-1.5">
                Refresh Interval (minutes)
              </label>
              <input
                type="number"
                value={settings.refreshIntervalMinutes || 30}
                onChange={(e) =>
                  updateSetting('refreshIntervalMinutes', parseInt(e.target.value, 10))
                }
                min={5}
                max={1440}
                className="input-field w-32"
              />
            </div>
          )}
        </div>

        {/* Max FPS */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Zap size={16} />
            Max FPS
          </h2>
          <p className="text-sm text-surface-200/50">
            Set the maximum FPS for all Roblox instances. Applied via ClientAppSettings.json.
          </p>

          <div className="flex items-center gap-4">
            <div>
              <label className="block text-sm font-medium text-surface-200 mb-1.5">
                FPS Limit
              </label>
              <input
                type="number"
                value={settings.maxFps || ''}
                onChange={(e) => {
                  const val = e.target.value ? parseInt(e.target.value, 10) : undefined;
                  updateSetting('maxFps', val);
                }}
                placeholder="No limit"
                min={1}
                max={999}
                className="input-field w-32"
              />
              <p className="mt-1 text-xs text-surface-200/40">
                Leave empty for no limit. Common: 30, 60, 120, 240
              </p>
            </div>

            <div className="flex gap-2 mt-2">
              {[30, 60, 120, 240].map((fps) => (
                <button
                  key={fps}
                  onClick={() => updateSetting('maxFps', fps)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                    settings.maxFps === fps
                      ? 'bg-brand-600 text-white'
                      : 'bg-surface-700 text-surface-200/60 hover:bg-surface-600'
                  }`}
                >
                  {fps}
                </button>
              ))}
              <button
                onClick={() => updateSetting('maxFps', undefined)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                  !settings.maxFps
                    ? 'bg-brand-600 text-white'
                    : 'bg-surface-700 text-surface-200/60 hover:bg-surface-600'
                }`}
              >
                No Limit
              </button>
            </div>
          </div>
        </div>

        {/* Auto-Join Private Server Placeholder */}
        <div className="card space-y-4 opacity-60">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Server size={16} />
            Auto-Join Private Server
            <span className="text-xs bg-surface-700 text-surface-200/50 px-2 py-0.5 rounded-full">
              Coming Soon
            </span>
          </h2>
          <p className="text-sm text-surface-200/50">
            Automatically join private servers by pasting a private server link.
          </p>
        </div>

        {/* Plugin System Placeholder */}
        <div className="card space-y-4 opacity-60">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Puzzle size={16} />
            Plugins
            <span className="text-xs bg-surface-700 text-surface-200/50 px-2 py-0.5 rounded-full">
              Coming Soon
            </span>
          </h2>
          <p className="text-sm text-surface-200/50">
            Extend functionality with plugins. Plugins can hook into launch events and add custom
            features.
          </p>
          <div className="border border-dashed border-surface-700 rounded-lg p-6 text-center">
            <Puzzle size={24} className="mx-auto text-surface-200/20 mb-2" />
            <p className="text-xs text-surface-200/30">No plugins installed</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
