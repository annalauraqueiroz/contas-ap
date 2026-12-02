import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  CreditCard as CardIcon,
  Home,
  Repeat,
  SlidersHorizontal,
  Star,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CreditCard,
  ExpenseCategory,
  IncomeEntry,
  PersonRole,
  ProfileSettings,
  SplitType,
  Transaction,
} from '../types/finance';
import {
  addMonths,
  diffMonths,
  formatBRL,
  formatMonthShort,
} from '../utils/calculations';
import { CurrencyInput } from './ui/CurrencyInput';
import { ModalShell } from './ui/ModalShell';
import { NumberInput } from './ui/NumberInput';
import { SegmentedControl } from './ui/SegmentedControl';

interface AddPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  cards: CreditCard[];
  defaultCardId?: string;
  profile: ProfileSettings;
  defaultMonthKey: string;
  currentMonthKey?: string;
  initialCardId?: string;
  defaultSplit?: SplitType;
  defaultPaidBy?: PersonRole;
  defaultIncludedInBase?: boolean;
  defaultRecurring?: boolean;
  defaultEntryKind?: 'expense' | 'income';
  editingTransaction?: Transaction | null;
  editingIncome?: IncomeEntry | null;
  onSave: (tx: Omit<Transaction, 'id'>, editingId?: string) => void;
  onSaveIncome?: (
    income: Omit<IncomeEntry, 'id' | 'receivedMonths'>,
    editingId?: string
  ) => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'Compras',
  'Assinaturas',
  'Mercado',
  'Restaurante',
  'Casa',
  'Transporte',
  'Viagens',
  'Lazer',
  'Saúde',
  'Outros',
];

