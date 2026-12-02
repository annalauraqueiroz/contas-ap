export type MonthKey = `${number}-${string}`; // e.g. "2026-11"

export type PersonRole = 'owner' | 'partner';

export type FixedBillKind = 'bill' | 'reserve';

export type SplitType = 'personal' | 'shared' | 'partner_only';

export type ExpenseCategory =
  | 'Mercado'
  | 'Casa'
  | 'Restaurante'
  | 'Transporte'
  | 'Viagens'
  | 'Lazer'
  | 'Saúde'
  | 'Compras'
  | 'Outros';

export interface ProfileSettings {
  ownerName: string;
  hasPartner: boolean;
  partnerName: string;
  /** Limite de sobra no mês para disparar o aviso de "dar uma segurada" (0 ou undefined = desativado) */
  warningThreshold?: number;
}

export interface CreditCard {
  id: string;
  name: string;
  dueDay?: number;
  gradient: string;
  badgeColor: string;
  /** Saldo base / fatura anterior importada por mês */
  baseStatementByMonth: Record<string, number>;
  /** Controle se a fatura de cada mês já foi paga */
  paidMonths?: Record<string, boolean>;
}

export interface FixedBill {
  id: string;
  name: string;
  /** Natureza do lançamento: 'bill' (Conta fixa) ou 'reserve' (Reserva) */
  kind: FixedBillKind;
  dueDay?: number;
  paidBy: PersonRole;
  /** Forma de pagamento da conta fixa: 'cash' (Pix/Boleto/Débito) ou 'card' (Cartão de Crédito) */
  paymentMethod?: 'cash' | 'card';
  /** ID do cartão de crédito quando paymentMethod === 'card' */
  cardId?: string;
  /** Em qual fatura do cartão entra: 1 = mês seguinte (ex: paga em Dez -> fatura Jan), 0 = mesmo mês */
  cardInvoiceOffset?: 0 | 1;
  /** Escopo: 'personal' (Pessoal) ou 'shared' (Casa / Casal) */
  splitType: 'personal' | 'shared';
  /** Percentual do titular nesta conta (100 = só dele, 50 = dividido meio a meio) */
  ownerSharePct: number;
  /** Valor CHEIO da conta (ex: Aluguel R$ 2.700, Luz R$ 190) */
  defaultAmount: number;
  /** Sobrescritas de valor CHEIO em meses específicos */
  overridesByMonth: Record<string, number>;
  /** Controle de pagamento por mês */
  paidMonths: Record<string, boolean>;
}

export interface Transaction {
  id: string;
  description: string;
  paymentMethod: 'card' | 'cash';
  cardId?: string;
  /** Nome do cartão quando a compra foi feita no cartão do parceiro(a) */
  externalCardName?: string;
  paidBy: PersonRole;
  splitType: SplitType;
  /** Percentual que cabe ao parceiro(a) (0 = só titular, 50 = 50/50, 100 = 100% parceiro) */
  partnerSharePct: number;
  /** Valor TOTAL da compra (se parcelada, é dividido igualmente pelas parcelas) */
  totalAmount: number;
  /** Quantidade de parcelas (1 = à vista) */
  installments: number;
  /** Mês da 1ª parcela ou início da assinatura (YYYY-MM) */
  startMonth: string;
  /** True quando é uma assinatura recorrente debitada todo mês (ex: Apple, Netflix, Spotify) */
  isRecurring?: boolean;
  /** Mês final opcional caso a assinatura tenha sido cancelada (YYYY-MM) */
  endMonth?: string;
  date: string;
  category: ExpenseCategory;
  /**
   * True apenas para parcelas legadas importadas cuja soma já consta no saldo base do cartão.
   * Para toda nova compra lançada no app, sempre false.
   */
  includedInImportedStatement?: boolean;
}

export interface SettlementRecord {
  settled: boolean;
  settledAt?: string;
}

export type PiggyBankMode = 'target' | 'free';

export interface PiggyBankEntry {
  id: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  /** Data da movimentação (YYYY-MM-DD) */
  date: string;
  note?: string;
}

export interface PiggyBankGoal {
  id: string;
  name: string;
  emoji: string;
  gradient: string;
  /** 'target' = sei quanto quero guardar | 'free' = só quero guardar (sem meta) */
  mode: PiggyBankMode;
  targetAmount?: number;
  createdAt: string;
  entries: PiggyBankEntry[];
}

export interface FinanceState {
  version: number;
  updatedAt: string;
  profile: ProfileSettings;
  defaultSalary: number;
  /** ID do cartão principal pré-selecionado ao cadastrar um novo gasto */
  defaultCardId?: string;
  salaryByMonth: Record<string, number>;
  extraIncomeByMonth: Record<string, number>;
  cards: CreditCard[];
  fixedBills: FixedBill[];
  transactions: Transaction[];
  settledMonths: Record<string, SettlementRecord>;
  piggyBanks: PiggyBankGoal[];
}

export interface CloudConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  workspaceKey: string;
  autoSync: boolean;
}

export type AppTheme = 'light' | 'dark' | 'pink' | 'lavender';

export interface CyclePreferences {
  /** Se o usuário já concluiu a configuração inicial */
  onboardingCompleted: boolean;
  /** Dia do mês em que o salário cai (ex: 28, 5) */
  payday: number;
  /** True quando o salário de um mês paga as contas com vencimento no início do mês seguinte */
  billsDueNextMonth: boolean;
  /** Dia aproximado em que os cartões fecham/viram a fatura */
  cardClosingDay: number;
  /** Qual mês abrir por padrão ao entrar no app */
  defaultLandingMode: 'spending' | 'payment';
}
