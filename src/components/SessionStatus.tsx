import React from 'react';

interface SessionStatusProps {
  hasSession: boolean;
  size?: 'sm' | 'md';
}

const SessionStatus: React.FC<SessionStatusProps> = ({ hasSession, size = 'sm' }) => {
  const dotSize = size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5';

  return (
    <div
      className={`${dotSize} rounded-full flex-shrink-0 ${
        hasSession ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]' : 'bg-surface-200/30'
      }`}
      title={hasSession ? 'Session active' : 'No session'}
    />
  );
};

export default SessionStatus;
