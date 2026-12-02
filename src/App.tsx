import { useMemo, useState } from 'react';
import {
  CyclePreferences,
  FixedBill,
  PersonRole,
  ProfileSettings,
  SplitType,
  Transaction,
} from './types/finance';
import { createDemoState, createEmptyState } from './data/templates';
import { clearAllLocalData } from './services/storage';
import { calculateMonthSummary, formatBRL } from './utils/calculations';
import { useAppPreferences } from './hooks/useAppPreferences';
import { useCloudSync } from './hooks/useCloudSync';
import { StarterTemplate, useFinanceStore } from './hooks/useFinanceStore';
import { AppHeader } from './components/layout/AppHeader';
import { BottomNav, TabId } from './components/layout/BottomNav';
import { OverviewTab } from './components/OverviewTab';
import { CardsTab } from './components/CardsTab';
import { CoupleTab } from './components/CoupleTab';
import { PiggyBankTab } from './components/PiggyBankTab';
import { AnnualAndSettingsTab } from './components/AnnualAndSettingsTab';
import { AddPurchaseModal } from './components/AddPurchaseModal';
import { CycleOnboardingModal } from './components/CycleOnboardingModal';
import { EditFixedBillModal } from './components/EditFixedBillModal';
import { WelcomeTourModal } from './components/WelcomeTourModal';
import { ConfirmDialog } from './components/ui/ConfirmDialog';

interface AddModalDefaults {
  cardId?: string;
  split?: SplitType;
  paidBy?: PersonRole;
  monthKey?: string;
  includedInBase?: boolean;
  recurring?: boolean;
}

