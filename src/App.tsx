import { useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { AuthScreen } from './components/auth/AuthScreen';
import { AppShell } from './components/layout/AppShell';
import { TransactionModal } from './components/modals/TransactionModal';
import { AnalyticsView } from './components/views/AnalyticsView';
import { BudgetsView } from './components/views/BudgetsView';
import { DashboardView } from './components/views/DashboardView';
import { GoalsView } from './components/views/GoalsView';
import { PartnerView } from './components/views/PartnerView';
import { SettingsView } from './components/views/SettingsView';
import { TransactionsView } from './components/views/TransactionsView';
import { DuoTrackProvider, useDuoTrack } from './context/DuoTrackContext';
import type { Transaction } from './types/finance';

function MainApp() {
  const { session, authLoading, activeTab } = useDuoTrack();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#090d16] flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-indigo-600 text-white animate-pulse">
          <HeartHandshake className="h-6 w-6" />
        </div>
        <p className="text-xs font-semibold tracking-wide">Loading DuoTrack...</p>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const openAdd = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  return (
    <AppShell onAddTransaction={openAdd}>
      {activeTab === 'dashboard' && (
        <DashboardView onAddTransaction={openAdd} onEditTransaction={openEdit} />
      )}
      {activeTab === 'transactions' && (
        <TransactionsView onAddTransaction={openAdd} onEditTransaction={openEdit} />
      )}
      {activeTab === 'budgets' && <BudgetsView />}
      {activeTab === 'goals' && <GoalsView />}
      {activeTab === 'analytics' && <AnalyticsView />}
      {activeTab === 'partner' && <PartnerView />}
      {activeTab === 'settings' && <SettingsView />}

      <TransactionModal
        isOpen={txModalOpen}
        editingTx={editingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
      />
    </AppShell>
  );
}

export function App() {
  return (
    <DuoTrackProvider>
      <MainApp />
    </DuoTrackProvider>
  );
}

export default App;
