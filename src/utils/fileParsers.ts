import * as XLSX from 'xlsx';
import { IncomingLedgerPayload } from './api';

export interface ParsedAccountingValue {
  magnitude: number;
  type: 'Dr' | 'Cr';
  signed: number;
  hasExplicitSide: boolean;
}

/**
 * Parses Indian currency strings, parentheses, and Dr/Cr suffixes.
 * Standard convention: Positive = Debit, Negative = Credit (unless reverseSign=true).
 */
export function parseAccountingValue(
  raw: unknown,
  reverseSign = false
): ParsedAccountingValue {
  if (typeof raw === 'number') {
    const val = Number.isFinite(raw) ? raw : 0;
    const effective = reverseSign ? -val : val;
    return {
      magnitude: Math.abs(effective),
      type: effective < 0 ? 'Cr' : 'Dr',
      signed: effective,
      hasExplicitSide: false,
    };
  }
  if (raw === null || raw === undefined) {
    return { magnitude: 0, type: 'Dr', signed: 0, hasExplicitSide: false };
  }

  let str = String(raw).trim();
  if (!str || str === '-' || str === '—') {
    return { magnitude: 0, type: 'Dr', signed: 0, hasExplicitSide: false };
  }

  let explicitSide: 'Dr' | 'Cr' | null = null;
  if (/\bcr\.?$/i.test(str)) {
    explicitSide = 'Cr';
    str = str.replace(/\bcr\.?$/i, '').trim();
  } else if (/\bdr\.?$/i.test(str)) {
    explicitSide = 'Dr';
    str = str.replace(/\bdr\.?$/i, '').trim();
  }

  let isParenNegative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    isParenNegative = true;
    str = str.slice(1, -1).trim();
  }

  str = str.replace(/[₹$,\s]/g, '');
  const num = Number(str);
  if (!Number.isFinite(num)) {
    return { magnitude: 0, type: 'Dr', signed: 0, hasExplicitSide: false };
  }

  const absMag = Math.abs(num);
  if (explicitSide) {
    return {
      magnitude: absMag,
      type: explicitSide,
      signed: explicitSide === 'Cr' ? -absMag : absMag,
      hasExplicitSide: true,
    };
  }

  const rawSigned = isParenNegative ? -absMag : num;
  const effective = reverseSign ? -rawSigned : rawSigned;
  return {
    magnitude: Math.abs(effective),
    type: effective < 0 ? 'Cr' : 'Dr',
    signed: effective,
    hasExplicitSide: false,
  };
}

export interface ParsedRowMeta {
  rawLedgerName: string;
  leadingSpaces: number;
  isBold: boolean;
}

export interface SpreadsheetPreviewData {
  fileName: string;
  sheetName: string;
  headers: string[];
  rawRows: Record<string, unknown>[];
  boldRows: Record<string, boolean>[];
  suggestedMapping: ColumnMappingConfig;
}

export interface ColumnMappingConfig {
  ledgerNameCol: string;
  tallyGroupCol: string;
  openingCol: string;
  debitCol: string;
  creditCol: string;
  closingMode: 'single' | 'split';
  closingCol: string;
  closingDrCol: string;
  closingCrCol: string;
  prevYearMode: 'single' | 'split';
  prevYearCol: string;
  prevYearDrCol: string;
  prevYearCrCol: string;
  reverseSign: boolean;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function fuzzyFindColumn(headers: string[], candidates: string[]): string {
  const normMap = new Map<string, string>();
  for (const h of headers) {
    normMap.set(normalizeHeader(h), h);
  }
  for (const c of candidates) {
    const exact = normMap.get(c);
    if (exact) return exact;
  }
  for (const [norm, orig] of normMap.entries()) {
    if (candidates.some((c) => norm.includes(c))) {
      return orig;
    }
  }
  return '';
}

export async function readSpreadsheetForMapping(
  file: File
): Promise<SpreadsheetPreviewData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellStyles: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded workbook contains no sheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  const ref = sheet['!ref'];
  if (!ref) {
    throw new Error('No tabular rows found in the uploaded sheet.');
  }

  const range = XLSX.utils.decode_range(ref);
  const headerMap: { col: number; name: string }[] = [];
  for (let c = range.s.c; c <= range.e.c; c++) {
    const hdrCell = sheet[XLSX.utils.encode_cell({ r: range.s.r, c })];
    const rawHdr = hdrCell?.v !== undefined && hdrCell?.v !== null ? String(hdrCell.v).trim() : '';
    if (rawHdr) {
      headerMap.push({ col: c, name: rawHdr });
    }
  }