export function App() {
  const store = useFinanceStore();
  const { state } = store;

  const { theme, setTheme, cyclePrefs, cycle, updateCyclePrefs, resetCyclePrefs } =
    useAppPreferences();

  const { cloudReady, syncStatus } = useCloudSync(state, store.setState);

  const hasExistingData = state.fixedBills.length > 0 || state.transactions.length > 0;
  const isFirstVisit = !cyclePrefs.onboardingCompleted && !hasExistingData;

  const [monthKey, setMonthKey] = useState<string>(() => cycle.defaultMonth);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [isWelcomeTourOpen, setIsWelcomeTourOpen] = useState<boolean>(() => isFirstVisit);
  const [isCycleModalOpen, setIsCycleModalOpen] = useState<boolean>(
    () => !cyclePrefs.onboardingCompleted && !isFirstVisit
  );

  // Modals state
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<FixedBill | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [modalDefaults, setModalDefaults] = useState<AddModalDefaults>({});
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);

  const summary = useMemo(() => calculateMonthSummary(state, monthKey), [state, monthKey]);
  const paymentMonthSummary = useMemo(
    () => calculateMonthSummary(state, cycle.paymentMonth),
    [state, cycle.paymentMonth]
  );

  const handleSaveOnboarding = ({
    prefs,
    profile,
    defaultSalary,
    starterTemplate,
  }: {
    prefs: CyclePreferences;
    profile: ProfileSettings;
    defaultSalary: number;
    starterTemplate: StarterTemplate;
  }) => {
    const resolved = updateCyclePrefs(prefs);
    store.applyOnboardingState(profile, defaultSalary, starterTemplate);
    setMonthKey(resolved.defaultMonth);
    setIsCycleModalOpen(false);
  };

  const handleRestoreFromOnboarding = (restoredState: typeof state) => {
    store.replaceState(restoredState);
    const resolved = updateCyclePrefs({
      ...cyclePrefs,
      onboardingCompleted: true,
    });
    setMonthKey(resolved.defaultMonth);
    setIsCycleModalOpen(false);
    setIsWelcomeTourOpen(false);
  };

  const openAddModal = (
    opts: Omit<AddModalDefaults, 'monthKey'> & { forceCurrentMonth?: boolean } = {}
  ) => {
    const smartMonth = opts.forceCurrentMonth
      ? monthKey
      : monthKey === cycle.paymentMonth && cycle.openCardMonth !== cycle.paymentMonth
      ? cycle.openCardMonth
      : monthKey;
    setEditingTransaction(null);
    setModalDefaults({ ...opts, monthKey: smartMonth });
    setIsAddModalOpen(true);
  };

  const openEditTransactionModal = (tx: Transaction) => {
    setEditingTransaction(tx);
    setModalDefaults({});
    setIsAddModalOpen(true);
  };

  const openEditBillModal = (bill: FixedBill | null) => {
    setEditingBill(bill);
    setIsBillModalOpen(true);
  };

  // Confirmação unificada para toda ação de exclusão no app
  const requestDeleteTransaction = (txId: string) => {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    const title = tx.isRecurring
      ? 'Excluir assinatura?'
      : tx.installments > 1
      ? 'Excluir parcelamento?'
      : 'Excluir compra?';
    const message = tx.isRecurring
      ? `Tem certeza que deseja excluir a assinatura "${tx.description}" (${formatBRL(tx.totalAmount)}/mês)?`
      : tx.installments > 1
      ? `Tem certeza que deseja excluir "${tx.description}" (${tx.installments}x de ${formatBRL(
          tx.totalAmount / tx.installments
        )})? Todas as parcelas serão removidas.`
      : `Tem certeza que deseja excluir "${tx.description}" (${formatBRL(tx.totalAmount)})?`;

    setConfirmState({
      title,
      message,
      onConfirm: () => {
        store.deleteTransaction(txId);
        setConfirmState(null);
      },
    });
  };

  const requestDeleteCard = (cardId: string) => {
    const card = state.cards.find((c) => c.id === cardId);
    if (!card) return;
    setConfirmState({
      title: 'Excluir cartão?',
      message: `Tem certeza que deseja remover o cartão "${card.name}"?`,
      onConfirm: () => {
        if (selectedCardId === cardId) setSelectedCardId(null);
        store.deleteCard(cardId);
        setConfirmState(null);
      },
    });
  };

  const requestDeleteFixedBill = (billId: string) => {
    const bill = state.fixedBills.find((b) => b.id === billId);
    if (!bill) return;
    setConfirmState({
      title: bill.kind === 'reserve' ? 'Excluir reserva?' : 'Excluir conta fixa?',
      message: `Tem certeza que deseja remover "${bill.name}"?`,
      onConfirm: () => {
        store.deleteFixedBill(billId);
        setIsBillModalOpen(false);
        setEditingBill(null);
        setConfirmState(null);
      },
    });
  };

  const requestDeletePiggyBank = (goalId: string) => {
    const goal = (state.piggyBanks || []).find((g) => g.id === goalId);
    if (!goal) return;
    setConfirmState({
      title: 'Excluir caixinha?',
      message: `Tem certeza que deseja excluir "${goal.name}" e todo o histórico dela?`,
      onConfirm: () => {
        store.deletePiggyBank(goalId);
        setConfirmState(null);
      },
    });
  };

  const requestDeletePiggyBankEntry = (goalId: string, entryId: string) => {
    const goal = (state.piggyBanks || []).find((g) => g.id === goalId);
    const entry = goal?.entries.find((e) => e.id === entryId);
    setConfirmState({
      title: 'Excluir movimentação?',
      message: entry
        ? `Tem certeza que deseja remover ${
            entry.type === 'deposit' ? 'o depósito' : 'a retirada'
          } de ${formatBRL(entry.amount)} do histórico?`
        : 'Tem certeza que deseja remover esta movimentação do histórico?',
      onConfirm: () => {
        store.deletePiggyBankEntry(goalId, entryId);
        setConfirmState(null);
      },
    });
  };

  const handleResetAsNewUser = () => {
    clearAllLocalData();
    const resolved = resetCyclePrefs();
    store.replaceState(createEmptyState());
    setMonthKey(resolved.defaultMonth);
    setActiveTab('overview');
    setIsCycleModalOpen(false);
    setIsWelcomeTourOpen(true);
  };

  const coupleTabLabel = state.profile.hasPartner ? 'Casa' : 'Divisão';

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col">
      <AppHeader
        ownerName={state.profile.ownerName}
        cloudReady={cloudReady}
        syncStatus={syncStatus}
        monthKey={monthKey}
        onChangeMonth={setMonthKey}
        cycle={cycle}
        cyclePrefs={cyclePrefs}
        paymentMonthSummary={paymentMonthSummary}
        theme={theme}
        onChangeTheme={setTheme}
        isSettingsActive={activeTab === 'annual'}
        onOpenSettings={() =>
          setActiveTab((cur) => (cur === 'annual' ? 'overview' : 'annual'))
        }
      />

      <main className="flex-1 w-full max-w-xl mx-auto px-4 pt-4 pb-24">
        {activeTab === 'overview' && (
          <OverviewTab
            summary={summary}
            profile={state.profile}
            cyclePrefs={cyclePrefs}
            openCardMonth={cycle.openCardMonth}
            cards={state.cards}
            allTransactions={state.transactions}
            isPaymentMonth={monthKey === cycle.paymentMonth}
            isOpenCardMonth={monthKey === cycle.openCardMonth}
            isCoupleSettled={Boolean(state.settledMonths[monthKey]?.settled)}
            onGoToCards={(cardId) => {
              setSelectedCardId(cardId ?? null);
              setActiveTab('cards');
            }}
            onGoToCouple={() => setActiveTab('couple')}
            onToggleBillPaid={(billId) => store.toggleBillPaid(billId, monthKey)}
            onToggleCardPaid={(cardId) => store.toggleCardPaid(cardId, monthKey)}
            onOpenNewFixedBill={() => openEditBillModal(null)}
            onOpenEditFixedBill={(bill) => openEditBillModal(bill)}
            onQuickSetBillCard={(billId, cardId, offset) =>
              store.quickSetBillCard(billId, cardId, monthKey, offset)
            }
            onEditTransaction={openEditTransactionModal}
            onDeleteTransaction={requestDeleteTransaction}
            onOpenAddSubscription={() => openAddModal({ recurring: true })}
          />
        )}

        {activeTab === 'cards' && (
          <CardsTab
            summary={summary}
            profile={state.profile}
            defaultCardId={state.defaultCardId}
            selectedCardId={selectedCardId}
            onSelectCard={setSelectedCardId}
            onSetDefaultCard={store.setDefaultCard}
            onReorderCards={store.reorderCards}
            onOpenAddPurchase={(cardId) =>
              openAddModal({ cardId, paidBy: 'owner', includedInBase: false })
            }
            onOpenAddBreakdown={(cardId) => {
              const cardBase =
                state.cards.find((c) => c.id === cardId)?.baseStatementByMonth[monthKey] ?? 0;
              openAddModal({
                cardId,
                paidBy: 'owner',
                split: 'personal',
                includedInBase: cardBase > 0,
                forceCurrentMonth: true,
              });
            }}
            onEditTransaction={openEditTransactionModal}
            onDeleteTransaction={requestDeleteTransaction}
            onEditFixedBill={(bill) => openEditBillModal(bill)}
            onUpdateCardBaseStatement={(cardId, amount) =>
              store.updateCardBaseStatement(cardId, amount, monthKey)
            }
            onToggleCardPaid={(cardId) => store.toggleCardPaid(cardId, monthKey)}
            onAddCard={store.addCard}
            onUpdateCard={store.updateCard}
            onDeleteCard={requestDeleteCard}
          />
        )}

        {activeTab === 'couple' && (
          <CoupleTab
            summary={summary}
            profile={state.profile}
            cards={state.cards}
            fixedBills={state.fixedBills}
            allTransactions={state.transactions}
            isSettled={Boolean(state.settledMonths[monthKey]?.settled)}
            onToggleSettled={() => store.toggleSettled(monthKey)}
            onAddCoupleExpense={(paidBy) => openAddModal({ split: 'shared', paidBy })}
            onEditTransaction={openEditTransactionModal}
            onDeleteTransaction={requestDeleteTransaction}
            onEditFixedBill={(bill) => openEditBillModal(bill)}
            onOpenProfileSettings={() => setIsCycleModalOpen(true)}
          />
        )}

        {activeTab === 'piggy' && (
          <PiggyBankTab
            goals={state.piggyBanks || []}
            onSaveGoal={store.savePiggyBank}
            onDeleteGoal={requestDeletePiggyBank}
            onAddEntry={store.addPiggyBankEntry}
            onDeleteEntry={requestDeletePiggyBankEntry}
          />
        )}

        {activeTab === 'annual' && (
          <AnnualAndSettingsTab
            state={state}
            currentMonthKey={monthKey}
            cyclePrefs={cyclePrefs}
            currentTheme={theme}
            onChangeTheme={setTheme}
            onOpenWelcomeTour={() => setIsWelcomeTourOpen(true)}
            onOpenCycleConfig={() => setIsCycleModalOpen(true)}
            onSelectMonth={(mk) => {
              setMonthKey(mk);
              setActiveTab('overview');
            }}
            onUpdateSalary={store.updateSalary}
            onUpdateWarningThreshold={store.updateWarningThreshold}
            onImportState={store.replaceState}
            onResetEmpty={handleResetAsNewUser}
            onLoadDemo={() =>
              store.replaceState(createDemoState(state.profile, state.defaultSalary || 5000))
            }
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        coupleTabLabel={coupleTabLabel}
        onSelectTab={setActiveTab}
        onOpenAddModal={() => openAddModal()}
      />

      {isAddModalOpen && (
        <AddPurchaseModal
          isOpen={isAddModalOpen}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingTransaction(null);
          }}
          cards={state.cards}
          defaultCardId={state.defaultCardId}
          profile={state.profile}
          defaultMonthKey={modalDefaults.monthKey || monthKey}
          initialCardId={modalDefaults.cardId}
          defaultSplit={modalDefaults.split}
          defaultPaidBy={modalDefaults.paidBy}
          defaultIncludedInBase={modalDefaults.includedInBase}
          defaultRecurring={modalDefaults.recurring}
          editingTransaction={editingTransaction}
          onSave={store.saveTransaction}
        />
      )}

      {isWelcomeTourOpen && (
        <WelcomeTourModal
          isOpen={isWelcomeTourOpen}
          isFirstSetup={isFirstVisit}
          onFinish={() => {
            setIsWelcomeTourOpen(false);
            if (!cyclePrefs.onboardingCompleted) {
              setIsCycleModalOpen(true);
            }
          }}
          onClose={() => setIsWelcomeTourOpen(false)}
        />
      )}

      {isCycleModalOpen && (
        <CycleOnboardingModal
          isOpen={isCycleModalOpen}
          initialPrefs={cyclePrefs}
          initialProfile={state.profile}
          initialSalary={state.defaultSalary}
          isFirstSetup={!cyclePrefs.onboardingCompleted && !hasExistingData}
          canClose={cyclePrefs.onboardingCompleted || hasExistingData}
          onClose={() => setIsCycleModalOpen(false)}
          onRestoreBackup={handleRestoreFromOnboarding}
          onSave={handleSaveOnboarding}
        />
      )}

      {isBillModalOpen && (
        <EditFixedBillModal
          isOpen={isBillModalOpen}
          onClose={() => {
            setIsBillModalOpen(false);
            setEditingBill(null);
          }}
          bill={editingBill}
          cards={state.cards}
          monthKey={monthKey}
          profile={state.profile}
          onSave={(payload) => store.saveFixedBill(payload, monthKey)}
          onDelete={requestDeleteFixedBill}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          isOpen={Boolean(confirmState)}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}

export default App;
