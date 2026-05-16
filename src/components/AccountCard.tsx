import React from 'react';
import type { Account } from '../types';
import SessionStatus from './SessionStatus';

interface AccountCardProps {
  account: Account;
  isActive: boolean;
  onClick: () => void;
}

const AccountCard: React.FC<AccountCardProps> = ({ account, isActive, onClick }) => {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-all duration-150 ${
        isActive
          ? 'bg-brand-600/15 border border-brand-500/30'
          : 'hover:bg-surface-700/40 border border-transparent'
      }`}
    >
      {/* Avatar */}
      <div className="w-9 h-9 rounded-full bg-surface-700 flex-shrink-0 overflow-hidden">
        {account.avatar_url ? (
          <img
            src={account.avatar_url}
            alt={account.alias}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm font-bold text-surface-200/50">
            {account.alias.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white truncate">
            {account.alias}
          </span>
          <SessionStatus hasSession={account.session_valid ?? false} />
        </div>
        {account.username && (
          <span className="text-xs text-surface-200/50 truncate block">
            @{account.username}
          </span>
        )}
      </div>
    </button>
  );
};

export default AccountCard;