  const rawRows: Record<string, unknown>[] = [];
  const boldRows: Record<string, boolean>[] = [];

  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const rec: Record<string, unknown> = {};
    const boldRec: Record<string, boolean> = {};
    let hasValue = false;

    for (const { col, name } of headerMap) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c: col })];
      const val = cell?.w !== undefined && typeof cell.v === 'string'
        ? cell.v
        : cell?.v !== undefined && cell?.v !== null
        ? cell.v
        : '';
      if (val !== '') hasValue = true;
      rec[name] = val;
      boldRec[name] = Boolean((cell as { s?: { font?: { bold?: boolean } } } | undefined)?.s?.font?.bold);
    }

    if (hasValue) {
      rawRows.push(rec);
      boldRows.push(boldRec);
    }
  }

  if (!rawRows.length) {
    throw new Error('No tabular rows found in the uploaded sheet.');
  }

  const usableHeaders = headerMap.map((h) => h.name);

  const closingDrCol = fuzzyFindColumn(usableHeaders, ['closingdebit', 'closingdr', 'cldr']);
  const closingCrCol = fuzzyFindColumn(usableHeaders, ['closingcredit', 'closingcr', 'clcr']);
  const closingCol = fuzzyFindColumn(usableHeaders, ['closingbalance', 'closing', 'closebal', 'cyclosing', 'netbalance']);

  const prevYearDrCol = fuzzyFindColumn(usableHeaders, ['prevyeardr', 'pydr', 'previousyeardebit']);
  const prevYearCrCol = fuzzyFindColumn(usableHeaders, ['prevyearcr', 'pycr', 'previousyearcredit']);
  const prevYearCol = fuzzyFindColumn(usableHeaders, ['prevyearclosing', 'previousyearclosing', 'prevyear', 'previousyear', 'pyclosing', 'py']);

  const suggestedMapping: ColumnMappingConfig = {
    ledgerNameCol: fuzzyFindColumn(usableHeaders, ['ledgername', 'ledger', 'particulars', 'accountname', 'account']),
    tallyGroupCol: fuzzyFindColumn(usableHeaders, ['tallygroup', 'parentgroup', 'parent', 'group', 'subgroup']),
    openingCol: fuzzyFindColumn(usableHeaders, ['openingbalance', 'opening', 'openbal']),
    debitCol: fuzzyFindColumn(usableHeaders, ['debit', 'dr', 'debitamount', 'debitturnover']),
    creditCol: fuzzyFindColumn(usableHeaders, ['credit', 'cr', 'creditamount', 'creditturnover']),
    closingMode: closingDrCol && closingCrCol && !closingCol ? 'split' : 'single',
    closingCol,
    closingDrCol,
    closingCrCol,
    prevYearMode: prevYearDrCol && prevYearCrCol && !prevYearCol ? 'split' : 'single',
    prevYearCol,
    prevYearDrCol,
    prevYearCrCol,
    reverseSign: false,
  };

  return {
    fileName: file.name,
    sheetName,
    headers: usableHeaders,
    rawRows,
    boldRows,
    suggestedMapping,
  };
}

