import React, { useEffect, useState } from 'react';
import { Gamepad2, Users, Activity, RefreshCw, Rocket, Loader2, Check, X, Square, RotateCcw, Trash2, Eye, ToggleLeft, ToggleRight } from 'lucide-react';
import { useAccounts } from '../hooks/useAccounts';
import { useRobloxLauncher } from '../hooks/useRobloxLauncher';
import { useInstanceMonitor } from '../hooks/useInstanceMonitor';

const STATUS_COLORS: Record<string, string> = {
  running: 'bg-emerald-500',
  disconnected: 'bg-red-500',
  relaunching: 'bg-amber-500 animate-pulse',
  dead: 'bg-surface-500',
};

const STATUS_TEXT_COLORS: Record<string, string> = {
  running: 'text-emerald-400',
  disconnected: 'text-red-400',
  relaunching: 'text-amber-400',
  dead: 'text-surface-400',
};

const Dashboard: React.FC = () => {
  const { accounts, loading, refresh } = useAccounts();
  const { running, launching, multiLaunch, refreshRunning, killProcess } = useRobloxLauncher();
  const { instances, autoRelaunch, setAutoRelaunch, removeInstance, relaunch } = useInstanceMonitor();
  const [refreshing, setRefreshing] = useState(false);

  // Multi-launch state
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [placeId, setPlaceId] = useState('');
  const [multiResult, setMultiResult] = useState<{ total: number; success: number; failed: string[] } | null>(null);

  useEffect(() => {
    refreshRunning();
    const interval = setInterval(refreshRunning, 5000);
    return () => clearInterval(interval);
  }, [refreshRunning]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refresh(), refreshRunning()]);
    setRefreshing(false);
  };

  const activeAccounts = accounts.filter((a) => a.session_valid);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selected.size === activeAccounts.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(activeAccounts.map((a) => a.id)));
    }
  };

  const handleMultiLaunch = async () => {
    if (selected.size === 0) return;
    setMultiResult(null);
    const pid = placeId.trim() ? parseInt(placeId.trim(), 10) : undefined;
    const result = await multiLaunch(Array.from(selected), pid);
    if (result) {
      setMultiResult(result);
    }
  };

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-surface-200/60 mt-1">
            Manage your Roblox accounts and sessions
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="btn-secondary flex items-center gap-2"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="card flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-brand-600/20 flex items-center justify-center">
            <Users size={20} className="text-brand-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{accounts.length}</p>
            <p className="text-xs text-surface-200/50">Total Accounts</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-600/20 flex items-center justify-center">
            <Activity size={20} className="text-emerald-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{activeAccounts.length}</p>
            <p className="text-xs text-surface-200/50">Active Sessions</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-purple-600/20 flex items-center justify-center">
            <Gamepad2 size={20} className="text-purple-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{running.length}</p>
            <p className="text-xs text-surface-200/50">Running Instances</p>
          </div>
        </div>
      </div>

      {/* Multi-Launch Section */}
      {activeAccounts.length > 0 && (
        <div className="card mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Rocket size={20} className="text-brand-400" />
              Multi-Launch
            </h2>
            <button onClick={selectAll} className="text-xs text-brand-400 hover:text-brand-300">
              {selected.size === activeAccounts.length ? 'Deselect All' : 'Select All'}
            </button>
          </div>

          {/* Place ID input */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-surface-200 mb-1">Place ID</label>
            <input
              type="text"
              value={placeId}
              onChange={(e) => setPlaceId(e.target.value)}
              placeholder="e.g., 606849621"
              className="input-field w-full text-sm"
            />
          </div>

          {/* Account selection */}
          <div className="space-y-1 mb-4 max-h-48 overflow-y-auto">
            {activeAccounts.map((account) => (
              <label
                key={account.id}
                className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                  selected.has(account.id)
                    ? 'bg-brand-600/20 border border-brand-500/30'
                    : 'bg-surface-800 border border-transparent hover:bg-surface-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected.has(account.id)}
                  onChange={() => toggleSelect(account.id)}
                  className="accent-brand-500"
                />
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {account.avatar_url ? (
                    <img src={account.avatar_url} alt="" className="w-6 h-6 rounded-full" />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-surface-600" />
                  )}
                  <span className="text-sm text-white truncate">
                    {account.username || account.alias}
                  </span>
                  {account.saved_place_id && !placeId.trim() && (
                    <span className="text-[10px] text-surface-200/30 ml-auto shrink-0">
                      Place: {account.saved_place_id}
                    </span>
                  )}
                </div>
              </label>
            ))}
          </div>

          {/* Launch button */}
          <button
            onClick={handleMultiLaunch}
            disabled={launching || selected.size === 0}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {launching ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Launching {selected.size} account(s)...
              </>
            ) : (
              <>
                <Rocket size={18} />
                Launch {selected.size} Account{selected.size !== 1 ? 's' : ''}
                {placeId.trim() ? ` → Place ${placeId.trim()}` : ''}
              </>
            )}
          </button>

          {/* Result */}
          {multiResult && (
            <div className={`mt-3 p-3 rounded-lg text-sm ${
              multiResult.failed.length === 0
                ? 'bg-emerald-900/30 text-emerald-300'
                : 'bg-amber-900/30 text-amber-300'
            }`}>
              <div className="flex items-center gap-2">
                {multiResult.failed.length === 0 ? <Check size={16} /> : <X size={16} />}
                {multiResult.success}/{multiResult.total} launched successfully
              </div>
            </div>
          )}
        </div>
      )}

      {/* Instance Monitor */}
      {(instances.length > 0 || running.length > 0) && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Eye size={20} className="text-brand-400" />
              Instance Monitor
            </h2>
            <button
              onClick={() => setAutoRelaunch(!autoRelaunch)}
              className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg transition-colors ${
                autoRelaunch
                  ? 'bg-emerald-900/30 text-emerald-400'
                  : 'bg-surface-700 text-surface-300'
              }`}
              title={autoRelaunch ? 'Auto-relaunch ON' : 'Auto-relaunch OFF'}
            >
              {autoRelaunch ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
              Auto-Relaunch
            </button>
          </div>

          {/* Monitored instances */}
          {instances.length > 0 && (
            <div className="space-y-2 mb-3">
              {instances.map((inst) => (
                <div
                  key={inst.accountId}
                  className="card p-3"
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${STATUS_COLORS[inst.status] || 'bg-surface-500'}`} />
                      <span className="text-sm font-medium text-white">{inst.accountName}</span>
                      <span className={`text-[10px] uppercase font-bold ${STATUS_TEXT_COLORS[inst.status] || 'text-surface-400'}`}>
                        {inst.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {inst.status === 'dead' || inst.status === 'disconnected' ? (
                        <button
                          onClick={() => relaunch(inst.accountId)}
                          className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-surface-700"
                          title="Relaunch"
                        >
                          <RotateCcw size={12} />
                        </button>
                      ) : null}
                      {inst.pid > 0 && inst.status === 'running' && (
                        <button
                          onClick={() => killProcess(inst.pid)}
                          className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-surface-700"
                          title="Kill"
                        >
                          <Square size={12} />
                        </button>
                      )}
                      <button
                        onClick={() => removeInstance(inst.accountId)}
                        className="text-xs text-surface-400 hover:text-surface-200 flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-surface-700"
                        title="Remove from monitor"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-surface-200/40">
                    {inst.pid > 0 && <span>PID: {inst.pid}</span>}
                    {inst.placeId && <span>Place: {inst.placeId}</span>}
                    {inst.disconnectCount > 0 && (
                      <span className="text-amber-400/60">Disconnects: {inst.disconnectCount}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-surface-200/30 mt-1 truncate">
                    {inst.lastLog}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Unmonitored running processes */}
          {running.filter((r) => !instances.some((i) => i.pid === r.pid)).length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-surface-200/30 mb-1">Other Roblox Processes</p>
              {running
                .filter((r) => !instances.some((i) => i.pid === r.pid))
                .map((instance) => (
                  <div
                    key={instance.pid}
                    className="flex items-center justify-between px-3 py-1.5 bg-surface-800 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-surface-400" />
                      <span className="text-xs text-surface-200">{instance.name}</span>
                      <span className="text-[10px] text-surface-200/30">PID: {instance.pid}</span>
                    </div>
                    <button
                      onClick={() => killProcess(instance.pid)}
                      className="text-[10px] text-red-400/60 hover:text-red-300"
                    >
                      Kill
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Quick start */}
      {!loading && accounts.length === 0 && (
        <div className="card text-center py-12">
          <Gamepad2 size={48} className="mx-auto text-surface-200/20 mb-4" />
          <h2 className="text-lg font-semibold text-white mb-2">
            Welcome to Roblox Account Manager
          </h2>
          <p className="text-sm text-surface-200/50 max-w-md mx-auto">
            Get started by adding your first account using the + button in the sidebar.
            Then set up your session cookie to enable launching.
          </p>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
