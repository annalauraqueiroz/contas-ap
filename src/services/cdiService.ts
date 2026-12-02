/**
 * Serviço de consulta e cache local (localStorage) das taxas do CDI.
 *
 * Fontes públicas e gratuitas (sem chave de API, com CORS liberado):
 * 1. Banco Central do Brasil — SGS Série 12 (CDI diário em % apenas em dias úteis)
 * 2. BrasilAPI (/api/taxas/v1/CDI) — taxa anual vigente (usada como complemento/fallback)
 */

const CDI_CACHE_KEY = 'nos_contas_cdi_cache_v1';
const BCB_CDI_SERIES_URL = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados';
const BRASIL_API_CDI_URL = 'https://brasilapi.com.br/api/taxas/v1/CDI';
const FETCH_TIMEOUT_MS = 8000;
const BUSINESS_DAYS_PER_YEAR = 252;

export type CdiDataSource = 'bcb' | 'brasilapi' | 'fallback';

export interface CdiRatesCache {
  /** Data local YYYY-MM-DD da última atualização bem-sucedida */
  lastFetchedDate: string;
  /** Data mais antiga já consultada e coberta pelo cache (YYYY-MM-DD) */
  earliestDateCovered: string;
  /** Última data útil com taxa registrada em dailyRates (YYYY-MM-DD) */
  latestRateDate: string;
  /** Taxa anual vigente do CDI em % (ex: 13.65) */
  annualRate: number;
  /** Taxa diária mais recente do CDI em % (ex: 0.050788) */
  latestDailyRate: number;
  /** Mapa YYYY-MM-DD -> taxa diária percentual do CDI (ex: "2026-12-01": 0.050788) */
  dailyRates: Record<string, number>;
  /** Origem dos dados carregados */
  source: CdiDataSource;
}

export function getLocalTodayIso(reference: Date = new Date()): string {
  const y = reference.getFullYear();
  const m = String(reference.getMonth() + 1).padStart(2, '0');
  const d = String(reference.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDateDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d + deltaDays);
  return getLocalTodayIso(dt);
}

export function isoToBrDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function brDateToIso(brDate: string): string | null {
  const parts = brDate.trim().split('/');
  if (parts.length !== 3) return null;
  const [d, m, y] = parts;
  if (d.length !== 2 || m.length !== 2 || y.length !== 4) return null;
  return `${y}-${m}-${d}`;
}

export function annualToDailyRatePct(annualRatePct: number): number {
  if (!Number.isFinite(annualRatePct) || annualRatePct <= 0) return 0;
  return (Math.pow(1 + annualRatePct / 100, 1 / BUSINESS_DAYS_PER_YEAR) - 1) * 100;
}

export function dailyToAnnualRatePct(dailyRatePct: number): number {
  if (!Number.isFinite(dailyRatePct) || dailyRatePct <= 0) return 0;
  return (Math.pow(1 + dailyRatePct / 100, BUSINESS_DAYS_PER_YEAR) - 1) * 100;
}

export function loadCdiCache(): CdiRatesCache | null {
  try {
    const raw = localStorage.getItem(CDI_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CdiRatesCache>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.annualRate !== 'number' ||
      !Number.isFinite(parsed.annualRate) ||
      !parsed.dailyRates ||
      typeof parsed.dailyRates !== 'object'
    ) {
      return null;
    }

    const sanitizedDaily: Record<string, number> = {};
    for (const [dateKey, val] of Object.entries(parsed.dailyRates)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && typeof val === 'number' && Number.isFinite(val)) {
        sanitizedDaily[dateKey] = val;
      }
    }

    const dates = Object.keys(sanitizedDaily).sort();
    const latestRateDate =
      typeof parsed.latestRateDate === 'string' && parsed.latestRateDate
        ? parsed.latestRateDate
        : dates[dates.length - 1] || '';

    const latestDailyRate =
      typeof parsed.latestDailyRate === 'number' && parsed.latestDailyRate > 0
        ? parsed.latestDailyRate
        : latestRateDate && sanitizedDaily[latestRateDate]
        ? sanitizedDaily[latestRateDate]
        : annualToDailyRatePct(parsed.annualRate);

    return {
      lastFetchedDate:
        typeof parsed.lastFetchedDate === 'string' ? parsed.lastFetchedDate : '',
      earliestDateCovered:
        typeof parsed.earliestDateCovered === 'string'
          ? parsed.earliestDateCovered
          : dates[0] || '',
      latestRateDate,
      annualRate: Number(parsed.annualRate.toFixed(2)),
      latestDailyRate,
      dailyRates: sanitizedDaily,
      source:
        parsed.source === 'bcb' || parsed.source === 'brasilapi' ? parsed.source : 'fallback',
    };
  } catch {
    return null;
  }
}

