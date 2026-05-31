import React, { useState } from 'react';
import { X, Globe, Loader2, FileUp, AlertCircle } from 'lucide-react';

interface AddAccountModalProps {
  onAddWithLogin: () => Promise<void>;
  onImportAccounts: (text: string) => Promise<{
    imported: Array<{ alias: string; accountId: string }>;
    failed: Array<{ line: string; reason: string }>;
  }>;
  onClose: () => void;
}

const AddAccountModal: React.FC<AddAccountModalProps> = ({ onAddWithLogin, onImportAccounts, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [importText, setImportText] = useState('');
  const [importSummary, setImportSummary] = useState<{ imported: number; failed: number } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onAddWithLogin();
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    const text = importText.trim();
    if (!text) {
      setImportError('Paste at least one account line first.');
      return;
    }

    setLoading(true);
    setImportError(null);
    try {
      const result = await onImportAccounts(text);
      setImportSummary({ imported: result.imported.length, failed: result.failed.length });
      if (result.imported.length > 0) {
        setImportText('');
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import accounts');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="card w-full max-w-2xl mx-4 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Add Account</h2>
          <button onClick={onClose} className="btn-ghost p-1.5" disabled={loading}>
            <X size={18} />
          </button>
        </div>

        <p className="text-sm text-surface-200/60 mb-4">
          Login to your Roblox account, or paste bulk lines in the format username:password:cookie.
        </p>

        <div className="space-y-4">
          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Globe size={18} />}
            {loading ? 'Waiting for login...' : 'Login with Roblox'}
          </button>

          <div className="rounded-xl border border-surface-700 bg-surface-900/50 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileUp size={16} />
                Bulk Import
              </h3>
              <p className="mt-1 text-xs text-surface-200/50">
                One account per line. Use username:password:cookie, for example:
                {' '}
                test:pass:cookie
                {' '}
                test2:pass2:cookie2
              </p>
            </div>

            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="test:pass:cookie\ntest2:pass2:cookie2"
              className="w-full min-h-40 rounded-lg bg-surface-950 border border-surface-700 px-3 py-2 text-sm text-white placeholder:text-surface-200/30 outline-none focus:border-brand-500 resize-y"
              spellCheck={false}
            />

            {importError && (
              <div className="flex items-start gap-2 text-sm text-red-400 bg-red-600/10 border border-red-500/20 rounded-lg px-3 py-2">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {importSummary && (
              <div className="text-sm text-surface-200/70 bg-surface-800/50 border border-surface-700 rounded-lg px-3 py-2">
                Imported {importSummary.imported} account{importSummary.imported === 1 ? '' : 's'}
                {importSummary.failed > 0 ? `, ${importSummary.failed} failed.` : '.'}
              </div>
            )}

            <button
              type="button"
              onClick={handleImport}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-surface-700 hover:bg-surface-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <FileUp size={18} />}
              {loading ? 'Importing...' : 'Import accounts'}
            </button>
          </div>
        </div>

        <div className="flex justify-end mt-4">
          <button type="button" onClick={onClose} className="btn-secondary" disabled={loading}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddAccountModal;