export function applySpreadsheetColumnMappingWithMeta(
  rawRows: Record<string, unknown>[],
  boldRows: Record<string, boolean>[] | undefined,
  cfg: ColumnMappingConfig
): { rows: IncomingLedgerPayload[]; meta: ParsedRowMeta[] } {
  if (!cfg.ledgerNameCol) {
    throw new Error('Please select the Ledger Name / Particulars column.');
  }

  const result: IncomingLedgerPayload[] = [];
  const meta: ParsedRowMeta[] = [];

  rawRows.forEach((rec, idx) => {
    const rawLedgerName = String(rec[cfg.ledgerNameCol] ?? '');
    const ledgerName = rawLedgerName.trim();
    if (
      !ledgerName ||
      /^total$/i.test(ledgerName) ||
      /^grand total$/i.test(ledgerName)
    ) {
      return;
    }

    const leadingMatch = rawLedgerName.match(/^[\s\u00A0]+/);
    const leadingSpaces = leadingMatch ? leadingMatch[0].length : 0;
    const isBold = Boolean(boldRows?.[idx]?.[cfg.ledgerNameCol]);

    const tallyGroup = cfg.tallyGroupCol
      ? String(rec[cfg.tallyGroupCol] ?? '').trim()
      : '';
    const opening = cfg.openingCol
      ? parseAccountingValue(rec[cfg.openingCol], cfg.reverseSign).signed
      : 0;
    const debit = cfg.debitCol
      ? parseAccountingValue(rec[cfg.debitCol]).magnitude
      : 0;
    const credit = cfg.creditCol
      ? parseAccountingValue(rec[cfg.creditCol]).magnitude
      : 0;

    let closingMag = 0;
    let closingType: 'Dr' | 'Cr' = 'Dr';

    if (cfg.closingMode === 'split' && (cfg.closingDrCol || cfg.closingCrCol)) {
      const dr = cfg.closingDrCol
        ? parseAccountingValue(rec[cfg.closingDrCol]).magnitude
        : 0;
      const cr = cfg.closingCrCol
        ? parseAccountingValue(rec[cfg.closingCrCol]).magnitude
        : 0;
      const net = dr - cr;
      closingMag = Math.abs(net);
      closingType = net < 0 ? 'Cr' : 'Dr';
    } else if (cfg.closingCol) {
      const parsed = parseAccountingValue(rec[cfg.closingCol], cfg.reverseSign);
      closingMag = parsed.magnitude;
      closingType = parsed.type;
    } else {
      const net = opening + debit - credit;
      closingMag = Math.abs(net);
      closingType = net < 0 ? 'Cr' : 'Dr';
    }

    let prevMag = 0;
    let prevType: 'Dr' | 'Cr' = 'Dr';
    if (cfg.prevYearMode === 'split' && (cfg.prevYearDrCol || cfg.prevYearCrCol)) {
      const dr = cfg.prevYearDrCol
        ? parseAccountingValue(rec[cfg.prevYearDrCol]).magnitude
        : 0;
      const cr = cfg.prevYearCrCol
        ? parseAccountingValue(rec[cfg.prevYearCrCol]).magnitude
        : 0;
      const net = dr - cr;
      prevMag = Math.abs(net);
      prevType = net < 0 ? 'Cr' : 'Dr';
    } else if (cfg.prevYearCol) {
      const parsed = parseAccountingValue(rec[cfg.prevYearCol], cfg.reverseSign);
      prevMag = parsed.magnitude;
      prevType = parsed.type;
    }

    result.push({
      ledgerName,
      tallyGroup,
      openingBalance: opening,
      debit,
      credit,
      closingBalance: closingMag,
      closingType,
      prevYearClosing: prevMag,
      prevYearType: prevType,
    });
    meta.push({
      rawLedgerName,
      leadingSpaces,
      isBold,
    });
  });

  if (!result.length) {
    throw new Error('No valid ledger rows produced from the mapped columns.');
  }
  return { rows: result, meta };
}

export function applySpreadsheetColumnMapping(
  rawRows: Record<string, unknown>[],
  cfg: ColumnMappingConfig
): IncomingLedgerPayload[] {
  return applySpreadsheetColumnMappingWithMeta(rawRows, undefined, cfg).rows;
}

/**
 * Structural detector for TallyPrime parent group summary rows in Excel/CSV exports.
 * Never flags flat Trial Balances where all rows have populated Parent Groups (different
 * from Ledger Name) and Total Debit = Total Credit.
 *
 * Only flags row i as a Group Sub-Total when ALL of:
 * 1. Row i's Parent Group is blank (or identical to its Ledger Name) OR row i is bold in Excel
 * 2. At least 2 consecutive rows immediately below i have Parent Group matching row i's Ledger Name
 *    (or have greater leading indentation spaces)
 * 3. Row i's signed balance equals the net sum of those exact consecutive child rows.
 */
