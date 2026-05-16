import React, { useState, useEffect } from 'react';
import { Play, Loader2, Save } from 'lucide-react';
import { useRobloxLauncher } from '../hooks/useRobloxLauncher';
import { useAccounts } from '../hooks/useAccounts';

interface LaunchButtonProps {
  accountId: string;
  savedPlaceId?: string | null;
  disabled?: boolean;
}

const LaunchButton: React.FC<LaunchButtonProps> = ({ accountId, savedPlaceId, disabled }) => {
  const { launch, launching } = useRobloxLauncher();
  const { savePlaceId } = useAccounts();
  const [placeId, setPlaceId] = useState('');
  const [saved, setSaved] = useState(false);

  // Load saved place ID when component mounts or account changes
  useEffect(() => {
    if (savedPlaceId) {
      setPlaceId(savedPlaceId);
    }
  }, [savedPlaceId]);

  const handleLaunch = async () => {
    const pid = placeId.trim() ? parseInt(placeId.trim(), 10) : undefined;

    // Auto-save place ID when launching
    if (placeId.trim() && placeId.trim() !== (savedPlaceId || '')) {
      await savePlaceId(accountId, placeId.trim());
    }

    await launch(accountId, pid);
  };

  const handleSavePlaceId = async () => {
    const value = placeId.trim() || null;
    await savePlaceId(accountId, value);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-3">
      <div className="p-3 bg-surface-800 rounded-lg border border-surface-700 space-y-3">
        <div>
          <label className="block text-xs font-medium text-surface-200 mb-1">
            Place ID
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={placeId}
              onChange={(e) => setPlaceId(e.target.value)}
              placeholder="e.g., 606849621"
              className="input-field w-full text-sm"
            />
            <button
              onClick={handleSavePlaceId}
              className="btn-secondary text-xs px-2 shrink-0"
              title="Save Place ID"
            >
              {saved ? (
                <span className="text-emerald-400 text-xs">Saved!</span>
              ) : (
                <Save size={14} />
              )}
            </button>
          </div>
          {savedPlaceId && (
            <p className="mt-1 text-xs text-surface-200/30">
              Saved: {savedPlaceId}
            </p>
          )}
        </div>

        <button
          onClick={handleLaunch}
          disabled={disabled || launching}
          className="btn-primary flex items-center justify-center gap-2 w-full"
        >
          {launching ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Play size={18} />
          )}
          {launching
            ? 'Launching...'
            : placeId.trim()
              ? `Launch → Place ${placeId.trim()}`
              : 'Launch Roblox'}
        </button>
      </div>
    </div>
  );
};

export default LaunchButton;
