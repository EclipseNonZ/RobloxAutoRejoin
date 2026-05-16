import React from 'react';
import { Minus, Square, X } from 'lucide-react';

const TitleBar: React.FC = () => {
  const handleMinimize = () => window.electronAPI?.window.minimize();
  const handleMaximize = () => window.electronAPI?.window.maximize();
  const handleClose = () => window.electronAPI?.window.close();

  return (
    <div className="titlebar-drag flex items-center justify-between h-9 bg-surface-950 border-b border-surface-700 px-3 select-none">
      <div className="flex items-center gap-2">
        <div className="w-4 h-4 rounded bg-brand-500 flex items-center justify-center">
          <span className="text-[8px] font-bold text-white">R</span>
        </div>
        <span className="text-xs font-medium text-surface-200">
          Roblox Account Manager
        </span>
      </div>

      <div className="titlebar-no-drag flex items-center">
        <button
          onClick={handleMinimize}
          className="p-1.5 hover:bg-surface-700 rounded transition-colors"
        >
          <Minus size={14} className="text-surface-200" />
        </button>
        <button
          onClick={handleMaximize}
          className="p-1.5 hover:bg-surface-700 rounded transition-colors"
        >
          <Square size={12} className="text-surface-200" />
        </button>
        <button
          onClick={handleClose}
          className="p-1.5 hover:bg-red-600 rounded transition-colors"
        >
          <X size={14} className="text-surface-200" />
        </button>
      </div>
    </div>
  );
};

export default TitleBar;