export const AddPurchaseModal: React.FC<AddPurchaseModalProps> = ({
  isOpen,
  onClose,
  cards,
  defaultCardId,
  profile,
  defaultMonthKey,
  currentMonthKey,
  initialCardId,
  defaultSplit = 'personal',
  defaultPaidBy = 'owner',
  defaultIncludedInBase = false,
  defaultRecurring = false,
  defaultEntryKind = 'expense',
  editingTransaction,
  editingIncome,
  onSave,
  onSaveIncome,
}) => {
  const isEditingExpense = Boolean(editingTransaction);
  const isEditingIncome = Boolean(editingIncome);
  const isEditing = isEditingExpense || isEditingIncome;
  const canSwitchKind = !isEditing && Boolean(onSaveIncome);

  const [entryKind, setEntryKind] = useState<'expense' | 'income'>(() =>
    editingIncome ? 'income' : editingTransaction ? 'expense' : defaultEntryKind
  );

  const ownerName = profile.ownerName || 'Você';
  const partnerName = profile.partnerName || 'Parceiro(a)';
  const hasPartner = profile.hasPartner;

  // --- Estado do formulário de Receita / Renda agendada ---
  const [incAmountCents, setIncAmountCents] = useState<number>(() => {
    if (!editingIncome) return 0;
    const initialVal =
      !editingIncome.isRecurring && editingIncome.installments > 1
        ? editingIncome.totalAmount / editingIncome.installments
        : editingIncome.totalAmount;
    return Math.round(initialVal * 100);
  });
  const [incDescription, setIncDescription] = useState(editingIncome?.description ?? '');
  const [incIsRecurring, setIncIsRecurring] = useState<boolean>(
    editingIncome?.isRecurring ?? false
  );
  const [incInstallments, setIncInstallments] = useState<number>(
    editingIncome?.installments ?? 1
  );
  const [incAmountMode, setIncAmountMode] = useState<'total' | 'installment'>(
    editingIncome && !editingIncome.isRecurring && editingIncome.installments > 1
      ? 'installment'
      : 'total'
  );
  const [incStartMonth, setIncStartMonth] = useState<string>(
    editingIncome?.startMonth ?? currentMonthKey ?? defaultMonthKey
  );
  const [incRecurringEndMonth, setIncRecurringEndMonth] = useState<string>(
    editingIncome?.endMonth ?? ''
  );
  const [incReceiveDayStr, setIncReceiveDayStr] = useState<string>(
    editingIncome?.receiveDay ? String(editingIncome.receiveDay) : ''
  );

  const resolvedInitialCardId =
    editingTransaction?.cardId ||
    initialCardId ||
    (defaultCardId && cards.some((c) => c.id === defaultCardId) ? defaultCardId : undefined) ||
    cards[0]?.id ||
    '';

  const initialIsHouse =
    hasPartner &&
    (editingTransaction
      ? editingTransaction.splitType !== 'personal' || editingTransaction.paidBy === 'partner'
      : defaultSplit !== 'personal' || defaultPaidBy === 'partner');

  const [amountCents, setAmountCents] = useState<number>(() => {
    if (!editingTransaction) return 0;
    const initialVal =
      editingTransaction.installments > 1
        ? editingTransaction.totalAmount / editingTransaction.installments
        : editingTransaction.totalAmount;
    return Math.round(initialVal * 100);
  });
  const [description, setDescription] = useState(editingTransaction?.description ?? '');

  // Progressive disclosure toggles (sempre fechados por padrão ao cadastrar novo gasto)
  const [isHouseExpense, setIsHouseExpense] = useState<boolean>(initialIsHouse);
  const [isRecurring, setIsRecurring] = useState<boolean>(
    editingTransaction?.isRecurring ?? defaultRecurring
  );
  const [recurringEndMonth, setRecurringEndMonth] = useState<string>(
    editingTransaction?.endMonth ?? ''
  );
  const [showAdvanced, setShowAdvanced] = useState<boolean>(
    Boolean(
      defaultRecurring ||
        (editingTransaction &&
          (editingTransaction.isRecurring ||
            editingTransaction.installments > 1 ||
            editingTransaction.includedInImportedStatement ||
            editingTransaction.category !== 'Compras'))
    )
  );

  // Payment details
  const [paidBy, setPaidBy] = useState<PersonRole>(
    initialIsHouse ? editingTransaction?.paidBy ?? defaultPaidBy : 'owner'
  );
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cash'>(
    editingTransaction?.paymentMethod ?? (cards.length > 0 ? 'card' : 'cash')
  );
  const [cardId, setCardId] = useState(resolvedInitialCardId);
  const [externalCardName, setExternalCardName] = useState(
    editingTransaction?.externalCardName || `Cartão de ${partnerName}`
  );

  // Split details (only active when isHouseExpense is true)
  const [splitType, setSplitType] = useState<SplitType>(
    initialIsHouse
      ? editingTransaction?.splitType ?? (defaultSplit === 'personal' ? 'shared' : defaultSplit)
      : 'personal'
  );
  const [customPartnerPct, setCustomPartnerPct] = useState(
    editingTransaction?.splitType === 'shared' ? editingTransaction.partnerSharePct : 50
  );

  // Advanced details (installments, month, base statement, category)
  const [installments, setInstallments] = useState(editingTransaction?.installments ?? 1);
  const [amountMode, setAmountMode] = useState<'total' | 'installment'>(
    editingTransaction && editingTransaction.installments > 1 ? 'installment' : 'total'
  );
  const [startMonth, setStartMonth] = useState(
    editingTransaction?.startMonth ?? defaultMonthKey
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    editingTransaction?.category ?? (defaultRecurring ? 'Assinaturas' : 'Compras')
  );
  const [includedInBase, setIncludedInBase] = useState<boolean>(
    editingTransaction?.includedInImportedStatement ?? defaultIncludedInBase
  );

  const partnerCardSuggestions = [
    `Cartão de ${partnerName}`,
    `Nubank ${partnerName}`,
    `Itaú ${partnerName}`,
  ];

  const parsedValue = amountCents / 100;

  const totalAmount = isRecurring
    ? parsedValue
    : amountMode === 'total'
    ? parsedValue
    : parsedValue * installments;
  const installmentAmount = isRecurring
    ? parsedValue
    : installments > 0
    ? totalAmount / installments
    : totalAmount;

  const effectiveSplit: SplitType =
    !hasPartner || !isHouseExpense
      ? 'personal'
      : splitType === 'personal'
      ? 'shared'
      : splitType;

  const effectivePaidBy: PersonRole = hasPartner && isHouseExpense ? paidBy : 'owner';

  const partnerSharePct =
    effectiveSplit === 'personal'
      ? 0
      : effectiveSplit === 'partner_only'
      ? 100
      : customPartnerPct;

  const endMonth = addMonths(startMonth, Math.max(0, installments - 1));

  if (!isOpen) return null;

  const handleToggleHouse = () => {
    const next = !isHouseExpense;
    setIsHouseExpense(next);
    if (next) {
      if (splitType === 'personal') {
        setSplitType('shared');
        setCustomPartnerPct(50);
      }
    } else {
      setPaidBy('owner');
      setSplitType('personal');
    }
  };

  const handleEndMonthChange = (nextEndMonth: string) => {
    if (!nextEndMonth) return;
    const delta = diffMonths(startMonth, nextEndMonth);
    if (delta >= 0) {
      setInstallments(Math.min(36, delta + 1));
    }
  };

  // --- Cálculos da Receita agendada ---
  const incParsedValue = incAmountCents / 100;
  const incTotalAmount = incIsRecurring
    ? incParsedValue
    : incAmountMode === 'total'
    ? incParsedValue
    : incParsedValue * incInstallments;
  const incInstallmentAmount = incIsRecurring
    ? incParsedValue
    : incInstallments > 0
    ? incTotalAmount / incInstallments
    : incTotalAmount;
  const incEndMonth = addMonths(incStartMonth, Math.max(0, incInstallments - 1));
  const parsedReceiveDay = (() => {
    const n = Number(incReceiveDayStr);
    if (!incReceiveDayStr.trim() || !Number.isFinite(n)) return undefined;
    return Math.min(31, Math.max(1, Math.round(n)));
  })();

  const handleIncEndMonthChange = (nextEndMonth: string) => {
    if (!nextEndMonth) return;
    const delta = diffMonths(incStartMonth, nextEndMonth);
    if (delta >= 0) {
      setIncInstallments(Math.min(36, delta + 1));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (entryKind === 'income') {
      if (!onSaveIncome || incTotalAmount <= 0) return;
      onSaveIncome(
        {
          description: incDescription.trim() || 'Receita',
          totalAmount: Number(incTotalAmount.toFixed(2)),
          installments: incIsRecurring ? 1 : incInstallments,
          startMonth: incStartMonth,
          isRecurring: incIsRecurring,
          endMonth: incIsRecurring && incRecurringEndMonth ? incRecurringEndMonth : undefined,
          receiveDay: parsedReceiveDay,
        },
        editingIncome?.id
      );
      onClose();
      return;
    }

    if (totalAmount <= 0) return;

    onSave(
      {
        description: description.trim() || (isRecurring ? 'Assinatura' : 'Compra'),
        paymentMethod,
        cardId:
          effectivePaidBy === 'owner' && paymentMethod === 'card'
            ? cardId || cards[0]?.id
            : undefined,
        externalCardName:
          effectivePaidBy === 'partner' && paymentMethod === 'card'
            ? externalCardName.trim() || `Cartão de ${partnerName}`
            : undefined,
        paidBy: effectivePaidBy,
        splitType: effectiveSplit,
        partnerSharePct,
        totalAmount: Number(totalAmount.toFixed(2)),
        installments: isRecurring ? 1 : installments,
        startMonth,
        isRecurring,
        endMonth: isRecurring && recurringEndMonth ? recurringEndMonth : undefined,
        date: editingTransaction?.date ?? new Date().toISOString().slice(0, 10),
        category,
        includedInImportedStatement:
          effectivePaidBy === 'owner' && paymentMethod === 'card' ? includedInBase : false,
      },
      editingTransaction?.id
    );

    onClose();
  };

  const modalTitle =
    entryKind === 'income'
      ? isEditingIncome
        ? 'Editar receita'
        : 'Nova receita'
      : isEditingExpense
      ? isRecurring
        ? 'Editar assinatura'
        : 'Editar gasto'
      : isRecurring
      ? 'Nova assinatura'
      : 'Novo gasto';

  const modalSubtitle =
    entryKind === 'income'
      ? `${
          incIsRecurring
            ? `Receita mensal · desde ${formatMonthShort(incStartMonth)}`
            : `${formatMonthShort(incStartMonth)}${
                incInstallments > 1 ? ` · ${incInstallments}x` : ' · Parcela única'
              }`
        }${parsedReceiveDay ? ` · Dia ${String(parsedReceiveDay).padStart(2, '0')}` : ''}`
      : `${
          isRecurring
            ? `Assinatura mensal · desde ${formatMonthShort(startMonth)}`
            : `${formatMonthShort(startMonth)}${
                installments > 1 ? ` · ${installments}x` : ' · À vista'
              }`
        }${includedInBase ? ' · Já na fatura base' : ''}`;

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title={modalTitle} subtitle={modalSubtitle}>
      {/* Form Body */}
      <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
        {canSwitchKind && (
          <SegmentedControl
            value={entryKind}
            onChange={setEntryKind}
            options={[
              {
                id: 'expense',
                label: 'Gasto',
                icon: <ArrowDownCircle className="w-3.5 h-3.5" />,
              },
              {
                id: 'income',
                label: 'Receita',
                icon: <ArrowUpCircle className="w-3.5 h-3.5" />,
              },
            ]}
          />
        )}

        {entryKind === 'income' ? (
          <>
            {/* 1. Valor da receita */}
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/90 px-4 py-3">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  {incIsRecurring
                    ? 'Valor mensal da receita'
                    : incInstallments > 1
                    ? incAmountMode === 'installment'
                      ? 'Valor de cada parcela'
                      : 'Valor total a receber'
                    : 'Quanto vai receber?'}
                </label>
                {!incIsRecurring && incInstallments > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setIncAmountMode(incAmountMode === 'total' ? 'installment' : 'total')
                    }
                    className="text-[11px] font-semibold text-emerald-700 underline"
                  >
                    {incAmountMode === 'total' ? 'Digitar parcela' : 'Digitar total'}
                  </button>
                )}
              </div>
              <CurrencyInput
                size="hero"
                cents={incAmountCents}
                onChangeCents={setIncAmountCents}
                autoFocus={!isEditing}
                ariaLabel="Valor da receita em reais"
                inputClassName={`text-3xl ${
                  incAmountCents > 0 ? 'text-emerald-950' : 'text-slate-400'
                }`}
              />
            </div>

            {/* 2. Descrição */}
            <div>
              <input
                type="text"
                placeholder="Ex: Empréstimo amigo, Reembolso, Freelance..."
                value={incDescription}
                onChange={(e) => setIncDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* 3. Toggle Receita Mensal Recorrente */}
            <button
              type="button"
              onClick={() => {
                const next = !incIsRecurring;
                setIncIsRecurring(next);
                if (next) {
                  setIncInstallments(1);
                  setIncAmountMode('total');
                }
              }}
              className={`w-full px-3.5 py-3 rounded-2xl border flex items-center justify-between gap-2 text-left transition ${
                incIsRecurring
                  ? 'bg-emerald-50 border-emerald-400'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition shrink-0 ${
                    incIsRecurring
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Repeat className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Receita mensal (recorrente)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Entra todo mês automaticamente (ex: aluguel, mesada, pensão)
                  </p>
                </div>
              </div>
              <span
                className={`w-10 h-6 rounded-full p-0.5 transition flex items-center shrink-0 ${
                  incIsRecurring ? 'bg-emerald-600 justify-end' : 'bg-slate-200 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
              </span>
            </button>

            {/* 4. Parcelas + Dia previsto */}
            <div className={`grid ${incIsRecurring ? 'grid-cols-1' : 'grid-cols-2'} gap-2.5`}>
              {!incIsRecurring && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Em quantas vezes?
                  </label>
                  <select
                    value={incInstallments}
                    onChange={(e) => setIncInstallments(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                  >
                    <option value={1}>Parcela única (1x)</option>
                    {Array.from({ length: 35 }, (_, idx) => idx + 2).map((n) => (
                      <option key={n} value={n}>
                        {n}x
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Dia previsto (opc.)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  placeholder="Ex: 10 (1 a 31)"
                  value={incReceiveDayStr}
                  onChange={(e) => setIncReceiveDayStr(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none tabular-nums"
                />
              </div>
            </div>

            {/* 5. Datas (Começa / 1ª parcela + Termina em) */}
            {incIsRecurring ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 shrink-0" />
                    Começa em
                  </label>
                  <input
                    type="month"
                    value={incStartMonth}
                    onChange={(e) => setIncStartMonth(e.target.value)}
                    className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                    Termina em (opc.)
                  </label>
                  <input
                    type="month"
                    min={incStartMonth}
                    value={incRecurringEndMonth}
                    onChange={(e) => setIncRecurringEndMonth(e.target.value)}
                    className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 shrink-0" />
                    {incInstallments > 1 ? '1ª parcela' : 'Mês do recebimento'}
                  </label>
                  <input
                    type="month"
                    value={incStartMonth}
                    onChange={(e) => setIncStartMonth(e.target.value)}
                    className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-emerald-600 shrink-0" />
                    Termina em
                  </label>
                  <input
                    type="month"
                    min={incStartMonth}
                    value={incEndMonth}
                    onChange={(e) => handleIncEndMonthChange(e.target.value)}
                    className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>
            )}

            {!incIsRecurring && incTotalAmount > 0 && incInstallments > 1 && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-2 text-[11px] text-emerald-900 flex items-center justify-between gap-2">
                <span>
                  <strong>{incInstallments}x</strong> de{' '}
                  <strong className="tabular-nums">+{formatBRL(incInstallmentAmount)}</strong>
                </span>
                <span className="font-semibold text-emerald-700">
                  {formatMonthShort(incStartMonth)} → {formatMonthShort(incEndMonth)}
                </span>
              </div>
            )}

            <div className="pt-1 pb-safe">
              <button
                type="submit"
                disabled={incTotalAmount <= 0}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:pointer-events-none active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition"
              >
                {isEditingIncome ? 'Salvar alterações' : 'Salvar receita'}
                {incTotalAmount > 0 ? ` · +${formatBRL(incTotalAmount)}` : ''}
              </button>
            </div>
          </>
        ) : (
          <>
          {/* 1. Valor em destaque (foco imediato!) */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/90 px-4 py-3">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isRecurring
                  ? 'Valor mensal da assinatura'
                  : installments > 1
                  ? amountMode === 'installment'
                    ? 'Valor da parcela'
                    : 'Valor total'
                  : 'Quanto gastou?'}
              </label>
              {!isRecurring && installments > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setAmountMode(amountMode === 'total' ? 'installment' : 'total')
                  }
                  className="text-[11px] font-semibold text-emerald-700 underline"
                >
                  {amountMode === 'total' ? 'Digitar parcela' : 'Digitar total'}
                </button>
              )}
            </div>
            <CurrencyInput
              size="hero"
              cents={amountCents}
              onChangeCents={setAmountCents}
              autoFocus={!isEditing}
              ariaLabel="Valor do gasto em reais"
              inputClassName={`text-3xl ${amountCents > 0 ? 'text-slate-900' : 'text-slate-400'}`}
            />
          </div>

          {/* 2. Descrição opcional */}
          <div>
            <input
              type="text"
              placeholder={
                isRecurring
                  ? 'Ex: Apple iCloud, Netflix, Spotify, Prime...'
                  : 'Descrição (opcional — ex: Sorvete, Mercado...)'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* 3. Onde pagou (Cartão principal já pré-selecionado!) */}
          {effectivePaidBy === 'owner' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Forma de pagamento</span>
                {defaultCardId &&
                  paymentMethod === 'card' &&
                  cardId === defaultCardId && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                      <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                      Cartão principal
                    </span>
                  )}
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {cards.map((c) => {
                  const selected = paymentMethod === 'card' && cardId === c.id;
                  const isDefault = c.id === defaultCardId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod('card');
                        setCardId(c.id);
                      }}
                      className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <CardIcon className="w-3.5 h-3.5 opacity-80" />
                      <span>{c.name}</span>
                      {isDefault && (
                        <Star
                          className={`w-3 h-3 ${
                            selected
                              ? 'fill-amber-400 text-amber-400'
                              : 'fill-amber-500 text-amber-500'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                    paymentMethod === 'cash'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Pix / Débito
                </button>
              </div>
            </div>
          )}

          {/* 4. Toggle "Compra da Casa / Dividir" (só expande se ativar!) */}
          {hasPartner && (
            <div className="rounded-2xl border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={handleToggleHouse}
                className={`w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left transition ${
                  isHouseExpense ? 'bg-emerald-50/90' : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                      isHouseExpense
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Home className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Compra da Casa / Dividir com {partnerName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {isHouseExpense
                        ? effectiveSplit === 'partner_only'
                          ? `100% ${partnerName}`
                          : `Dividida (${100 - partnerSharePct}% / ${partnerSharePct}%)`
                        : 'Desativado · gasto só seu'}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-10 h-6 rounded-full p-0.5 transition flex items-center ${
                    isHouseExpense ? 'bg-emerald-600 justify-end' : 'bg-slate-200 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                </span>
              </button>

              {isHouseExpense && (
                <div className="p-3.5 bg-slate-50/70 border-t border-slate-200 space-y-3">
                  {/* Quem pagou */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                      Quem pagou?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaidBy('owner')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                          paidBy === 'owner'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        <User className="w-3.5 h-3.5" />
                        {ownerName} (eu)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaidBy('partner')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                          paidBy === 'partner'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        {partnerName}
                      </button>
                    </div>
                  </div>

                  {/* Se parceiro pagou: cartão do parceiro ou Pix */}
                  {paidBy === 'partner' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('card')}
                          className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                            paymentMethod === 'card'
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          <CardIcon className="w-3.5 h-3.5" />
                          Cartão de {partnerName}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('cash')}
                          className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                            paymentMethod === 'cash'
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Pix / Débito
                        </button>
                      </div>

                      {paymentMethod === 'card' && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap gap-1.5">
                            {partnerCardSuggestions.map((name) => (
                              <button
                                key={name}
                                type="button"
                                onClick={() => setExternalCardName(name)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                  externalCardName === name
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white text-slate-700 border-slate-200'
                                }`}
                              >
                                {name}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            placeholder={`Nome do cartão de ${partnerName}`}
                            value={externalCardName}
                            onChange={(e) => setExternalCardName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Como dividir */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                      Divisão
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSplitType('shared');
                          setCustomPartnerPct(50);
                        }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition ${
                          effectiveSplit === 'shared'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        Dividir (50/50)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSplitType('partner_only');
                          setCustomPartnerPct(100);
                        }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition truncate ${
                          effectiveSplit === 'partner_only'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        100% {partnerName}
                      </button>
                    </div>

                    {effectiveSplit === 'shared' && (
                      <div className="mt-2 rounded-xl bg-white border border-slate-200 p-2.5 flex items-center justify-between gap-2">
                        <div className="text-[11px] text-slate-600 space-y-0.5">
                          <div>
                            {partnerName}: <strong>{customPartnerPct}%</strong>
                            {installmentAmount > 0 && (
                              <span className="ml-1 font-bold text-emerald-700 tabular-nums">
                                ({formatBRL(installmentAmount * (customPartnerPct / 100))}/mês)
                              </span>
                            )}
                          </div>
                          <div>
                            Você: <strong>{100 - customPartnerPct}%</strong>
                            {installmentAmount > 0 && (
                              <span className="ml-1 font-semibold text-slate-800 tabular-nums">
                                ({formatBRL(installmentAmount * ((100 - customPartnerPct) / 100))}
                                /mês)
                              </span>
                            )}
                          </div>
                        </div>
                        <NumberInput
                          min={1}
                          max={99}
                          fallback={50}
                          value={customPartnerPct}
                          onChange={setCustomPartnerPct}
                          className="w-14 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-bold text-center"
                          ariaLabel={`Percentual de ${partnerName}`}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. Acordeão "Assinatura, parcelas ou detalhes" (fechado por padrão para gasto simples!) */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full px-3.5 py-2.5 bg-white hover:bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-700 transition"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                Parcelas e detalhes
              </span>
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                {isRecurring ? 'Mensal' : installments > 1 ? `${installments}x` : '1x'} ·{' '}
                {formatMonthShort(startMonth)}
                {showAdvanced ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {showAdvanced && (
              <div className="p-3.5 bg-slate-50/70 border-t border-slate-200 space-y-3">
                {/* Toggle Assinatura Mensal */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !isRecurring;
                    setIsRecurring(next);
                    if (next) {
                      setInstallments(1);
                      setAmountMode('total');
                      if (category === 'Compras') setCategory('Assinaturas');
                    } else if (category === 'Assinaturas') {
                      setCategory('Compras');
                    }
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition ${
                    isRecurring
                      ? 'bg-indigo-50 border-indigo-400'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Repeat
                      className={`w-4 h-4 ${
                        isRecurring ? 'text-indigo-600' : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Assinatura mensal (recorrente)
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Cobra todo mês automaticamente neste cartão (ex: Apple, Spotify, Netflix)
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 transition flex items-center shrink-0 ${
                      isRecurring ? 'bg-indigo-600 justify-end' : 'bg-slate-200 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-xs block" />
                  </span>
                </button>

                {/* Parcelas (apenas se não for assinatura) e Categoria */}
                <div className={`grid ${isRecurring ? 'grid-cols-1' : 'grid-cols-2'} gap-2.5`}>
                  {!isRecurring && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Parcelas
                      </label>
                      <select
                        value={installments}
                        onChange={(e) => setInstallments(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                      >
                        <option value={1}>À vista (1x)</option>
                        {Array.from({ length: 35 }, (_, idx) => idx + 2).map((n) => (
                          <option key={n} value={n}>
                            {n}x
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Categoria
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Datas: para Assinatura (Início + Encerra opcional) ou Parcelas (1ª parcela + Termina em) */}
                {isRecurring ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 shrink-0" />
                        Começa em
                      </label>
                      <input
                        type="month"
                        value={startMonth}
                        onChange={(e) => setStartMonth(e.target.value)}
                        className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        Cancelar em (opc.)
                      </label>
                      <input
                        type="month"
                        min={startMonth}
                        value={recurringEndMonth}
                        onChange={(e) => setRecurringEndMonth(e.target.value)}
                        className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 shrink-0" />
                        {installments > 1 ? '1ª parcela' : 'Mês da fatura'}
                      </label>
                      <input
                        type="month"
                        value={startMonth}
                        onChange={(e) => setStartMonth(e.target.value)}
                        className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-emerald-600 shrink-0" />
                        Termina em
                      </label>
                      <input
                        type="month"
                        min={startMonth}
                        value={endMonth}
                        onChange={(e) => handleEndMonthChange(e.target.value)}
                        className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                      />
                    </div>
                  </div>
                )}

                {!isRecurring && totalAmount > 0 && installments > 1 && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2 text-[11px] text-emerald-900 flex items-center justify-between gap-2">
                    <span>
                      <strong>{installments}x</strong> de{' '}
                      <strong className="tabular-nums">{formatBRL(installmentAmount)}</strong>
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {formatMonthShort(startMonth)} → {formatMonthShort(endMonth)}
                    </span>
                  </div>
                )}

                {/* Como entra na fatura (somente se for no cartão do titular) */}
                {effectivePaidBy === 'owner' && paymentMethod === 'card' && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-600">
                      Como entra na fatura?
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIncludedInBase(false)}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border text-left transition ${
                          !includedInBase
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        + Somar na fatura
                      </button>
                      <button
                        type="button"
                        onClick={() => setIncludedInBase(true)}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border text-left transition ${
                          includedInBase
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Já na fatura base
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-1 pb-safe">
            <button
              type="submit"
              disabled={totalAmount <= 0}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:pointer-events-none active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition"
            >
              {isEditingExpense ? 'Salvar alterações' : 'Salvar gasto'}
              {totalAmount > 0 ? ` · ${formatBRL(totalAmount)}` : ''}
            </button>
          </div>
          </>
        )}
      </form>
    </ModalShell>
  );
};
