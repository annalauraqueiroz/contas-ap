import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppTheme, CloudConfig, CyclePreferences, FinanceState } from '../types/finance';
import { createEmptyState } from '../data/templates';

const STATE_KEY = 'nos_contas_state_v1';
const CLOUD_CONFIG_KEY = 'nos_contas_cloud_v1';
const CYCLE_PREFS_KEY = 'nos_contas_cycle_prefs_v1';
const THEME_KEY = 'nos_contas_theme_v1';

export const APP_THEMES: Array<{
  id: AppTheme;
  name: string;
  subtitle: string;
  metaColor: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'light',
    name: 'Claro',
    subtitle: 'Limpo & esmeralda',
    metaColor: '#0f172a',
    swatches: ['#f8fafc', '#0f172a', '#059669'],
  },
  {
    id: 'dark',
    name: 'Escuro',
    subtitle: 'Noturno elegante',
    metaColor: '#090d16',
    swatches: ['#090d16', '#1e293b', '#34d399'],
  },
  {
    id: 'pink',
    name: 'Girly Pink',
    subtitle: 'Rosa noturno',
    metaColor: '#120810',
    swatches: ['#120810', '#2a1525', '#f472b6'],
  },
  {
    id: 'pink-light',
    name: 'Rosa Pastel',
    subtitle: 'Girly suave & delicado',
    metaColor: '#f8dce9',
    swatches: ['#f8dce9', '#fff4f9', '#db2777'],
  },
  {
    id: 'lavender',
    name: 'Lavanda',
    subtitle: 'Lilás & violeta',
    metaColor: '#2e1065',
    swatches: ['#f8f6ff', '#2e1065', '#7c3aed'],
  },
];

