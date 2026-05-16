import React, { useState } from 'react';
import { X, Globe, Loader2 } from 'lucide-react';

interface AddAccountModalProps {
  onAddWithLogin: () => Promise<void>;
  onClose: () => void;
}

const AddAccountModal: React.FC<AddAccountModalProps> = ({ onAddWithLogin, onClose }) => {
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onAddWithLogin();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="card w-full max-w-sm mx-4 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Add Account</h2>
          <button onClick={onClose} className="btn-ghost p-1.5" disabled={loading}>
            <X size={18} />
          </button>
        </div>

        <p className="text-sm text-surface-200/60 mb-4">
          Login to your Roblox account. The username will be used as the account name automatically.
        </p>

        <button
          type="button"
          onClick={handleLogin}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
        >
          {loading ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Globe size={18} />
          )}
          {loading ? 'Waiting for login...' : 'Login with Roblox'}
        </button>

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
