export function formatBRL(value: number): string {
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
  // Evita quebra de linha entre o sinal negativo "-" e "R$" em telas estreitas (iOS Safari)
  return formatted.replace(/-\s?/g, '-\u2060');
}

/** Formata centavos inteiros para máscara fixa de moeda BR (ex: 5580 -> "55,80", 125000 -> "1.250,00") */
export function formatCentsInput(cents: number): string {
  const safe = Math.max(0, Math.floor(cents));
  return (safe / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Extrai apenas os dígitos digitados e converte para centavos inteiros */
export function parseRawDigitsToCents(raw: string): number {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  return digits ? parseInt(digits, 10) : 0;
}

/** Converte centavos inteiros para número em reais arredondado em 2 casas decimais */
export function centsToAmount(cents: number): number {
  return Number((Math.max(0, cents) / 100).toFixed(2));
}

/** Converte valor numérico em reais para centavos inteiros */
export function amountToCents(amount: number): number {
  return Math.round(Math.max(0, amount) * 100);
}

/** Faz parse flexível de entrada decimal BR/US (ex: "1.250,50" ou "1250.50") */
export function parseDecimalInput(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;
  // Se houver vírgula, trata ponto como milhar e vírgula como decimal
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}