export function loadTheme(): AppTheme {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (
      raw === 'light' ||
      raw === 'dark' ||
      raw === 'pink' ||
      raw === 'pink-light' ||
      raw === 'lavender'
    ) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function applyThemeToDocument(theme: AppTheme): void {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  const info = APP_THEMES.find((t) => t.id === theme) || APP_THEMES[0];
  if (meta) {
    meta.setAttribute('content', info.metaColor);
  }
}

// Chaves legadas do piloto inicial (para migração transparente sem perda de dados)
const LEGACY_STATE_KEY = 'contas_anna_state_v1';
const LEGACY_CLOUD_KEY = 'contas_anna_cloud_v1';
const LEGACY_CYCLE_KEY = 'contas_anna_cycle_prefs_v1';

export const DEFAULT_CYCLE_PREFS: CyclePreferences = {
  onboardingCompleted: false,
  payday: 5,
  billsDueNextMonth: false,
  cardClosingDay: 25,
  defaultLandingMode: 'spending',
};

/**
 * Converte automaticamente dados antigos (v1/v2 com papéis 'anna'/'pedro')
 * para o esquema genérico v3 ('owner'/'partner' + profile).
 */
export function normalizeFinanceState(raw: unknown): FinanceState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.cards) || !Array.isArray(obj.fixedBills)) return null;

  const mapRole = (val: unknown): 'owner' | 'partner' => {
    if (val === 'partner' || val === 'pedro') return 'partner';
    return 'owner';
  };

  const mapSplit = (val: unknown): 'personal' | 'shared' | 'partner_only' => {
    if (val === 'shared') return 'shared';
    if (val === 'partner_only' || val === 'pedro_only') return 'partner_only';
    return 'personal';
  };

  const existingProfile = obj.profile as Partial<FinanceState['profile']> | undefined;
  const isLegacySchema = typeof obj.version === 'number' && obj.version < 3;

  const profile: FinanceState['profile'] = existingProfile
    ? {
        ownerName: existingProfile.ownerName || 'Você',
        hasPartner:
          typeof existingProfile.hasPartner === 'boolean' ? existingProfile.hasPartner : true,
        partnerName: existingProfile.partnerName || 'Parceiro(a)',
        warningThreshold:
          typeof existingProfile.warningThreshold === 'number'
            ? existingProfile.warningThreshold
            : 500,
      }
    : isLegacySchema
    ? { ownerName: 'Anna', hasPartner: true, partnerName: 'Pedro', warningThreshold: 500 }
    : { ownerName: 'Você', hasPartner: true, partnerName: 'Parceiro(a)', warningThreshold: 500 };

  const fixedBills = (obj.fixedBills as Array<Record<string, unknown>>).map((b) => ({
    id: String(b.id),
    name: String(b.name),
    kind: (b.kind === 'reserve' || b.category === 'reserva' ? 'reserve' : 'bill') as
      | 'bill'
      | 'reserve',
    dueDay: typeof b.dueDay === 'number' ? b.dueDay : undefined,
    paidBy: mapRole(b.paidBy),
    paymentMethod: (b.paymentMethod === 'card' ? 'card' : 'cash') as 'cash' | 'card',
    cardId: typeof b.cardId === 'string' && b.cardId ? b.cardId : undefined,
    cardInvoiceOffset: (b.cardInvoiceOffset === 0 ? 0 : 1) as 0 | 1,
    splitType: (b.splitType === 'shared' ? 'shared' : 'personal') as 'personal' | 'shared',
    ownerSharePct:
      typeof b.ownerSharePct === 'number'
        ? b.ownerSharePct
        : typeof b.annaSharePct === 'number'
        ? b.annaSharePct
        : b.splitType === 'shared'
        ? 50
        : 100,
    defaultAmount: Number(b.defaultAmount) || 0,
    overridesByMonth: (b.overridesByMonth as Record<string, number>) || {},
    paidMonths: (b.paidMonths as Record<string, boolean>) || {},
  }));

  const transactions = (
    Array.isArray(obj.transactions) ? (obj.transactions as Array<Record<string, unknown>>) : []
  ).map((t) => ({
    id: String(t.id),
    description: String(t.description),
    paymentMethod: (t.paymentMethod === 'cash' ? 'cash' : 'card') as 'card' | 'cash',
    cardId: typeof t.cardId === 'string' ? t.cardId : undefined,
    externalCardName:
      typeof t.externalCardName === 'string' ? t.externalCardName : undefined,
    paidBy: mapRole(t.paidBy),
    splitType: mapSplit(t.splitType),
    partnerSharePct:
      typeof t.partnerSharePct === 'number'
        ? t.partnerSharePct
        : typeof t.pedroSharePct === 'number'
        ? t.pedroSharePct
        : 0,
    totalAmount: Number(t.totalAmount) || 0,
    installments: Math.max(1, Number(t.installments) || 1),
    startMonth: String(t.startMonth || '2026-01'),
    isRecurring: Boolean(t.isRecurring),
    endMonth: typeof t.endMonth === 'string' && t.endMonth ? t.endMonth : undefined,
    date: String(t.date || new Date().toISOString().slice(0, 10)),
    category:
      (t.category as FinanceState['transactions'][number]['category']) || 'Outros',
    includedInImportedStatement: Boolean(t.includedInImportedStatement),
  }));

  const rawPiggyBanks = Array.isArray(obj.piggyBanks) ? obj.piggyBanks : [];
  const piggyBanks: FinanceState['piggyBanks'] = rawPiggyBanks
    .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
    .map((g, idx) => {
      const rawEntries = Array.isArray(g.entries) ? g.entries : [];
      const entries = rawEntries
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e, eIdx) => ({
          id: typeof e.id === 'string' && e.id ? e.id : `pig-entry-${idx}-${eIdx}`,
          type: (e.type === 'withdraw' ? 'withdraw' : 'deposit') as 'deposit' | 'withdraw',
          amount: Math.max(0, Number(e.amount) || 0),
          date:
            typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
              ? e.date
              : new Date().toISOString().slice(0, 10),
          note: typeof e.note === 'string' && e.note.trim() ? e.note.trim() : undefined,
          linkedKey:
            typeof e.linkedKey === 'string' && e.linkedKey.trim()
              ? e.linkedKey.trim()
              : undefined,
          linkedMonthKey:
            typeof e.linkedMonthKey === 'string' && /^\d{4}-\d{2}$/.test(e.linkedMonthKey)
              ? e.linkedMonthKey
              : undefined,
        }))
        .filter((e) => e.amount > 0);

      const mode = g.mode === 'target' ? 'target' : 'free';
      const targetNum = Number(g.targetAmount);
      const rawYield =
        g.yieldConfig && typeof g.yieldConfig === 'object'
          ? (g.yieldConfig as Record<string, unknown>)
          : null;
      const cdiPctNum = rawYield ? Number(rawYield.cdiPercent) : NaN;
      const yieldConfig =
        rawYield && typeof rawYield.enabled === 'boolean'
          ? {
              enabled: rawYield.enabled,
              cdiPercent:
                Number.isFinite(cdiPctNum) && cdiPctNum > 0
                  ? Number(cdiPctNum.toFixed(2))
                  : 100,
              taxMode: (rawYield.taxMode === 'gross' ? 'gross' : 'net') as 'net' | 'gross',
              startDate:
                typeof rawYield.startDate === 'string' &&
                /^\d{4}-\d{2}-\d{2}$/.test(rawYield.startDate)
                  ? rawYield.startDate
                  : undefined,
            }
          : undefined;

      return {
        id: typeof g.id === 'string' && g.id ? g.id : `pig-${idx}`,
        name: String(g.name || 'Caixinha'),
        emoji: typeof g.emoji === 'string' && g.emoji ? g.emoji : '🐷',
        gradient:
          typeof g.gradient === 'string' && g.gradient
            ? g.gradient
            : 'from-pink-500 via-rose-500 to-fuchsia-600',
        mode,
        targetAmount:
          mode === 'target' && Number.isFinite(targetNum) && targetNum > 0
            ? Number(targetNum.toFixed(2))
            : undefined,
        yieldConfig,
        createdAt:
          typeof g.createdAt === 'string' ? g.createdAt : new Date().toISOString(),
        entries,
      };
    });

  const rawIncomes = Array.isArray(obj.incomes) ? obj.incomes : [];
  const incomes: FinanceState['incomes'] = rawIncomes
    .filter((inc): inc is Record<string, unknown> => Boolean(inc && typeof inc === 'object'))
    .map((inc, idx) => {
      const receiveDayNum = Number(inc.receiveDay);
      return {
        id: typeof inc.id === 'string' && inc.id ? inc.id : `inc-${idx}`,
        description: String(inc.description || 'Receita'),
        totalAmount: Math.max(0, Number(inc.totalAmount) || 0),
        installments: Math.max(1, Number(inc.installments) || 1),
        startMonth: String(inc.startMonth || '2026-01'),
        isRecurring: Boolean(inc.isRecurring),
        endMonth: typeof inc.endMonth === 'string' && inc.endMonth ? inc.endMonth : undefined,
        receiveDay:
          Number.isFinite(receiveDayNum) && receiveDayNum >= 1 && receiveDayNum <= 31
            ? Math.floor(receiveDayNum)
            : undefined,
        receivedMonths: (inc.receivedMonths as Record<string, boolean>) || {},
      };
    })
    .filter((inc) => inc.totalAmount > 0);

  const rawIncomePiggyId =
    typeof obj.incomePiggyBankId === 'string' && obj.incomePiggyBankId
      ? obj.incomePiggyBankId
      : undefined;
  const hasValidLinkedPiggy = Boolean(
    rawIncomePiggyId && piggyBanks.some((g) => g.id === rawIncomePiggyId)
  );
  const incomeSource: FinanceState['incomeSource'] =
    obj.incomeSource === 'piggy_bank' && hasValidLinkedPiggy ? 'piggy_bank' : 'salary';

  return {
    version: 5,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    profile,
    incomeSource,
    incomePiggyBankId: incomeSource === 'piggy_bank' ? rawIncomePiggyId : undefined,
    defaultSalary: Number(obj.defaultSalary) || 0,
    defaultCardId: typeof obj.defaultCardId === 'string' ? obj.defaultCardId : undefined,
    salaryByMonth: (obj.salaryByMonth as Record<string, number>) || {},
    extraIncomeByMonth: (obj.extraIncomeByMonth as Record<string, number>) || {},
    cards: (obj.cards as FinanceState['cards']).map((c) => ({
      ...c,
      baseStatementByMonth: c.baseStatementByMonth || {},
      paidMonths: c.paidMonths || {},
    })),
    fixedBills,
    transactions,
    settledMonths: (obj.settledMonths as FinanceState['settledMonths']) || {},
    piggyBanks,
    incomes,
  };
}