export function detectTallyGroupSubtotalIndices(
  rows: IncomingLedgerPayload[],
  meta?: ParsedRowMeta[]
): Set<number> {
  const excluded = new Set<number>();
  if (rows.length < 3) return excluded;

  const signedOf = (r: IncomingLedgerPayload) =>
    r.closingType === 'Cr'
      ? -Math.abs(r.closingBalance)
      : Math.abs(r.closingBalance);

  // Flat TB fast-guard: if every row already has a distinct Parent Group and Dr == Cr, 0 exclusions
  let totalDr = 0;
  let totalCr = 0;
  let allHaveDistinctParent = true;
  for (const r of rows) {
    if (r.closingType === 'Dr') totalDr += r.closingBalance;
    else totalCr += r.closingBalance;
    const grp = (r.tallyGroup || '').trim().toLowerCase();
    const name = r.ledgerName.trim().toLowerCase();
    if (!grp || grp === name) {
      allHaveDistinctParent = false;
    }
  }
  if (allHaveDistinctParent && Math.abs(totalDr - totalCr) < 0.5) {
    return excluded;
  }

  // Track ancestor group names for multi-level nested excluded subtotals
  const rowAncestors = rows.map(() => new Set<string>());

  for (let i = rows.length - 2; i >= 0; i--) {
    const parentNameLower = rows[i].ledgerName.trim().toLowerCase();
    const parentGroupLower = (rows[i].tallyGroup || '').trim().toLowerCase();
    const isBold = meta?.[i]?.isBold ?? false;
    const parentIndent = meta?.[i]?.leadingSpaces ?? 0;

    // Condition 1: Parent Group blank/identical to Ledger Name OR bold cell formatting
    const cond1 =
      !parentGroupLower || parentGroupLower === parentNameLower || isBold;
    if (!cond1) continue;

    const target = signedOf(rows[i]);
    if (Math.abs(target) < 0.01) continue;

    let runningSum = 0;
    let consecutiveChildren = 0;
    const matchedChildIndices: number[] = [];

    for (let j = i + 1; j < rows.length; j++) {
      const childGroupLower = (rows[j].tallyGroup || '').trim().toLowerCase();
      const childIndent = meta?.[j]?.leadingSpaces ?? 0;

      const belongsByGroup =
        childGroupLower === parentNameLower ||
        rowAncestors[j].has(parentNameLower);
      const belongsByIndent = childIndent > parentIndent;

      if (!belongsByGroup && !belongsByIndent) {
        break;
      }

      if (excluded.has(j)) {
        // Nested excluded subtotal under i: continue scanning its leaves below
        continue;
      }

      runningSum += signedOf(rows[j]);
      consecutiveChildren++;
      matchedChildIndices.push(j);
    }

    // Condition 2 & 3: At least 2 consecutive matching child rows AND exact sum match
    if (
      consecutiveChildren >= 2 &&
      Math.abs(runningSum - target) < 0.05
    ) {
      excluded.add(i);
      if (parentGroupLower && parentGroupLower !== parentNameLower) {
        for (const cIdx of matchedChildIndices) {
          rowAncestors[cIdx].add(parentGroupLower);
        }
      }
    }
  }

  return excluded;
}

/**
 * Real TallyPrime XML Trial Balance & Ledger XML parser.
 * Supports:
 * 1. Tally Display Report XML: <DSPACCNAME><DSPDISPNAME> + <DSPACCINFO> (<DSPCLAMTA>, <DSPCLDRAMT>/<DSPCLCRAMT>)
 * 2. Tally Master/Ledger XML: <LEDGER NAME="..."><PARENT>...</PARENT><OPENINGBALANCE>...</OPENINGBALANCE><CLOSINGBALANCE>...</CLOSINGBALANCE>
 *
 * Note on Tally's native XML sign convention:
 * In TallyPrime XML exports, Debit balances are typically negative (-) and Credit balances are positive (+),
 * unless explicit "Dr"/"Cr" suffixes are present. `tallyNativeSign=true` handles Tally's standard `- = Dr, + = Cr`.
 */
