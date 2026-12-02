import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CreditCard as CardIcon,
  Home,
  PiggyBank,
  ReceiptText,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  CreditCard,
  FixedBill,
  FixedBillKind,
  PersonRole,
  ProfileSettings,
} from '../types/finance';
import {
  addMonths,
  formatBRL,
  formatMonthLabel,
  formatMonthShort,
  getFixedBillFullAmount,
  parseDecimalInput,
} from '../utils/calculations';
import { ModalShell } from './ui/ModalShell';
import { NumberInput } from './ui/NumberInput';

interface EditFixedBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  bill: FixedBill | null; // null = criar nova conta fixa ou reserva
  cards: CreditCard[];
  monthKey: string;
  profile: ProfileSettings;
  onSave: (payload: {
    id?: string;
    name: string;
    kind: FixedBillKind;
    dueDay?: number;
    paidBy: PersonRole;
    paymentMethod: 'cash' | 'card';
    cardId?: string;
    cardInvoiceOffset: 0 | 1;
    splitType: 'personal' | 'shared';
    ownerSharePct: number;
    amount: number;
    applyScope: 'month_only' | 'all_months';
  }) => void;
  onDelete?: (billId: string) => void;
}

export const EditFixedBillModal: React.FC<EditFixedBillModalProps> = ({
  isOpen,
  onClose,
  bill,
  cards,
  monthKey,
  profile,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(bill);
  const ownerName = profile.ownerName || 'Você';
  const partnerName = profile.partnerName || 'Parceiro(a)';
  const hasPartner = profile.hasPartner;

  const initialFullAmount = bill ? getFixedBillFullAmount(bill, monthKey) : 0;

  const [name, setName] = useState(bill?.name ?? '');
  const [kind, setKind] = useState<FixedBillKind>(bill?.kind ?? 'bill');
  const [dueDayInput, setDueDayInput] = useState(bill?.dueDay ? String(bill.dueDay) : '');
  const [amountInput, setAmountInput] = useState(
    bill ? initialFullAmount.toFixed(2).replace('.', ',') : ''
  );
  const [applyScope, setApplyScope] = useState<'month_only' | 'all_months'>('all_months');
  const [paidBy, setPaidBy] = useState<PersonRole>(
    hasPartner ? bill?.paidBy ?? 'owner' : 'owner'
  );
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>(
    bill?.paymentMethod === 'card' ? 'card' : 'cash'
  );
  const [cardId, setCardId] = useState<string>(bill?.cardId || cards[0]?.id || '');
  const [cardInvoiceOffset, setCardInvoiceOffset] = useState<0 | 1>(
    bill?.cardInvoiceOffset === 0 ? 0 : 1
  );
  const [splitType, setSplitType] = useState<'personal' | 'shared'>(
    hasPartner ? bill?.splitType ?? 'personal' : 'personal'
  );
  const [ownerSharePct, setOwnerSharePct] = useState<number>(
    bill?.splitType === 'shared' ? bill.ownerSharePct : 50
  );

  const parsedAmount = useMemo(() => parseDecimalInput(amountInput), [amountInput]);

  if (!isOpen) return null;

  const effectiveSplit: 'personal' | 'shared' = hasPartner ? splitType : 'personal';
  const effectivePaidBy: PersonRole = hasPartner ? paidBy : 'owner';
  const effectiveOwnerPct = effectiveSplit === 'shared' ? ownerSharePct : 100;
  const partnerPct = 100 - effectiveOwnerPct;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const dueNum = parseInt(dueDayInput, 10);
    const usesCard = effectivePaidBy === 'owner' && paymentMethod === 'card' && Boolean(cardId);
    onSave({
      id: bill?.id,
      name: name.trim(),
      kind,
      dueDay: Number.isFinite(dueNum) && dueNum >= 1 && dueNum <= 31 ? dueNum : undefined,
      paidBy: effectivePaidBy,
      paymentMethod: usesCard ? 'card' : 'cash',
      cardId: usesCard ? cardId : undefined,
      cardInvoiceOffset,
      splitType: effectiveSplit,
      ownerSharePct: effectiveOwnerPct,
      amount: Number(parsedAmount.toFixed(2)),
      applyScope,
    });
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Editar: ${bill?.name}` : 'Nova Conta ou Reserva'}
      subtitle="Escolha se é Conta fixa ou Reserva, e se pertence a Pessoal ou Casa"
    >
      {/* Form Body */}
      <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* 1. Categoria: Conta fixa vs Reserva */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Categoria
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setKind('bill')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                  kind === 'bill'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <ReceiptText className="w-4 h-4" />
                Conta fixa
              </button>
              <button
                type="button"
                onClick={() => setKind('reserve')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                  kind === 'reserve'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <PiggyBank className="w-4 h-4" />
                Reserva
              </button>
            </div>
          </div>

          {/* Nome e Dia de vencimento */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-8">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {kind === 'reserve' ? 'Nome da reserva' : 'Nome da conta'}
              </label>
              <input
                type="text"
                required
                placeholder={
                  kind === 'reserve'
                    ? 'Ex: Reserva da Casa, Reserva Pessoal...'
                    : 'Ex: Aluguel, Luz, Internet, Estudos...'
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Dia
              </label>
              <input
                type="number"
                min={1}
                max={31}
                placeholder="Opcional"
                value={dueDayInput}
                onChange={(e) => setDueDayInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-center text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Valor cheio + Escopo (só este mês vs todos os meses) */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600">
              {kind === 'reserve' ? 'Valor total guardado no mês (R$)' : 'Valor CHEIO da conta (R$)'}
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              placeholder="0,00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-bold tabular-nums text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
            {isEditing && (
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setApplyScope('month_only')}
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition ${
                    applyScope === 'month_only'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  Só em {formatMonthLabel(monthKey)}
                </button>
                <button
                  type="button"
                  onClick={() => setApplyScope('all_months')}
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition ${
                    applyScope === 'all_months'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  Valor padrão (todos os meses)
                </button>
              </div>
            )}
          </div>

          {/* 2. Separação: Pessoal vs Casa */}
          {hasPartner && (
            <div className="space-y-3 rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Separação
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSplitType('personal')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                      splitType === 'personal'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    {kind === 'reserve' ? 'Reserva Pessoal' : 'Pessoal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitType('shared')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                      splitType === 'shared'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" />
                    {kind === 'reserve' ? 'Reserva Casa / Casal' : 'Casa'}
                  </button>
                </div>
              </div>

              {splitType === 'shared' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {kind === 'reserve'
                        ? 'Em qual conta a reserva do casal fica guardada?'
                        : 'Quem paga a conta cheia?'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaidBy('owner')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                          paidBy === 'owner'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {ownerName} (eu)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaidBy('partner')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                          paidBy === 'partner'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {partnerName}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="text-xs text-slate-600 space-y-0.5">
                      <div>
                        Sua parte (<strong>{effectiveOwnerPct}%</strong>):{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {formatBRL(parsedAmount * (effectiveOwnerPct / 100))}
                        </strong>
                      </div>
                      <div>
                        Parte de {partnerName} (<strong>{partnerPct}%</strong>):{' '}
                        <strong className="text-emerald-700 tabular-nums">
                          {formatBRL(parsedAmount * (partnerPct / 100))}
                        </strong>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Sua %
                      </label>
                      <NumberInput
                        min={1}
                        max={99}
                        fallback={50}
                        value={ownerSharePct}
                        onChange={setOwnerSharePct}
                        className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-center tabular-nums"
                        ariaLabel="Sua porcentagem na divisão"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Forma de pagamento da conta fixa (quando paga pelo titular) */}
          {effectivePaidBy === 'owner' && cards.length > 0 && (
            <div className="space-y-2.5 rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <label className="block text-xs font-bold text-slate-700">
                Como você paga esta conta?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                    paymentMethod === 'cash'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Pix / Boleto / Débito
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('card');
                    if (!cardId && cards[0]) setCardId(cards[0].id);
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                    paymentMethod === 'card'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <CardIcon className="w-3.5 h-3.5" />
                  Cartão de Crédito
                </button>
              </div>

              {paymentMethod === 'card' && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {cards.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCardId(c.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                          cardId === c.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-slate-600 mb-1">
                      Em qual fatura esse pagamento entra?
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCardInvoiceOffset(1)}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border text-left transition ${
                          cardInvoiceOffset === 1
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Fatura do mês seguinte
                        <span
                          className={`block text-[10px] font-normal mt-0.5 ${
                            cardInvoiceOffset === 1 ? 'text-emerald-100' : 'text-slate-400'
                          }`}
                        >
                          {formatMonthShort(monthKey)} → fat.{' '}
                          {formatMonthShort(addMonths(monthKey, 1))}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardInvoiceOffset(0)}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border text-left transition ${
                          cardInvoiceOffset === 0
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Fatura do mesmo mês
                        <span
                          className={`block text-[10px] font-normal mt-0.5 ${
                            cardInvoiceOffset === 0 ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          Entra em {formatMonthShort(monthKey)}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Ações */}
          <div className="flex items-center gap-2 pt-2 pb-safe">
            {isEditing && bill && onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Remover "${bill.name}"?`)) {
                    onDelete(bill.id);
                    onClose();
                  }
                }}
                className="p-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 transition"
                aria-label="Excluir"
                title="Excluir"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition"
            >
              {isEditing ? 'Salvar alterações' : kind === 'reserve' ? 'Adicionar reserva' : 'Adicionar conta'}
            </button>
          </div>
      </form>
    </ModalShell>
  );
};
