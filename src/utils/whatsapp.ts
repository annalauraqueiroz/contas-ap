import { ProfileSettings } from '../types/finance';
import { formatBRL } from './currency';
import { formatMonthLabel, formatMonthShort } from './date';
import { MonthSummary, SplitLineItem } from './summary';

function formatWhatsAppLineItem(
  item: SplitLineItem,
  shareLabel: string,
  fullShareTag: string
): string {
  const metaParts: string[] = [];
  if (item.cardLabel) metaParts.push(item.cardLabel);
  if (item.isReserve) metaParts.push('Reserva');
  if (item.isRecurring) {
    metaParts.push('Assinatura');
  } else if (item.installmentLabel) {
    metaParts.push(
      item.remainingInstallments === 0
        ? `${item.installmentLabel} · última parcela`
        : item.endMonth
        ? `${item.installmentLabel} · até ${formatMonthShort(item.endMonth)}`
        : item.installmentLabel
    );
  }

  const meta = metaParts.length > 0 ? ` (${metaParts.join(' · ')})` : '';
  const isFullShare = Math.abs(item.fullAmount - item.shareAmount) < 0.01;

  if (isFullShare) {
    return `• ${item.label}${meta}: *${formatBRL(item.shareAmount)}* (${fullShareTag})`;
  }

  return `• ${item.label}${meta}: ${formatBRL(item.fullAmount)} → *${shareLabel}: ${formatBRL(
    item.shareAmount
  )}*`;
}

export function buildWhatsAppSettlementMessage(
  summary: MonthSummary,
  profile: ProfileSettings
): string {
  const partnerName = profile.partnerName || 'Parceiro(a)';
  const header = `🏠 *Acerto das Contas — ${formatMonthLabel(summary.monthKey)}*\n`;

  const partnerPaysSection = [
    `\n📌 *Contas que ${partnerName} paga (minha parte):*`,
    ...summary.ownerOwesItems.map((i) =>
      formatWhatsAppLineItem(i, 'minha parte', '100% meu')
    ),
    `*Subtotal (minha parte):* ${formatBRL(summary.ownerOwesPartner)}`,
  ].join('\n');

  const ownerPaysSection = [
    `\n💳 *Contas/compras que eu pago (parte de ${partnerName}):*`,
    ...summary.partnerOwesItems.map((i) =>
      formatWhatsAppLineItem(i, `parte ${partnerName}`, `100% ${partnerName}`)
    ),
    `*Subtotal (parte ${partnerName}):* ${formatBRL(summary.partnerOwesOwner)}`,
  ].join('\n');

  let conclusion = '';
  if (Math.abs(summary.netOwnerToPartner) < 0.01) {
    conclusion = `\n✅ *Resultado:* Ficou tudo zerado neste mês!`;
  } else if (summary.netOwnerToPartner > 0) {
    conclusion = `\n💸 *Pix final:* Eu transfiro *${formatBRL(
      summary.netOwnerToPartner
    )}* para ${partnerName} (já abatendo a parte de ${partnerName} nas contas e cartões).`;
  } else {
    conclusion = `\n💸 *Pix final:* ${partnerName} transfere *${formatBRL(
      Math.abs(summary.netOwnerToPartner)
    )}*.`;
  }

  return `${header}${partnerPaysSection}\n${ownerPaysSection}\n${conclusion}`;
}
