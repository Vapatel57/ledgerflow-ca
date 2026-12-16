import {
  ConsolidationEliminationRecord,
  ConsolidationUnitRecord,
  EntityConfig,
  HeadType,
  LedgerEntryRecord,
  ledgerRecordToRow,
  SubHeadType,
  TrialBalanceRow,
} from '../types/accounting';
import {
  computeFinancialStatements,
  FinancialStatementsBundle,
} from './financialEngine';
import {
  FixedAssetRegisterData,
  TaxComputationData,
} from './assetAndTaxEngine';

export interface ParsedConsolidationUnit {
  unit: ConsolidationUnitRecord;
  rows: TrialBalanceRow[];
  bundle: FinancialStatementsBundle;
  unmappedCount: number;
}

export interface ReciprocalCandidate {
  key: string;
  description: string;
  debitUnitId: string;
  debitUnitName: string;
  debitLedgerName: string;
  debitLedgerCrBalance: number; // magnitude of Cr ledger being debited in elim
  creditUnitId: string;
  creditUnitName: string;
  creditLedgerName: string;
  creditLedgerDrBalance: number; // magnitude of Dr ledger being credited in elim
  suggestedAmount: number;
  variance: number;
  eliminationType:
    | 'Inter-Branch Control'
    | 'Inter-Company Loan'
    | 'Inter-Unit Sales/Purchases'
    | 'Other';
}

export interface ColumnarStatementRow {
  key: string;
  label: string;
  section: 'BS' | 'PnL';
  isTotal?: boolean;
  isHeader?: boolean;
  unitValuesCY: number[];
  grossCY: number;
  elimCY: number;
  netCY: number;
  unitValuesPY: number[];
  grossPY: number;
  elimPY: number;
  netPY: number;
}

export interface ConsolidationSummary {
  parsedUnits: ParsedConsolidationUnit[];
  candidates: ReciprocalCandidate[];
  combinedRowsWithEliminations: TrialBalanceRow[];
  consolidatedBundle: FinancialStatementsBundle;
  columnarRows: ColumnarStatementRow[];
  totalEliminationAmount: number;
  interUnitDrTotalPostElim: number;
  interUnitCrTotalPostElim: number;
  interUnitNetImbalance: number;
}

export function parseUnitLedgers(unit: ConsolidationUnitRecord): TrialBalanceRow[] {
  try {
    const parsed = JSON.parse(unit.ledgersJson || '[]') as LedgerEntryRecord[];
    return parsed.map((entry, idx) =>
      ledgerRecordToRow({
        ...entry,
        id: entry.id || `${unit.id}-${idx}`,
        versionId: unit.id,
      })
    );
  } catch {
    return [];
  }
}

const INTER_UNIT_KEYWORDS = [
  'branch',
  'head office',
  'h.o',
  'ho a/c',
  'inter-branch',
  'inter branch',
  'inter-unit',
  'inter unit',
  'inter-company',
  'inter company',
  'intercompany',
  'subsidiary',
  'holding co',
  'due to',
  'due from',
  'unit ',
  'division',
];

function isInterUnitLedgerName(
  ledgerName: string,
  tallyGroup: string,
  otherUnitNames: string[]
): boolean {
  const ln = ledgerName.toLowerCase();
  const tg = tallyGroup.toLowerCase();
  if (INTER_UNIT_KEYWORDS.some((kw) => ln.includes(kw) || tg.includes(kw))) {
    return true;
  }
  return otherUnitNames.some((un) => {
    const clean = un.trim().toLowerCase();
    return clean.length >= 3 && ln.includes(clean);
  });
}

function inferEliminationType(
  ledgerA: string,
  ledgerB: string,
  headA: HeadType | '',
  headB: HeadType | ''
): ReciprocalCandidate['eliminationType'] {
  const txt = `${ledgerA} ${ledgerB}`.toLowerCase();
  if (
    headA === 'Income' ||
    headB === 'Income' ||
    headA === 'Expenses' ||
    headB === 'Expenses' ||
    txt.includes('sale') ||
    txt.includes('purchase') ||
    txt.includes('transfer')
  ) {
    return 'Inter-Unit Sales/Purchases';
  }
  if (txt.includes('loan') || txt.includes('advance') || txt.includes('borrow')) {
    return 'Inter-Company Loan';
  }
  if (txt.includes('branch') || txt.includes('head office') || txt.includes('ho')) {
    return 'Inter-Branch Control';
  }
  return 'Other';
}