export function saveCdiCache(cache: CdiRatesCache): void {
  try {
    localStorage.setItem(CDI_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

interface BcbSgsRow {
  data: string;
  valor: string;
}

interface BrasilApiTaxaRow {
  nome?: string;
  valor?: number;
}

/**
 * Consulta a Série 12 do BCB (CDI diário) entre startIso e endIso.
 * Divide em janelas de até 5 anos para respeitar o limite máximo de 10 anos da API do BCB.
 */
async function fetchBcbDailySeries(
  startIso: string,
  endIso: string
): Promise<Record<string, number>> {
  const merged: Record<string, number> = {};
  const startYear = Number(startIso.slice(0, 4));
  const endYear = Number(endIso.slice(0, 4));

  const windows: Array<{ from: string; to: string }> = [];
  if (!startYear || !endYear || endYear - startYear <= 5) {
    windows.push({ from: startIso, to: endIso });
  } else {
    let cursorYear = startYear;
    while (cursorYear <= endYear) {
      const windowEndYear = Math.min(cursorYear + 4, endYear);
      const from = cursorYear === startYear ? startIso : `${cursorYear}-01-01`;
      const to = windowEndYear === endYear ? endIso : `${windowEndYear}-12-31`;
      windows.push({ from, to });
      cursorYear = windowEndYear + 1;
    }
  }

  for (const w of windows) {
    const url = `${BCB_CDI_SERIES_URL}?formato=json&dataInicial=${isoToBrDate(
      w.from
    )}&dataFinal=${isoToBrDate(w.to)}`;
    const rows = await fetchJsonWithTimeout<BcbSgsRow[]>(url);
    if (!Array.isArray(rows)) continue;

    for (const row of rows) {
      const iso = brDateToIso(String(row.data || ''));
      const val = Number(String(row.valor || '').replace(',', '.'));
      if (iso && Number.isFinite(val) && val >= 0) {
        merged[iso] = val;
      }
    }
  }

  return merged;
}

async function fetchBrasilApiAnnualCdi(): Promise<number | null> {
  try {
    const data = await fetchJsonWithTimeout<BrasilApiTaxaRow | BrasilApiTaxaRow[]>(
      BRASIL_API_CDI_URL
    );
    if (Array.isArray(data)) {
      const cdi = data.find((item) => String(item.nome || '').toUpperCase() === 'CDI');
      if (cdi && typeof cdi.valor === 'number' && Number.isFinite(cdi.valor) && cdi.valor > 0) {
        return cdi.valor;
      }
      return null;
    }
    if (data && typeof data.valor === 'number' && Number.isFinite(data.valor) && data.valor > 0) {
      return data.valor;
    }
    return null;
  } catch {
    return null;
  }
}

export interface RefreshCdiOptions {
  /** Data mais antiga de depósito entre as caixinhas com rendimento (YYYY-MM-DD) */
  earliestNeededDate?: string;
  /** Ignora o cache do dia e força nova consulta */
  force?: boolean;
}

export interface RefreshCdiResult {
  cache: CdiRatesCache | null;
  fromCache: boolean;
  error?: string;
}

/**
 * Atualiza o cache local do CDI de forma incremental (busca apenas os dias que faltam).
 * Em caso de falha/offline, preserva silenciosamente o cache já salvo no localStorage.
 */
export async function refreshCdiCache(
  options: RefreshCdiOptions = {}
): Promise<RefreshCdiResult> {
  const today = getLocalTodayIso();
  const existing = loadCdiCache();

  // Garante pelo menos os últimos 30 dias úteis caso não haja depósito antigo ainda
  const defaultStart = shiftIsoDateDays(today, -45);
  const requestedStart =
    options.earliestNeededDate && /^\d{4}-\d{2}-\d{2}$/.test(options.earliestNeededDate)
      ? options.earliestNeededDate < defaultStart
        ? options.earliestNeededDate
        : defaultStart
      : defaultStart;

  const coversStart =
    Boolean(existing?.earliestDateCovered) &&
    existing!.earliestDateCovered <= requestedStart;

  const alreadyFreshToday =
    Boolean(existing) &&
    existing!.lastFetchedDate === today &&
    existing!.source === 'bcb' &&
    coversStart;

  if (!options.force && alreadyFreshToday && existing) {
    return { cache: existing, fromCache: true };
  }

  // Decide o intervalo mínimo a buscar no BCB (incremental quando possível)
  let fetchFrom = requestedStart;
  if (
    !options.force &&
    existing &&
    existing.source === 'bcb' &&
    coversStart &&
    existing.latestRateDate
  ) {
    // Rebusca a partir de 5 dias antes da última taxa para pegar eventual ajuste/publicação tardia
    const incrementalStart = shiftIsoDateDays(existing.latestRateDate, -5);
    fetchFrom = incrementalStart > requestedStart ? incrementalStart : requestedStart;
  }

  try {
    const [bcbRates, brasilApiAnnual] = await Promise.all([
      fetchBcbDailySeries(fetchFrom, today),
      fetchBrasilApiAnnualCdi(),
    ]);

    const mergedDaily: Record<string, number> = {
      ...(existing?.dailyRates || {}),
      ...bcbRates,
    };

    const sortedDates = Object.keys(mergedDaily).sort();
    if (sortedDates.length === 0) {
      throw new Error('Banco Central não retornou dados para o período.');
    }

    const latestRateDate = sortedDates[sortedDates.length - 1];
    const latestDailyRate = mergedDaily[latestRateDate];
    const derivedAnnual = Number(dailyToAnnualRatePct(latestDailyRate).toFixed(2));
    const annualRate = brasilApiAnnual ?? derivedAnnual;

    const earliestDateCovered =
      existing?.earliestDateCovered && existing.earliestDateCovered < requestedStart
        ? existing.earliestDateCovered
        : requestedStart;

    const nextCache: CdiRatesCache = {
      lastFetchedDate: today,
      earliestDateCovered,
      latestRateDate,
      annualRate: Number(annualRate.toFixed(2)),
      latestDailyRate,
      dailyRates: mergedDaily,
      source: 'bcb',
    };

    saveCdiCache(nextCache);
    return { cache: nextCache, fromCache: false };
  } catch (err) {
    // Fallback para BrasilAPI quando o BCB estiver fora do ar
    const brasilApiAnnual = await fetchBrasilApiAnnualCdi();
    if (brasilApiAnnual && brasilApiAnnual > 0) {
      const nextCache: CdiRatesCache = {
        lastFetchedDate: today,
        earliestDateCovered: existing?.earliestDateCovered || requestedStart,
        latestRateDate: existing?.latestRateDate || today,
        annualRate: Number(brasilApiAnnual.toFixed(2)),
        latestDailyRate: annualToDailyRatePct(brasilApiAnnual),
        dailyRates: existing?.dailyRates || {},
        source: existing && Object.keys(existing.dailyRates).length > 0 ? existing.source : 'brasilapi',
      };
      saveCdiCache(nextCache);
      return { cache: nextCache, fromCache: false };
    }

    const message = err instanceof Error ? err.message : 'Falha ao consultar CDI';
    return {
      cache: existing,
      fromCache: Boolean(existing),
      error: message,
    };
  }
}