export function loadCyclePreferences(): CyclePreferences {
  try {
    const raw =
      localStorage.getItem(CYCLE_PREFS_KEY) || localStorage.getItem(LEGACY_CYCLE_KEY);
    if (!raw) return { ...DEFAULT_CYCLE_PREFS };
    const parsed = JSON.parse(raw) as Partial<CyclePreferences>;
    const normalized: CyclePreferences = {
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      payday: typeof parsed.payday === 'number' ? parsed.payday : DEFAULT_CYCLE_PREFS.payday,
      billsDueNextMonth:
        typeof parsed.billsDueNextMonth === 'boolean'
          ? parsed.billsDueNextMonth
          : DEFAULT_CYCLE_PREFS.billsDueNextMonth,
      cardClosingDay:
        typeof parsed.cardClosingDay === 'number'
          ? parsed.cardClosingDay
          : DEFAULT_CYCLE_PREFS.cardClosingDay,
      defaultLandingMode:
        parsed.defaultLandingMode === 'payment' ? 'payment' : 'spending',
    };
    saveCyclePreferences(normalized);
    return normalized;
  } catch {
    return { ...DEFAULT_CYCLE_PREFS };
  }
}

export function saveCyclePreferences(prefs: CyclePreferences): void {
  try {
    localStorage.setItem(CYCLE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalState(): FinanceState {
  try {
    const raw = localStorage.getItem(STATE_KEY) || localStorage.getItem(LEGACY_STATE_KEY);
    if (!raw) {
      const empty = createEmptyState();
      saveLocalState(empty);
      return empty;
    }
    const normalized = normalizeFinanceState(JSON.parse(raw));
    if (!normalized) {
      const empty = createEmptyState();
      saveLocalState(empty);
      return empty;
    }
    saveLocalState(normalized);
    return normalized;
  } catch {
    const empty = createEmptyState();
    saveLocalState(empty);
    return empty;
  }
}

export function saveLocalState(state: FinanceState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function clearAllLocalData(): void {
  try {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(CYCLE_PREFS_KEY);
    localStorage.removeItem(LEGACY_STATE_KEY);
    localStorage.removeItem(LEGACY_CYCLE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadCloudConfig(): CloudConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
  const envWorkspace = (import.meta.env.VITE_WORKSPACE_KEY as string | undefined) || '';

  try {
    const raw =
      localStorage.getItem(CLOUD_CONFIG_KEY) || localStorage.getItem(LEGACY_CLOUD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudConfig>;
      return {
        supabaseUrl: parsed.supabaseUrl ?? envUrl,
        supabaseAnonKey: parsed.supabaseAnonKey ?? envKey,
        workspaceKey: parsed.workspaceKey ?? envWorkspace,
        autoSync: parsed.autoSync ?? true,
      };
    }
  } catch {
    // fallback to env
  }

  return {
    supabaseUrl: envUrl,
    supabaseAnonKey: envKey,
    workspaceKey: envWorkspace,
    autoSync: true,
  };
}

export function saveCloudConfig(config: CloudConfig): void {
  localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(config));
}

export function isCloudConfigured(config: CloudConfig): boolean {
  return Boolean(
    config.supabaseUrl.trim().startsWith('https://') &&
      config.supabaseAnonKey.trim().length > 20 &&
      config.workspaceKey.trim().length > 0
  );
}

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(config: CloudConfig): SupabaseClient | null {
  if (!isCloudConfigured(config)) return null;
  const key = `${config.supabaseUrl.trim()}::${config.supabaseAnonKey.trim()}`;
  if (cachedClient && cachedClientKey === key) return cachedClient;
  cachedClient = createClient(config.supabaseUrl.trim(), config.supabaseAnonKey.trim());
  cachedClientKey = key;
  return cachedClient;
}

export async function pullFromCloud(
  config: CloudConfig
): Promise<{ state: FinanceState | null; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { state: null, error: 'Nuvem não configurada.' };

  const { data, error } = await client
    .from('finance_workspaces')
    .select('data, updated_at')
    .eq('workspace_key', config.workspaceKey.trim())
    .maybeSingle();

  if (error) {
    return { state: null, error: error.message };
  }
  if (!data || !data.data) {
    return { state: null };
  }
  const normalized = normalizeFinanceState(data.data);
  return { state: normalized };
}

export async function pushToCloud(
  config: CloudConfig,
  state: FinanceState
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, error: 'Nuvem não configurada.' };

  const payload = {
    workspace_key: config.workspaceKey.trim(),
    data: state,
    updated_at: state.updatedAt || new Date().toISOString(),
  };

  const { error } = await client
    .from('finance_workspaces')
    .upsert(payload, { onConflict: 'workspace_key' });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
