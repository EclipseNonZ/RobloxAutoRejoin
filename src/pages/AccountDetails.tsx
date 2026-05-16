import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Trash2,
  RefreshCw,
  Key,
  Shield,
  Edit2,
  Check,
  X,
  Clock,
  User,
  Globe,
} from 'lucide-react';
import { useAccounts } from '../hooks/useAccounts';
import type { Account } from '../types';
import LaunchButton from '../components/LaunchButton';
import SessionStatus from '../components/SessionStatus';

const AccountDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    accounts,
    removeAccount,
    renameAccount,
    refreshAccountInfo,
    loginBrowser,
    saveSession,
    validateSession,
    clearSession,
  } = useAccounts();

  const [account, setAccount] = useState<Account | null>(null);
  const [editing, setEditing] = useState(false);
  const [newAlias, setNewAlias] = useState('');
  const [cookieInput, setCookieInput] = useState('');
  const [showCookieInput, setShowCookieInput] = useState(false);
  const [sessionValid, setSessionValid] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const found = accounts.find((a) => a.id === id);
    if (found) {
      setAccount(found);
      setNewAlias(found.alias);
    }
  }, [accounts, id]);

  if (!account) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-surface-200/40">Account not found</p>
      </div>
    );
  }

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to remove this account? This cannot be undone.')) return;
    await removeAccount(account.id);
    navigate('/');
  };

  const handleRename = async () => {
    if (newAlias.trim() && newAlias !== account.alias) {
      await renameAccount(account.id, newAlias.trim());
    }
    setEditing(false);
  };

  const handleRefreshInfo = async () => {
    setLoading(true);
    await refreshAccountInfo(account.id);
    setLoading(false);
  };

  const handleSaveSession = async () => {
    if (!cookieInput.trim()) return;
    setLoading(true);
    const success = await saveSession(account.id, cookieInput.trim());
    if (success) {
      setCookieInput('');
      setShowCookieInput(false);
      await refreshAccountInfo(account.id);
    }
    setLoading(false);
  };

  const handleValidateSession = async () => {
    setLoading(true);
    const valid = await validateSession(account.id);
    setSessionValid(valid);
    setLoading(false);
  };

  const handleClearSession = async () => {
    if (!confirm('Clear the stored session for this account?')) return;
    await clearSession(account.id);
    setSessionValid(null);
  };

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/')} className="btn-ghost p-2">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1">
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newAlias}
                onChange={(e) => setNewAlias(e.target.value)}
                className="input-field text-lg font-bold py-1"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handleRename()}
              />
              <button onClick={handleRename} className="btn-ghost p-1.5 text-emerald-400">
                <Check size={18} />
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setNewAlias(account.alias);
                }}
                className="btn-ghost p-1.5 text-red-400"
              >
                <X size={18} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-white">{account.alias}</h1>
              <button onClick={() => setEditing(true)} className="btn-ghost p-1.5">
                <Edit2 size={14} className="text-surface-200/50" />
              </button>
              <SessionStatus hasSession={account.session_valid ?? false} size="md" />
            </div>
          )}
        </div>
        <button onClick={handleDelete} className="btn-danger flex items-center gap-2 text-sm">
          <Trash2 size={14} />
          Remove
        </button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Account Info */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-white flex items-center gap-2">
              <User size={16} />
              Account Info
            </h2>
            <button
              onClick={handleRefreshInfo}
              disabled={loading}
              className="btn-ghost p-1.5"
              title="Refresh account info from Roblox"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-surface-700 overflow-hidden flex-shrink-0">
              {account.avatar_url ? (
                <img src={account.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-surface-200/30">
                  {account.alias.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="space-y-1">
              {account.username && (
                <p className="text-sm text-white">
                  <span className="text-surface-200/50">Username:</span> @{account.username}
                </p>
              )}
              {account.display_name && (
                <p className="text-sm text-white">
                  <span className="text-surface-200/50">Display:</span> {account.display_name}
                </p>
              )}
              {account.roblox_user_id && (
                <p className="text-sm text-white">
                  <span className="text-surface-200/50">User ID:</span> {account.roblox_user_id}
                </p>
              )}
              {!account.username && (
                <p className="text-xs text-surface-200/40">
                  Set a session cookie and refresh to load account info
                </p>
              )}
            </div>
          </div>

          {account.last_login && (
            <div className="flex items-center gap-2 text-xs text-surface-200/40 pt-2 border-t border-surface-700">
              <Clock size={12} />
              Last login: {new Date(account.last_login).toLocaleString()}
            </div>
          )}
        </div>

        {/* Session Management */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Shield size={16} />
            Session Management
          </h2>

          <div className="space-y-3">
            {sessionValid !== null && (
              <div
                className={`text-sm px-3 py-2 rounded-lg ${
                  sessionValid
                    ? 'bg-emerald-600/15 text-emerald-400 border border-emerald-500/20'
                    : 'bg-red-600/15 text-red-400 border border-red-500/20'
                }`}
              >
                {sessionValid ? 'Session is valid' : 'Session is invalid or expired'}
              </div>
            )}

            {/* Primary: Login with browser */}
            <button
              onClick={async () => {
                setLoading(true);
                await loginBrowser(account.id);
                setLoading(false);
              }}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 disabled:opacity-40 text-white font-medium text-sm transition-colors"
            >
              <Globe size={14} />
              {loading ? 'Waiting for login...' : 'Login with Roblox'}
            </button>

            <div className="flex gap-2">
              <button
                onClick={() => setShowCookieInput(!showCookieInput)}
                className="btn-secondary flex items-center gap-2 text-sm flex-1"
              >
                <Key size={14} />
                Paste Cookie
              </button>
              <button
                onClick={handleValidateSession}
                disabled={loading || !account.session_valid}
                className="btn-secondary flex items-center gap-2 text-sm flex-1"
              >
                <Shield size={14} />
                Validate
              </button>
            </div>

            {account.session_valid && (
              <button
                onClick={handleClearSession}
                className="w-full text-xs text-red-400 hover:text-red-300 py-1"
              >
                Clear stored session
              </button>
            )}

            {showCookieInput && (
              <div className="space-y-2 pt-2 border-t border-surface-700">
                <p className="text-xs text-surface-200/50">
                  Paste your .ROBLOSECURITY cookie below. Log into Roblox in your browser,
                  then copy the cookie from your browser's developer tools.
                </p>
                <textarea
                  value={cookieInput}
                  onChange={(e) => setCookieInput(e.target.value)}
                  placeholder="Paste .ROBLOSECURITY cookie here..."
                  className="input-field w-full text-sm h-24 resize-none font-mono"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveSession}
                    disabled={!cookieInput.trim() || loading}
                    className="btn-primary text-sm flex-1"
                  >
                    {loading ? 'Saving...' : 'Save Session'}
                  </button>
                  <button
                    onClick={() => {
                      setShowCookieInput(false);
                      setCookieInput('');
                    }}
                    className="btn-secondary text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Launch Section */}
      <div className="card mt-6">
        <h2 className="font-semibold text-white mb-4">Launch Roblox</h2>
        <LaunchButton accountId={account.id} savedPlaceId={account.saved_place_id} disabled={!account.session_valid} />
        {!account.session_valid && (
          <p className="text-xs text-surface-200/40 mt-2">
            Set a session cookie above before launching
          </p>
        )}
      </div>
    </div>
  );
};

export default AccountDetails;