export function detectReciprocalCandidates(
  parsedUnits: ParsedConsolidationUnit[],
  existingEliminations: ConsolidationEliminationRecord[]
): ReciprocalCandidate[] {
  const candidates: ReciprocalCandidate[] = [];
  const allUnitNames = parsedUnits.map((u) => u.unit.unitName);

  const alreadyEliminatedKey = new Set(
    existingEliminations.map(
      (e) =>
        `${e.debitUnitId}:${e.debitLedgerName.toLowerCase()}|${e.creditUnitId}:${e.creditLedgerName.toLowerCase()}`
    )
  );

  for (let i = 0; i < parsedUnits.length; i++) {
    for (let j = i + 1; j < parsedUnits.length; j++) {
      const uA = parsedUnits[i];
      const uB = parsedUnits[j];
      const otherNamesA = allUnitNames.filter((n) => n !== uA.unit.unitName);
      const otherNamesB = allUnitNames.filter((n) => n !== uB.unit.unitName);

      for (const rA of uA.rows) {
        if (Math.abs(rA.closingBalance) < 0.01) continue;
        const aLooksInter = isInterUnitLedgerName(rA.ledgerName, rA.tallyGroup, otherNamesA);

        for (const rB of uB.rows) {
          if (Math.abs(rB.closingBalance) < 0.01) continue;
          // Reciprocal pair must have opposite signs (one Dr +, one Cr -)
          if (rA.closingBalance * rB.closingBalance >= 0) continue;

          const bLooksInter = isInterUnitLedgerName(rB.ledgerName, rB.tallyGroup, otherNamesB);

          const nameA = rA.ledgerName.trim().toLowerCase();
          const nameB = rB.ledgerName.trim().toLowerCase();
          const unitNameA = uA.unit.unitName.trim().toLowerCase();
          const unitNameB = uB.unit.unitName.trim().toLowerCase();

          const referencesEachOther =
            (unitNameB.length >= 3 && nameA.includes(unitNameB)) ||
            (unitNameA.length >= 3 && nameB.includes(unitNameA));
          const sameNameOrInter =
            nameA === nameB || (aLooksInter && bLooksInter);

          if (!referencesEachOther && !sameNameOrInter) continue;

          // Positive closingBalance = Dr; Negative closingBalance = Cr
          // Elimination debits the Cr ledger and credits the Dr ledger
          const drUnit = rA.closingBalance < 0 ? uA : uB;
          const drRow = rA.closingBalance < 0 ? rA : rB;
          const crUnit = rA.closingBalance > 0 ? uA : uB;
          const crRow = rA.closingBalance > 0 ? rA : rB;

          const crLedgerAmt = Math.abs(drRow.closingBalance); // currently Cr
          const drLedgerAmt = Math.abs(crRow.closingBalance); // currently Dr
          const key = `${drUnit.unit.id}:${drRow.ledgerName.toLowerCase()}|${crUnit.unit.id}:${crRow.ledgerName.toLowerCase()}`;
          if (alreadyEliminatedKey.has(key)) continue;

          candidates.push({
            key,
            description: `Eliminate ${crUnit.unit.unitName} (${crRow.ledgerName}) vs ${drUnit.unit.unitName} (${drRow.ledgerName})`,
            debitUnitId: drUnit.unit.id,
            debitUnitName: drUnit.unit.unitName,
            debitLedgerName: drRow.ledgerName,
            debitLedgerCrBalance: crLedgerAmt,
            creditUnitId: crUnit.unit.id,
            creditUnitName: crUnit.unit.unitName,
            creditLedgerName: crRow.ledgerName,
            creditLedgerDrBalance: drLedgerAmt,
            suggestedAmount: Math.min(crLedgerAmt, drLedgerAmt),
            variance: Math.abs(drLedgerAmt - crLedgerAmt),
            eliminationType: inferEliminationType(
              drRow.ledgerName,
              crRow.ledgerName,
              drRow.head,
              crRow.head
            ),
          });
        }
      }
    }
  }

  return candidates.sort((a, b) => b.suggestedAmount - a.suggestedAmount);
}

