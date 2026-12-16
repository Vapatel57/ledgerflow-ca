import * as XLSX from 'xlsx';
import { parseAccountingValue } from './fileParsers';
import { TrialBalanceRow } from '../types/accounting';

export type FifoAgeingMode = 'receivables' | 'payables';

export interface VoucherColumnMapping {
  dateCol: string;
  partyCol: string;
  voucherTypeCol: string;
  debitCol: string;
  creditCol: string;
}

export interface VoucherPreviewData {
  fileName: string;
  headers: string[];
  rawRows: Record<string, unknown>[];
  suggestedMapping: VoucherColumnMapping;
}

export interface ParsedVoucherEntry {
  date: Date;
  partyName: string;
  voucherType: string;
  debit: number;
  credit: number;
}

export interface FifoBucketTotals {
  lt6m: number;
  m6to1y: number;
  y1to2: number;
  y2to3: number;
  gt3y: number;
  total: number;
}

export interface PartyFifoResult {
  partyName: string;
  isMsme: boolean;
  totalDebits: number;
  totalCredits: number;
  closingBalance: number;
  unpaidLotsTotal: number;
  lt6m: number;
  m6to1y: number;
  y1to2: number;
  y2to3: number;
  gt3y: number;
  openInvoicesCount: number;
  tbMatchedBalance: number | null;
  varianceVsTb: number | null;
}

export interface FifoAgeingReport {
  mode: FifoAgeingMode;
  asOnDateStr: string;
  parties: PartyFifoResult[];
  totals: FifoBucketTotals;
  msmeTotals: FifoBucketTotals;
  othersTotals: FifoBucketTotals;
  tbControlTotal: number;
  reconciliationDiff: number;
  parsedVoucherCount: number;
}

const MSME_KEYWORDS = [
  'msme',
  'udyam',
  'micro',
  'small',
  'enterprise',
  'ssi',
  'mse',
];

export function isLikelyMsmeParty(partyName: string): boolean {
  const ln = partyName.toLowerCase();
  return MSME_KEYWORDS.some((kw) => ln.includes(kw));
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findHeader(headers: string[], candidates: string[]): string {
  const map = new Map<string, string>();
  for (const h of headers) map.set(normalizeHeader(h), h);
  for (const c of candidates) {
    const exact = map.get(c);
    if (exact) return exact;
  }
  for (const h of headers) {
    const nh = normalizeHeader(h);
    if (candidates.some((c) => nh.includes(c))) return h;
  }
  return '';
}

export async function readVoucherSpreadsheet(
  file: File
): Promise<VoucherPreviewData> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded voucher workbook contains no worksheets.');
  }
  const sheet = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
  });

  let headerRowIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < Math.min(matrix.length, 20); i++) {
    const row = matrix[i] ?? [];
    const nonEmpty = row.filter((c) => String(c ?? '').trim() !== '').length;
    const joined = row.map((c) => String(c ?? '').toLowerCase()).join(' ');
    const kwBoost =
      (joined.includes('date') ? 3 : 0) +
      (joined.includes('party') || joined.includes('particular') || joined.includes('ledger') ? 3 : 0) +
      (joined.includes('debit') ? 2 : 0) +
      (joined.includes('credit') ? 2 : 0);
    const score = nonEmpty + kwBoost;
    if (score > bestScore && nonEmpty >= 3) {
      bestScore = score;
      headerRowIdx = i;
    }
  }

  const headerCells = (matrix[headerRowIdx] ?? []).map((c, idx) => {
    const txt = String(c ?? '').trim();
    return txt || `Column ${idx + 1}`;
  });

  const rawRows: Record<string, unknown>[] = [];
  for (let i = headerRowIdx + 1; i < matrix.length; i++) {
    const row = matrix[i] ?? [];
    if (row.every((c) => String(c ?? '').trim() === '')) continue;
    const obj: Record<string, unknown> = {};
    headerCells.forEach((h, idx) => {
      obj[h] = row[idx] ?? '';
    });
    rawRows.push(obj);
  }

  if (!rawRows.length) {
    throw new Error('No voucher rows found below the header row.');
  }

  const suggestedMapping: VoucherColumnMapping = {
    dateCol: findHeader(headerCells, ['date', 'vchdate', 'voucherdate', 'billdate', 'invoicedate']),
    partyCol: findHeader(headerCells, ['partyname', 'party', 'particulars', 'ledgername', 'ledger', 'account', 'customer', 'supplier', 'vendor']),
    voucherTypeCol: findHeader(headerCells, ['vouchertype', 'vchtype', 'type', 'voucher']),
    debitCol: findHeader(headerCells, ['debit', 'dr', 'debitamount', 'dramount']),
    creditCol: findHeader(headerCells, ['credit', 'cr', 'creditamount', 'cramount']),
  };

  return {
    fileName: file.name,
    headers: headerCells,
    rawRows,
    suggestedMapping,
  };
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

