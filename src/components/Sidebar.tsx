import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Users, Settings, Plus, Home, Gamepad2 } from 'lucide-react';
import { useAccounts } from '../hooks/useAccounts';
import AccountCard from './AccountCard';
import AddAccountModal from './AddAccountModal';

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { accounts, addAccountWithLogin, importAccountsFromText, loading } = useAccounts();
  const [showAddModal, setShowAddModal] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const handleAddWithLogin = async () => {
    const account = await addAccountWithLogin();
    if (account) {
      setShowAddModal(false);
      navigate(`/account/${account.id}`);
    }
  };

  const handleImportAccounts = async (text: string) => {
    const result = await importAccountsFromText(text);
    if (result.imported.length > 0) {
      setShowAddModal(false);
      navigate(`/account/${result.imported[0].accountId}`);
    }
    return result;
  };

  return (
    <>
      <aside className="w-72 bg-surface-900 border-r border-surface-700 flex flex-col h-full">
        {/* Navigation */}
        <div className="p-3 space-y-1">
          <button
            onClick={() => navigate('/')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
              isActive('/')
                ? 'bg-brand-600/20 text-brand-400'
                : 'text-surface-200 hover:bg-surface-700/50'
            }`}
          >
            <Home size={18} />
            Dashboard
          </button>
          <button
            onClick={() => navigate('/settings')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
              isActive('/settings')
                ? 'bg-brand-600/20 text-brand-400'
                : 'text-surface-200 hover:bg-surface-700/50'
            }`}
          >
            <Settings size={18} />
            Settings
          </button>
        </div>

        {/* Accounts header */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-surface-700">
          <div className="flex items-center gap-2 text-xs font-semibold text-surface-200/60 uppercase tracking-wider">
            <Users size={14} />
            Accounts ({accounts.length})
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="p-1 hover:bg-surface-700 rounded transition-colors"
            title="Add Account"
          >
            <Plus size={16} className="text-surface-200" />
          </button>
        </div>

        {/* Account list */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="text-center py-8">
              <Gamepad2 size={32} className="mx-auto text-surface-200/30 mb-2" />
              <p className="text-xs text-surface-200/40">No accounts yet</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="mt-2 text-xs text-brand-400 hover:text-brand-300"
              >
                Add your first account
              </button>
            </div>
          ) : (
            accounts.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                isActive={location.pathname === `/account/${account.id}`}
                onClick={() => navigate(`/account/${account.id}`)}
              />
            ))
          )}
        </div>
      </aside>

      {showAddModal && (
        <AddAccountModal
          onAddWithLogin={handleAddWithLogin}
          onImportAccounts={handleImportAccounts}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </>
  );
};

export default Sidebar;