export function parseTallyXml(
  xmlText: string,
  tallyNativeSign = true
): IncomingLedgerPayload[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Invalid XML file. Please export a valid Trial Balance XML from TallyPrime.');
  }

  const rows: IncomingLedgerPayload[] = [];

  // Format 1: Tally Display Report XML (<DSPACCNAME> + <DSPACCINFO>)
  const nameNodes = Array.from(doc.querySelectorAll('DSPACCNAME'));
  const infoNodes = Array.from(doc.querySelectorAll('DSPACCINFO'));

  if (nameNodes.length > 0 && infoNodes.length > 0) {
    nameNodes.forEach((nameNode, idx) => {
      const ledgerName =
        nameNode.querySelector('DSPDISPNAME')?.textContent?.trim() || '';
      if (!ledgerName || /^grand total$/i.test(ledgerName) || /^total$/i.test(ledgerName)) {
        return;
      }

      const info = infoNodes[idx];
      if (!info) return;

      const parentGroup =
        info.querySelector('DSPPARENT')?.textContent?.trim() ||
        nameNode.querySelector('DSPPARENT')?.textContent?.trim() ||
        '';

      // Check explicit Dr/Cr tags first (<DSPCLDRAMTA> & <DSPCLCRAMTA>)
      const clDrText =
        info.querySelector('DSPCLDRAMT > DSPCLDRAMTA')?.textContent ??
        info.querySelector('DSPCLDRAMTA')?.textContent;
      const clCrText =
        info.querySelector('DSPCLCRAMT > DSPCLCRAMTA')?.textContent ??
        info.querySelector('DSPCLCRAMTA')?.textContent;
      const clSingleText = info.querySelector('DSPCLAMTA')?.textContent;

      const opDrText =
        info.querySelector('DSPOPDRAMT > DSPOPDRAMTA')?.textContent ??
        info.querySelector('DSPOPAMTA')?.textContent;
      const trDrText =
        info.querySelector('DSPTRDRAMT > DSPTRDRAMTA')?.textContent ??
        info.querySelector('DSPDBTAMTA')?.textContent;
      const trCrText =
        info.querySelector('DSPTRCRAMT > DSPTRCRAMTA')?.textContent ??
        info.querySelector('DSPCRAMTA')?.textContent;

      const pyText =
        info.querySelector('DSPPYCLAMTA')?.textContent ??
        info.querySelector('PREVYEARCLOSING')?.textContent;

      let closingMag = 0;
      let closingType: 'Dr' | 'Cr' = 'Dr';

      if (clDrText !== undefined && clDrText !== null && (clDrText.trim() !== '' || (clCrText && clCrText.trim() !== ''))) {
        const dr = parseAccountingValue(clDrText).magnitude;
        const cr = parseAccountingValue(clCrText).magnitude;
        const net = dr - cr;
        closingMag = Math.abs(net);
        closingType = net < 0 ? 'Cr' : 'Dr';
      } else if (clSingleText) {
        const parsed = parseAccountingValue(clSingleText, tallyNativeSign);
        closingMag = parsed.magnitude;
        closingType = parsed.type;
      }

      const openingSigned = opDrText
        ? parseAccountingValue(opDrText, tallyNativeSign).signed
        : 0;
      const debit = trDrText ? parseAccountingValue(trDrText).magnitude : closingType === 'Dr' ? closingMag : 0;
      const credit = trCrText ? parseAccountingValue(trCrText).magnitude : closingType === 'Cr' ? closingMag : 0;
      const pyParsed = pyText ? parseAccountingValue(pyText, tallyNativeSign) : null;

      rows.push({
        ledgerName,
        tallyGroup: parentGroup,
        openingBalance: openingSigned,
        debit,
        credit,
        closingBalance: closingMag,
        closingType,
        prevYearClosing: pyParsed?.magnitude ?? 0,
        prevYearType: pyParsed?.type ?? 'Dr',
      });
    });
  }

  // Format 2: Tally Master / Ledger XML (<LEDGER NAME="...">)
  if (rows.length === 0) {
    const ledgerNodes = Array.from(doc.querySelectorAll('LEDGER'));
    ledgerNodes.forEach((node) => {
      const ledgerName =
        node.getAttribute('NAME') ||
        node.querySelector('NAME')?.textContent?.trim() ||
        '';
      if (!ledgerName) return;

      const tallyGroup = node.querySelector('PARENT')?.textContent?.trim() || '';
      const opText = node.querySelector('OPENINGBALANCE')?.textContent;
      const clText = node.querySelector('CLOSINGBALANCE')?.textContent;
      const pyText =
        node.querySelector('PREVYEARCLOSING')?.textContent ||
        node.querySelector('PREVIOUSCLOSINGBALANCE')?.textContent;

      const opParsed = parseAccountingValue(opText, tallyNativeSign);
      const clParsed = parseAccountingValue(clText, tallyNativeSign);
      const pyParsed = parseAccountingValue(pyText, tallyNativeSign);

      rows.push({
        ledgerName,
        tallyGroup,
        openingBalance: opParsed.signed,
        debit: clParsed.type === 'Dr' ? clParsed.magnitude : 0,
        credit: clParsed.type === 'Cr' ? clParsed.magnitude : 0,
        closingBalance: clParsed.magnitude,
        closingType: clParsed.type,
        prevYearClosing: pyParsed.magnitude,
        prevYearType: pyParsed.type,
      });
    });
  }

  if (rows.length === 0) {
    throw new Error(
      'No Tally ledgers found in XML. Expected <DSPACCNAME>/<DSPACCINFO> or <LEDGER> tags.'
    );
  }

  return rows;
}