export function parseFlexibleDate(raw: unknown): Date | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000) {
    // Excel serial date epoch (1899-12-30)
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;

  // YYYY-MM-DD
  let m = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  // DD-MM-YYYY or DD/MM/YYYY
  m = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (m) {
    const yr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return new Date(yr, Number(m[2]) - 1, Number(m[1]));
  }
  // DD-MMM-YYYY or DD-MMM-YY (Tally standard e.g. 15-Apr-2025 or 1-Apr-26)
  m = str.match(/^(\d{1,2})[-\s/]([a-zA-Z]{3})[-\s/](\d{2,4})$/);
  if (m) {
    const mon = MONTH_MAP[m[2].toLowerCase()];
    if (mon !== undefined) {
      const yr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return new Date(yr, mon, Number(m[1]));
    }
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime())
    ? null
    : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function resolveFyClosingDate(currentFy: string): Date {
  const m = currentFy.match(/\d{4}/);
  const year = m ? Number(m[0]) : 2026;
  return new Date(year, 2, 31); // 31-Mar-YYYY
}

export function extractVoucherEntries(
  rawRows: Record<string, unknown>[],
  mapping: VoucherColumnMapping
): ParsedVoucherEntry[] {
  if (!mapping.dateCol || !mapping.partyCol) {
    throw new Error('Date and Party / Ledger Name columns are required.');
  }

  const entries: ParsedVoucherEntry[] = [];
  for (const r of rawRows) {
    const partyName = String(r[mapping.partyCol] ?? '').trim();
    if (!partyName) continue;
    const lowParty = partyName.toLowerCase();
    if (
      lowParty === 'total' ||
      lowParty === 'grand total' ||
      lowParty === 'closing balance'
    ) {
      continue;
    }

    const d = parseFlexibleDate(r[mapping.dateCol]);
    if (!d) continue;

    const debit = mapping.debitCol
      ? parseAccountingValue(r[mapping.debitCol]).magnitude
      : 0;
    const credit = mapping.creditCol
      ? parseAccountingValue(r[mapping.creditCol]).magnitude
      : 0;

    if (debit < 0.01 && credit < 0.01) continue;

    entries.push({
      date: d,
      partyName,
      voucherType: mapping.voucherTypeCol
        ? String(r[mapping.voucherTypeCol] ?? '').trim()
        : '',
      debit,
      credit,
    });
  }

  return entries;
}

function emptyBuckets(): FifoBucketTotals {
  return { lt6m: 0, m6to1y: 0, y1to2: 0, y2to3: 0, gt3y: 0, total: 0 };
}

function addDaysCutoff(asOn: Date, monthsBack: number): Date {
  const d = new Date(asOn.getFullYear(), asOn.getMonth() - monthsBack, asOn.getDate());
  return d;
}

export function computeFifoAgeing(
  vouchers: ParsedVoucherEntry[],
  mode: FifoAgeingMode,
  currentFy: string,
  tbRows: TrialBalanceRow[],
  msmeOverrides: Record<string, boolean> = {}
): FifoAgeingReport {
  const asOn = resolveFyClosingDate(currentFy);
  const cutoff6M = addDaysCutoff(asOn, 6);
  const cutoff1Y = addDaysCutoff(asOn, 12);
  const cutoff2Y = addDaysCutoff(asOn, 24);
  const cutoff3Y = addDaysCutoff(asOn, 36);

  // Build lookup of TB ledgers for reconciliation
  const targetSubHead =
    mode === 'receivables' ? 'Trade Receivables' : 'Trade Payables (MSME / Others)';
  const tbPartyMap = new Map<string, number>();
  let tbControlTotal = 0;
  for (const r of tbRows) {
    if (r.subHead === targetSubHead) {
      const signed =
        mode === 'receivables' ? r.closingBalance : -r.closingBalance;
      tbPartyMap.set(r.ledgerName.trim().toLowerCase(), signed);
      tbControlTotal += signed;
    }
  }

  // Group vouchers by party
  const byParty = new Map<string, ParsedVoucherEntry[]>();
  for (const v of vouchers) {
    const key = v.partyName.trim();
    const list = byParty.get(key) ?? [];
    list.push(v);
    byParty.set(key, list);
  }

  const parties: PartyFifoResult[] = [];
  const totals = emptyBuckets();
  const msmeTotals = emptyBuckets();
  const othersTotals = emptyBuckets();

  for (const [partyName, list] of byParty.entries()) {
    list.sort((a, b) => a.date.getTime() - b.date.getTime());

    let totalDebits = 0;
    let totalCredits = 0;
    const openLots: { date: Date; remaining: number }[] = [];

    for (const v of list) {
      totalDebits += v.debit;
      totalCredits += v.credit;
      if (mode === 'receivables' && v.debit > 0) {
        openLots.push({ date: v.date, remaining: v.debit });
      } else if (mode === 'payables' && v.credit > 0) {
        openLots.push({ date: v.date, remaining: v.credit });
      }
    }

    // Offset total settlements chronologically against oldest open invoices/bills
    let settlementPool = mode === 'receivables' ? totalCredits : totalDebits;
    for (const lot of openLots) {
      if (settlementPool <= 0.001) break;
      const settled = Math.min(lot.remaining, settlementPool);
      lot.remaining -= settled;
      settlementPool -= settled;
    }

    let lt6m = 0;
    let m6to1y = 0;
    let y1to2 = 0;
    let y2to3 = 0;
    let gt3y = 0;
    let openInvoicesCount = 0;

    for (const lot of openLots) {
      if (lot.remaining < 0.01) continue;
      openInvoicesCount++;
      if (lot.date > cutoff6M) {
        lt6m += lot.remaining;
      } else if (lot.date > cutoff1Y) {
        m6to1y += lot.remaining;
      } else if (lot.date > cutoff2Y) {
        y1to2 += lot.remaining;
      } else if (lot.date > cutoff3Y) {
        y2to3 += lot.remaining;
      } else {
        gt3y += lot.remaining;
      }
    }

    const unpaidLotsTotal = lt6m + m6to1y + y1to2 + y2to3 + gt3y;
    const closingBalance =
      mode === 'receivables'
        ? totalDebits - totalCredits
        : totalCredits - totalDebits;

    const pKey = partyName.toLowerCase();
    const isMsme =
      pKey in msmeOverrides ? msmeOverrides[pKey] : isLikelyMsmeParty(partyName);

    const tbMatch = tbPartyMap.get(pKey) ?? null;
    const varianceVsTb = tbMatch !== null ? closingBalance - tbMatch : null;

    parties.push({
      partyName,
      isMsme,
      totalDebits,
      totalCredits,
      closingBalance,
      unpaidLotsTotal,
      lt6m,
      m6to1y,
      y1to2,
      y2to3,
      gt3y,
      openInvoicesCount,
      tbMatchedBalance: tbMatch,
      varianceVsTb,
    });

    totals.lt6m += lt6m;
    totals.m6to1y += m6to1y;
    totals.y1to2 += y1to2;
    totals.y2to3 += y2to3;
    totals.gt3y += gt3y;
    totals.total += unpaidLotsTotal;

    const subTarget = isMsme ? msmeTotals : othersTotals;
    subTarget.lt6m += lt6m;
    subTarget.m6to1y += m6to1y;
    subTarget.y1to2 += y1to2;
    subTarget.y2to3 += y2to3;
    subTarget.gt3y += gt3y;
    subTarget.total += unpaidLotsTotal;
  }

  parties.sort((a, b) => b.unpaidLotsTotal - a.unpaidLotsTotal);

  const yyyy = asOn.getFullYear();
  const mm = String(asOn.getMonth() + 1).padStart(2, '0');
  const dd = String(asOn.getDate()).padStart(2, '0');

  return {
    mode,
    asOnDateStr: `${yyyy}-${mm}-${dd}`,
    parties,
    totals,
    msmeTotals,
    othersTotals,
    tbControlTotal,
    reconciliationDiff: totals.total - tbControlTotal,
    parsedVoucherCount: vouchers.length,
  };
}