export function buildEliminationRows(
  parsedUnits: ParsedConsolidationUnit[],
  eliminations: ConsolidationEliminationRecord[]
): TrialBalanceRow[] {
  const findLedgerHead = (
    unitId: string,
    ledgerName: string,
    fallbackHead: HeadType,
    fallbackSubHead: SubHeadType
  ): { head: HeadType; subHead: SubHeadType } => {
    const u = parsedUnits.find((p) => p.unit.id === unitId);
    const match = u?.rows.find(
      (r) => r.ledgerName.trim().toLowerCase() === ledgerName.trim().toLowerCase()
    );
    if (match?.head && match?.subHead) {
      return { head: match.head, subHead: match.subHead };
    }
    return { head: fallbackHead, subHead: fallbackSubHead };
  };

  const rows: TrialBalanceRow[] = [];
  for (const el of eliminations) {
    const drTarget = findLedgerHead(
      el.debitUnitId,
      el.debitLedgerName,
      'Current Liabilities',
      'Other Current Liabilities'
    );
    const crTarget = findLedgerHead(
      el.creditUnitId,
      el.creditLedgerName,
      'Current Assets',
      'Other Current Assets'
    );

    const amt = Math.abs(el.amount || 0);
    if (amt < 0.01) continue;

    // Debit leg (+amt) cancels a Credit (Liability/Income) balance
    rows.push({
      id: `elim-dr-${el.id}`,
      ledgerName: `[Elim Dr] ${el.debitLedgerName} (${el.eliminationType})`,
      tallyGroup: 'Consolidation Elimination',
      openingBalance: 0,
      debit: amt,
      credit: 0,
      closingBalance: amt,
      prevYearClosing: 0,
      head: drTarget.head,
      subHead: drTarget.subHead,
      mappingStatus: 'User-Mapped',
    });

    // Credit leg (-amt) cancels a Debit (Asset/Expense) balance
    rows.push({
      id: `elim-cr-${el.id}`,
      ledgerName: `[Elim Cr] ${el.creditLedgerName} (${el.eliminationType})`,
      tallyGroup: 'Consolidation Elimination',
      openingBalance: 0,
      debit: 0,
      credit: amt,
      closingBalance: -amt,
      prevYearClosing: 0,
      head: crTarget.head,
      subHead: crTarget.subHead,
      mappingStatus: 'User-Mapped',
    });
  }

  return rows;
}

