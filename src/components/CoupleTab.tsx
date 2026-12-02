import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Copy,
  Home,
  Plus,
  Share2,
  Users,
} from 'lucide-react';
import { CreditCard, FixedBill, PersonRole, ProfileSettings, Transaction } from '../types/finance';
import {
  buildWhatsAppSettlementMessage,
  formatBRL,
  formatMonthLabel,
  formatMonthShort,
  MonthSummary,
  SplitLineItem,
} from '../utils/calculations';
import { InstallmentScheduleSection } from './InstallmentScheduleSection';
import { ActionIconButtons } from './ui/ActionIconButtons';

interface SplitItemsCardProps {
  title: string;
  icon: React.ReactNode;
  totalLabel: string;
  totalClassName: string;
  emptyText: string;
  items: SplitLineItem[];
  accent: 'indigo' | 'emerald';
  partnerName: string;
  txMap: Map<string, Transaction>;
  billMap: Map<string, FixedBill>;
  onEditFixedBill: (bill: FixedBill) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
}

const SplitItemsCard: React.FC<SplitItemsCardProps> = ({
  title,
  icon,
  totalLabel,
  totalClassName,
  emptyText,
  items,
  accent,
  partnerName,
  txMap,
  billMap,
  onEditFixedBill,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const isEmerald = accent === 'emerald';
  const cardBadgeClass = isEmerald
    ? 'bg-emerald-50 text-emerald-700'
    : 'bg-indigo-50 text-indigo-700';
  const amountClass = isEmerald ? 'text-emerald-700' : 'text-slate-900';
  const editHoverClass = isEmerald
    ? 'hover:text-emerald-700 hover:bg-emerald-50'
    : 'hover:text-indigo-600 hover:bg-indigo-50';

  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {icon}
          <h3 className="text-sm font-bold text-slate-900 truncate">{title}</h3>
        </div>
        <span
          className={`text-sm font-extrabold tabular-nums whitespace-nowrap shrink-0 ${totalClassName}`}
        >
          {totalLabel}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400 py-2">{emptyText}</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((item) => {
            const linkedTx = item.transactionId ? txMap.get(item.transactionId) : undefined;
            const linkedBill = billMap.get(item.id);
            return (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.label}</p>
                    {item.isReserve && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                        Reserva
                      </span>
                    )}
                    {item.isRecurring && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                        Assinatura
                      </span>
                    )}
                    {item.cardLabel && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${cardBadgeClass}`}>
                        {item.cardLabel}
                      </span>
                    )}
                    {item.installmentLabel && (() => {
                      const isLastInstallment = item.remainingInstallments === 0;
                      return (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                            isLastInstallment
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isLastInstallment
                            ? `🎉 ${item.installmentLabel} · Última parcela`
                            : `${item.installmentLabel}${
                                item.endMonth ? ` · até ${formatMonthShort(item.endMonth)}` : ''
                              }`}
                        </span>
                      );
                    })()}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {linkedTx
                      ? isEmerald
                        ? `Parcela cheia ${formatBRL(item.fullAmount)} · ${partnerName} ${linkedTx.partnerSharePct}%`
                        : `Parcela cheia ${formatBRL(item.fullAmount)} · sua parte (${100 - linkedTx.partnerSharePct}%)`
                      : item.subtitle}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <p className={`text-sm font-bold tabular-nums ${amountClass}`}>
                    {formatBRL(item.shareAmount)}
                  </p>
                  {linkedBill && (
                    <ActionIconButtons
                      muted
                      editHoverClassName={editHoverClass}
                      onEdit={() => onEditFixedBill(linkedBill)}
                      editLabel="Editar conta fixa"
                    />
                  )}
                  {linkedTx && (
                    <ActionIconButtons
                      muted
                      editHoverClassName={editHoverClass}
                      onEdit={() => onEditTransaction(linkedTx)}
                      onDelete={() => onDeleteTransaction(linkedTx.id)}
                      editLabel="Editar compra"
                      deleteLabel="Excluir compra"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

interface CoupleTabProps {
  summary: MonthSummary;
  profile: ProfileSettings;
  cards: CreditCard[];
  fixedBills: FixedBill[];
  allTransactions: Transaction[];
  isSettled: boolean;
  onToggleSettled: () => void;
  onAddCoupleExpense: (paidBy: PersonRole) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onEditFixedBill: (bill: FixedBill) => void;
  onOpenProfileSettings: () => void;
}

export const CoupleTab: React.FC<CoupleTabProps> = ({
  summary,
  profile,
  cards,
  fixedBills,
  allTransactions,
  isSettled,
  onToggleSettled,
  onAddCoupleExpense,
  onEditTransaction,
  onDeleteTransaction,
  onEditFixedBill,
  onOpenProfileSettings,
}) => {
  const [copied, setCopied] = useState(false);

  const ownerName = profile.ownerName || 'Você';
  const partnerName = profile.partnerName || 'Parceiro(a)';

  const txMap = useMemo(
    () => new Map(allTransactions.map((t) => [t.id, t])),
    [allTransactions]
  );

  const billMap = useMemo(
    () => new Map(fixedBills.map((b) => [`fixed-${b.id}`, b])),
    [fixedBills]
  );

  if (!profile.hasPartner) {
    return (
      <div className="rounded-3xl bg-white border border-slate-200 p-6 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
          <Users className="w-6 h-6" />
        </div>
        <h2 className="text-base font-extrabold text-slate-900">
          Divisão de Contas Desativada
        </h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Ative o modo compartilhado para dividir aluguel, contas de casa e compras parceladas no
          cartão com seu parceiro(a) ou colega de casa, com cálculo automático do Pix final.
        </p>
        <button
          type="button"
          onClick={onOpenProfileSettings}
          className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
        >
          Ativar divisão de casa
        </button>
      </div>
    );
  }

  const handleCopyWhatsApp = async () => {
    const text = buildWhatsAppSettlementMessage(summary, profile);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleShareNative = async () => {
    const text = buildWhatsAppSettlementMessage(summary, profile);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Acerto das Contas — ${formatMonthLabel(summary.monthKey)}`,
          text,
        });
        return;
      } catch {
        // user canceled
      }
    }
    handleCopyWhatsApp();
  };

  return (
    <div className="space-y-4">
      {/* Hero Card — Compensação / Encontro de Contas */}
      <section className="rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white p-5 shadow-xl shadow-emerald-950/20">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-emerald-200 uppercase tracking-wider flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Encontro de Contas · {formatMonthLabel(summary.monthKey)}
            </p>
            {Math.abs(summary.netOwnerToPartner) < 0.01 ? (
              <p className="mt-2 text-2xl font-extrabold">Tudo zerado!</p>
            ) : summary.netOwnerToPartner > 0 ? (
              <>
                <p className="mt-2 text-xs text-emerald-100">
                  Pix único (já abatendo contas e cartões):
                </p>
                <p className="text-3xl font-extrabold tabular-nums">
                  {formatBRL(summary.netOwnerToPartner)}
                </p>
                <p className="text-xs font-semibold text-emerald-200 mt-0.5">
                  {ownerName} envia para {partnerName}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-xs text-emerald-100">
                  Pix único a receber neste mês:
                </p>
                <p className="text-3xl font-extrabold tabular-nums">
                  {formatBRL(Math.abs(summary.netOwnerToPartner))}
                </p>
                <p className="text-xs font-semibold text-emerald-200 mt-0.5">
                  {partnerName} envia para {ownerName}
                </p>
              </>
            )}
          </div>

          {(Math.abs(summary.netOwnerToPartner) >= 0.01 || isSettled) && (
            <button
              type="button"
              onClick={onToggleSettled}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition ${
                isSettled
                  ? 'bg-emerald-400 text-emerald-950'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isSettled ? 'Acertado' : 'Marcar pago'}
            </button>
          )}
        </div>

        {/* Fórmula visual transparente */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 pt-3 border-t border-white/15">
          <div className="rounded-2xl bg-black/20 p-3">
            <p className="text-[11px] text-emerald-200">
              Sua parte nas contas de {partnerName}
            </p>
            <p className="text-base font-extrabold tabular-nums mt-0.5">
              {formatBRL(summary.ownerOwesPartner)}
            </p>
            <p className="text-[10px] text-emerald-200/80">Contas fixas + cartão dele(a)</p>
          </div>
          <div className="rounded-2xl bg-black/20 p-3">
            <p className="text-[11px] text-emerald-200">
              Parte de {partnerName} nas suas contas
            </p>
            <p className="text-base font-extrabold tabular-nums whitespace-nowrap mt-0.5">
              {formatBRL(summary.partnerOwesOwner)}
            </p>
            <p className="text-[10px] text-emerald-200/80">Contas fixas + seus cartões</p>
          </div>
        </div>

        {/* Botões de compartilhamento */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="py-2.5 px-3 rounded-xl bg-white text-emerald-950 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-50 transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Resumo copiado!' : 'Copiar resumo'}
          </button>
          <button
            type="button"
            onClick={handleShareNative}
            className="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Share2 className="w-4 h-4" />
            Compartilhar
          </button>
        </div>
      </section>

      {/* Atalhos rápidos */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onAddCoupleExpense('owner')}
          className="py-3 px-3 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5 shadow-xs transition"
        >
          <Plus className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="truncate">No meu cartão</span>
        </button>
        <button
          type="button"
          onClick={() => onAddCoupleExpense('partner')}
          className="py-3 px-3 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5 shadow-xs transition"
        >
          <Plus className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="truncate">No cartão de {partnerName}</span>
        </button>
      </div>

      {/* Bloco 1: Contas e cartões que o parceiro(a) paga */}
      <SplitItemsCard
        title={`${partnerName} paga`}
        icon={<Home className="w-4 h-4 text-indigo-600 shrink-0" />}
        totalLabel={formatBRL(summary.ownerOwesPartner)}
        totalClassName="text-indigo-700"
        emptyText="Nenhum item neste mês."
        items={summary.ownerOwesItems}
        accent="indigo"
        partnerName={partnerName}
        txMap={txMap}
        billMap={billMap}
        onEditFixedBill={onEditFixedBill}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={onDeleteTransaction}
      />

      {/* Bloco 2: Contas e cartões que você paga */}
      <SplitItemsCard
        title="Você paga"
        icon={<Users className="w-4 h-4 text-emerald-600 shrink-0" />}
        totalLabel={formatBRL(summary.partnerOwesOwner)}
        totalClassName="text-emerald-700"
        emptyText="Nenhuma conta ou compra dividida neste mês."
        items={summary.partnerOwesItems}
        accent="emerald"
        partnerName={partnerName}
        txMap={txMap}
        billMap={billMap}
        onEditFixedBill={onEditFixedBill}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={onDeleteTransaction}
      />

      {/* Bloco 3: Cronograma de Prestações Compartilhadas (componente reutilizável) */}
      <InstallmentScheduleSection
        mode="shared"
        monthKey={summary.monthKey}
        profile={profile}
        cards={cards}
        allTransactions={allTransactions}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={onDeleteTransaction}
      />
    </div>
  );
};