export function computeConsolidationSummary(
  units: ConsolidationUnitRecord[],
  eliminations: ConsolidationEliminationRecord[],
  config: EntityConfig,
  options?: {
    faRegister?: FixedAssetRegisterData;
    taxData?: TaxComputationData;
  }
): ConsolidationSummary {
  const parsedUnits: ParsedConsolidationUnit[] = units.map((unit) => {
    const rows = parseUnitLedgers(unit).map((r) => ({
      ...r,
      id: `${unit.id}-${r.id}`,
    }));
    const bundle = computeFinancialStatements(rows, config);
    return {
      unit,
      rows,
      bundle,
      unmappedCount: bundle.tbTotals.unmappedCount,
    };
  });

  const eliminationRows = buildEliminationRows(parsedUnits, eliminations);
  const allGrossRows = parsedUnits.flatMap((p) => p.rows);
  const combinedRowsWithEliminations = [...allGrossRows, ...eliminationRows];

  const grossBundle = computeFinancialStatements(allGrossRows, config, options);
  const consolidatedBundle = computeFinancialStatements(
    combinedRowsWithEliminations,
    config,
    options
  );

  const candidates = detectReciprocalCandidates(parsedUnits, eliminations);

  // Measure residual inter-unit balances across all units after eliminations
  const allUnitNames = parsedUnits.map((u) => u.unit.unitName);
  let interUnitDr = 0;
  let interUnitCr = 0;
  for (const pu of parsedUnits) {
    const otherNames = allUnitNames.filter((n) => n !== pu.unit.unitName);
    for (const r of pu.rows) {
      if (isInterUnitLedgerName(r.ledgerName, r.tallyGroup, otherNames)) {
        if (r.closingBalance > 0) interUnitDr += r.closingBalance;
        else if (r.closingBalance < 0) interUnitCr += Math.abs(r.closingBalance);
      }
    }
  }
  const totalEliminationAmount = eliminations.reduce(
    (s, e) => s + Math.abs(e.amount || 0),
    0
  );
  const interUnitDrTotalPostElim = Math.max(0, interUnitDr - totalEliminationAmount);
  const interUnitCrTotalPostElim = Math.max(0, interUnitCr - totalEliminationAmount);
  const interUnitNetImbalance =
    interUnitDrTotalPostElim - interUnitCrTotalPostElim;

  const mkRow = (
    key: string,
    label: string,
    section: 'BS' | 'PnL',
    getCY: (b: FinancialStatementsBundle) => number,
    getPY: (b: FinancialStatementsBundle) => number,
    isTotal = false
  ): ColumnarStatementRow => {
    const unitValuesCY = parsedUnits.map((p) => getCY(p.bundle));
    const unitValuesPY = parsedUnits.map((p) => getPY(p.bundle));
    const grossCY = getCY(grossBundle);
    const grossPY = getPY(grossBundle);
    const netCY = getCY(consolidatedBundle);
    const netPY = getPY(consolidatedBundle);
    return {
      key,
      label,
      section,
      isTotal,
      unitValuesCY,
      grossCY,
      elimCY: netCY - grossCY,
      netCY,
      unitValuesPY,
      grossPY,
      elimPY: netPY - grossPY,
      netPY,
    };
  };

  const columnarRows: ColumnarStatementRow[] = [
    // Balance Sheet — Equity & Liabilities
    mkRow('bs-cap', consolidatedBundle.balanceSheet.capitalLabel, 'BS', (b) => b.balanceSheet.capitalAccountCY, (b) => b.balanceSheet.capitalAccountPY),
    mkRow('bs-res', 'Reserves & Surplus', 'BS', (b) => b.balanceSheet.reservesCY, (b) => b.balanceSheet.reservesPY),
    mkRow('bs-eq', 'Sub-total — Owners / Shareholders Funds', 'BS', (b) => b.balanceSheet.totalEquityCY, (b) => b.balanceSheet.totalEquityPY, true),
    mkRow('bs-ltb', 'Long-Term Borrowings', 'BS', (b) => b.balanceSheet.longTermBorrowingsCY, (b) => b.balanceSheet.longTermBorrowingsPY),
    mkRow('bs-dtl', 'Deferred Tax Liabilities (Net)', 'BS', (b) => b.balanceSheet.deferredTaxLiabCY, (b) => b.balanceSheet.deferredTaxLiabPY),
    mkRow('bs-stb', 'Short-Term Borrowings', 'BS', (b) => b.balanceSheet.shortTermBorrowingsCY, (b) => b.balanceSheet.shortTermBorrowingsPY),
    mkRow('bs-tp', 'Trade Payables (MSME / Others)', 'BS', (b) => b.balanceSheet.tradePayablesCY, (b) => b.balanceSheet.tradePayablesPY),
    mkRow('bs-ocl', 'Other Current Liabilities', 'BS', (b) => b.balanceSheet.otherCurrentLiabCY, (b) => b.balanceSheet.otherCurrentLiabPY),
    mkRow('bs-stp', 'Short-Term Provisions', 'BS', (b) => b.balanceSheet.shortTermProvisionsCY, (b) => b.balanceSheet.shortTermProvisionsPY),
    mkRow('bs-tot-eq', 'TOTAL EQUITY & LIABILITIES', 'BS', (b) => b.balanceSheet.totalEquityAndLiabilitiesCY, (b) => b.balanceSheet.totalEquityAndLiabilitiesPY, true),

    // Balance Sheet — Assets
    mkRow('bs-ppe', 'Property, Plant & Equipment (Net)', 'BS', (b) => b.balanceSheet.ppeCY, (b) => b.balanceSheet.ppePY),
    mkRow('bs-nci', 'Non-Current Investments', 'BS', (b) => b.balanceSheet.nonCurrentInvestmentsCY, (b) => b.balanceSheet.nonCurrentInvestmentsPY),
    mkRow('bs-ltla', 'Long-Term Loans & Advances', 'BS', (b) => b.balanceSheet.longTermLoansAdvCY, (b) => b.balanceSheet.longTermLoansAdvPY),
    mkRow('bs-inv', 'Inventories', 'BS', (b) => b.balanceSheet.inventoriesCY, (b) => b.balanceSheet.inventoriesPY),
    mkRow('bs-rec', 'Trade Receivables', 'BS', (b) => b.balanceSheet.tradeReceivablesCY, (b) => b.balanceSheet.tradeReceivablesPY),
    mkRow('bs-cash', 'Cash & Cash Equivalents', 'BS', (b) => b.balanceSheet.cashAndBankCY, (b) => b.balanceSheet.cashAndBankPY),
    mkRow('bs-stla', 'Short-Term Loans & Advances', 'BS', (b) => b.balanceSheet.shortTermLoansAdvCY, (b) => b.balanceSheet.shortTermLoansAdvPY),
    mkRow('bs-oca', 'Other Current Assets', 'BS', (b) => b.balanceSheet.otherCurrentAssetsCY, (b) => b.balanceSheet.otherCurrentAssetsPY),
    mkRow('bs-tot-ast', 'TOTAL ASSETS', 'BS', (b) => b.balanceSheet.totalAssetsCY, (b) => b.balanceSheet.totalAssetsPY, true),

    // Statement of P&L
    mkRow('pl-rev', 'I. Revenue from Operations', 'PnL', (b) => b.pnl.revenueFromOpsCY, (b) => b.pnl.revenueFromOpsPY),
    mkRow('pl-oinc', 'II. Other Income', 'PnL', (b) => b.pnl.otherIncomeCY, (b) => b.pnl.otherIncomePY),
    mkRow('pl-tinc', 'III. Total Income', 'PnL', (b) => b.pnl.totalIncomeCY, (b) => b.pnl.totalIncomePY, true),
    mkRow('pl-mat', 'Cost of Materials / Purchases', 'PnL', (b) => b.pnl.costOfMaterialsCY, (b) => b.pnl.costOfMaterialsPY),
    mkRow('pl-chg', 'Changes in Inventories', 'PnL', (b) => b.pnl.changesInInventoriesCY, (b) => b.pnl.changesInInventoriesPY),
    mkRow('pl-emp', 'Employee Benefit Expenses', 'PnL', (b) => b.pnl.employeeBenefitCY, (b) => b.pnl.employeeBenefitPY),
    mkRow('pl-fin', 'Finance Costs', 'PnL', (b) => b.pnl.financeCostsCY, (b) => b.pnl.financeCostsPY),
    mkRow('pl-dep', 'Depreciation & Amortisation', 'PnL', (b) => b.pnl.depreciationCY, (b) => b.pnl.depreciationPY),
    mkRow('pl-oexp', 'Other Expenses', 'PnL', (b) => b.pnl.otherExpensesCY, (b) => b.pnl.otherExpensesPY),
    mkRow('pl-pbt', 'V. Profit Before Tax', 'PnL', (b) => b.pnl.pbtCY, (b) => b.pnl.pbtPY, true),
    mkRow('pl-tax', 'VI. Tax Expense', 'PnL', (b) => b.pnl.taxExpenseCY, (b) => b.pnl.taxExpensePY),
    mkRow('pl-np', 'VII. Net Profit / (Loss)', 'PnL', (b) => b.pnl.netProfitCY, (b) => b.pnl.netProfitPY, true),
  ];

  return {
    parsedUnits,
    candidates,
    combinedRowsWithEliminations,
    consolidatedBundle,
    columnarRows,
    totalEliminationAmount,
    interUnitDrTotalPostElim,
    interUnitCrTotalPostElim,
    interUnitNetImbalance,
  };
}
