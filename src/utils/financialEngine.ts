import {
  EntityConfig,
  HeadType,
  SubHeadType,
  TrialBalanceRow,
} from '../types/accounting';
import {
  computeFixedAssetRegister,
  computeTaxProvision,
  DEFAULT_FIXED_ASSET_REGISTER,
  DEFAULT_TAX_COMPUTATION,
  FixedAssetRegisterData,
  FixedAssetSummary,
  TaxComputationData,
  TaxComputationResult,
} from './assetAndTaxEngine';

export interface SubHeadSummary {
  head: HeadType;
  subHead: SubHeadType;
  /** Display-normalized positive/negative amount for the statement */
  cyAmount: number;
  pyAmount: number;
  rows: TrialBalanceRow[];
  noteNumber: number | null;
}

export interface NoteDetail {
  noteNumber: number;
  head: HeadType;
  subHead: SubHeadType;
  title: string;
  cyTotal: number;
  pyTotal: number;
  items: {
    id: string;
    ledgerName: string;
    tallyGroup: string;
    cyAmount: number;
    pyAmount: number;
    isContra?: boolean;
  }[];
  isPPE: boolean;
  ppeGrossCY?: number;
  ppeGrossPY?: number;
  ppeAccumDepCY?: number;
  ppeAccumDepPY?: number;
}

export interface CapitalMovement {
  openingCY: number;
  openingPY: number;
  netProfitCY: number;
  netProfitPY: number;
  drawingsCY: number;
  drawingsPY: number;
  closingCY: number;
  closingPY: number;
}

export interface ProfitAndLossData {
  revenueFromOpsCY: number;
  revenueFromOpsPY: number;
  otherIncomeCY: number;
  otherIncomePY: number;
  totalIncomeCY: number;
  totalIncomePY: number;

  costOfMaterialsCY: number;
  costOfMaterialsPY: number;
  changesInInventoriesCY: number;
  changesInInventoriesPY: number;
  employeeBenefitCY: number;
  employeeBenefitPY: number;
  financeCostsCY: number;
  financeCostsPY: number;
  depreciationCY: number;
  depreciationPY: number;
  otherExpensesCY: number;
  otherExpensesPY: number;
  totalExpensesBeforeTaxCY: number;
  totalExpensesBeforeTaxPY: number;

  pbtCY: number;
  pbtPY: number;
  taxExpenseCY: number;
  taxExpensePY: number;
  netProfitCY: number;
  netProfitPY: number;
}

export interface BalanceSheetData {
  isCompany: boolean;
  equitySectionTitle: string;
  capitalLabel: string;

  // Equity / Owners' Funds (including Net Profit transferred)
  capitalAccountCY: number;
  capitalAccountPY: number;
  reservesCY: number;
  reservesPY: number;
  totalEquityCY: number;
  totalEquityPY: number;

  // Non-Current Liabilities
  longTermBorrowingsCY: number;
  longTermBorrowingsPY: number;
  deferredTaxLiabCY: number;
  deferredTaxLiabPY: number;
  totalNonCurrentLiabCY: number;
  totalNonCurrentLiabPY: number;

  // Current Liabilities
  shortTermBorrowingsCY: number;
  shortTermBorrowingsPY: number;
  tradePayablesCY: number;
  tradePayablesPY: number;
  otherCurrentLiabCY: number;
  otherCurrentLiabPY: number;
  shortTermProvisionsCY: number;
  shortTermProvisionsPY: number;
  totalCurrentLiabCY: number;
  totalCurrentLiabPY: number;

  totalEquityAndLiabilitiesCY: number;
  totalEquityAndLiabilitiesPY: number;

  // Non-Current Assets
  ppeCY: number;
  ppePY: number;
  nonCurrentInvestmentsCY: number;
  nonCurrentInvestmentsPY: number;
  longTermLoansAdvCY: number;
  longTermLoansAdvPY: number;
  totalNonCurrentAssetsCY: number;
  totalNonCurrentAssetsPY: number;

  // Current Assets
  inventoriesCY: number;
  inventoriesPY: number;
  tradeReceivablesCY: number;
  tradeReceivablesPY: number;
  cashAndBankCY: number;
  cashAndBankPY: number;
  shortTermLoansAdvCY: number;
  shortTermLoansAdvPY: number;
  otherCurrentAssetsCY: number;
  otherCurrentAssetsPY: number;
  totalCurrentAssetsCY: number;
  totalCurrentAssetsPY: number;

  totalAssetsCY: number;
  totalAssetsPY: number;

  differenceCY: number;
  differencePY: number;
  isTallied: boolean;
}

export interface CashFlowData {
  // Operating
  pbtCY: number;
  depAdjustment: number;
  financeCostAdjustment: number;
  interestIncomeAdjustment: number;
  operatingProfitBeforeWC: number;
  changeInInventories: number;
  changeInReceivables: number;
  changeInSTLoansAdv: number;
  changeInOtherCurrentAssets: number;
  changeInTradePayables: number;
  changeInOtherCurrentLiab: number;
  changeInShortTermProvisions: number;
  changeInDTL: number;
  cashGeneratedFromOps: number;
  taxesPaid: number;
  netCashOperating: number;

  // Investing
  purchaseOfPPE: number;
  changeInNonCurrentInv: number;
  changeInLTLoansAdv: number;
  interestReceived: number;
  netCashInvesting: number;

  // Financing
  changeInLongTermBorrowings: number;
  changeInShortTermBorrowings: number;
  capitalAndDrawingsMovement: number;
  financeCostPaid: number;
  netCashFinancing: number;

  netIncreaseInCash: number;
  openingCash: number;
  closingCashComputed: number;
  closingCashActual: number;
  reconciled: boolean;
}

export interface AuditCheckItem {
  id: string;
  title: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  summary: string;
  detail: string;
}

export interface FinancialStatementsBundle {
  pnl: ProfitAndLossData;
  balanceSheet: BalanceSheetData;
  cashFlow: CashFlowData;
  notes: NoteDetail[];
  noteNumberBySubHead: Partial<Record<SubHeadType, number>>;
  capitalMovement: CapitalMovement;
  auditChecks: AuditCheckItem[];
  faSummary: FixedAssetSummary;
  taxResult: TaxComputationResult;
  tbTotals: {
    cyOpeningDr: number;
    cyOpeningCr: number;
    cyDebitTotal: number;
    cyCreditTotal: number;
    cyClosingDr: number;
    cyClosingCr: number;
    cyClosingNetDiff: number;
    pyClosingDr: number;
    pyClosingCr: number;
    pyClosingNetDiff: number;
    unmappedCount: number;
  };
}

/**
 * Normalizes signed TB balance into positive statement figure for the given Head.
 * Assets & Expenses are normally Debit (+), Liabilities, Equity & Income are normally Credit (-).
 */
function normalizeByHead(head: HeadType, signedAmount: number): number {
  if (
    head === "Owners' Funds / Equity" ||
    head === 'Non-Current Liabilities' ||
    head === 'Current Liabilities' ||
    head === 'Income'
  ) {
    return -signedAmount;
  }
  return signedAmount;
}

const ORDERED_NOTE_SUBHEADS: { head: HeadType; subHead: SubHeadType }[] = [
  // Balance Sheet Equity & Liabilities
  { head: "Owners' Funds / Equity", subHead: 'Capital Account' },
  { head: "Owners' Funds / Equity", subHead: 'Reserves & Surplus' },
  { head: 'Non-Current Liabilities', subHead: 'Long-Term Borrowings' },
  { head: 'Non-Current Liabilities', subHead: 'Deferred Tax Liabilities' },
  { head: 'Current Liabilities', subHead: 'Short-Term Borrowings' },
  { head: 'Current Liabilities', subHead: 'Trade Payables (MSME / Others)' },
  { head: 'Current Liabilities', subHead: 'Other Current Liabilities' },
  { head: 'Current Liabilities', subHead: 'Short-Term Provisions' },
  // Balance Sheet Assets
  { head: 'Non-Current Assets', subHead: 'Property, Plant & Equipment (PPE)' },
  { head: 'Non-Current Assets', subHead: 'Non-Current Investments' },
  { head: 'Non-Current Assets', subHead: 'Long-Term Loans & Advances' },
  { head: 'Current Assets', subHead: 'Inventories' },
  { head: 'Current Assets', subHead: 'Trade Receivables' },
  { head: 'Current Assets', subHead: 'Cash & Cash Equivalents' },
  { head: 'Current Assets', subHead: 'Short-Term Loans & Advances' },
  { head: 'Current Assets', subHead: 'Other Current Assets' },
  // Profit & Loss
  { head: 'Income', subHead: 'Revenue from Operations' },
  { head: 'Income', subHead: 'Other Income' },
  { head: 'Expenses', subHead: 'Cost of Materials / Purchases' },
  { head: 'Expenses', subHead: 'Changes in Inventories' },
  { head: 'Expenses', subHead: 'Employee Benefit Expenses' },
  { head: 'Expenses', subHead: 'Finance Costs' },
  { head: 'Expenses', subHead: 'Depreciation & Amortisation' },
  { head: 'Expenses', subHead: 'Other Expenses' },
  { head: 'Expenses', subHead: 'Tax Expense' },
];

function buildFaOverlayRows(faSummary: FixedAssetSummary): TrialBalanceRow[] {
  const overlays: TrialBalanceRow[] = [];
  if (faSummary.totalBookDep >= 0.01) {
    overlays.push(
      {
        id: 'fa-reg-dep-exp',
        ledgerName: 'Depreciation (Posted from Fixed Asset Register)',
        tallyGroup: 'Fixed Asset Register',
        openingBalance: 0,
        debit: faSummary.totalBookDep,
        credit: 0,
        closingBalance: faSummary.totalBookDep,
        prevYearClosing: 0,
        head: 'Expenses',
        subHead: 'Depreciation & Amortisation',
        mappingStatus: 'User-Mapped',
      },
      {
        id: 'fa-reg-accum-dep',
        ledgerName: 'Accumulated Depreciation (Posted from FA Register)',
        tallyGroup: 'Fixed Asset Register',
        openingBalance: 0,
        debit: 0,
        credit: faSummary.totalBookDep,
        closingBalance: -faSummary.totalBookDep,
        prevYearClosing: 0,
        head: 'Non-Current Assets',
        subHead: 'Property, Plant & Equipment (PPE)',
        mappingStatus: 'User-Mapped',
      }
    );
  }

  const totalDisposalWDV = faSummary.rows.reduce((s, r) => s + r.disposalWDV, 0);
  if (faSummary.totalSaleProceeds >= 0.01) {
    overlays.push({
      id: 'fa-reg-sale-proceeds',
      ledgerName: 'Asset Disposal Proceeds Receivable (FA Register)',
      tallyGroup: 'Fixed Asset Register',
      openingBalance: 0,
      debit: faSummary.totalSaleProceeds,
      credit: 0,
      closingBalance: faSummary.totalSaleProceeds,
      prevYearClosing: 0,
      head: 'Current Assets',
      subHead: 'Other Current Assets',
      mappingStatus: 'User-Mapped',
    });
  }
  if (totalDisposalWDV >= 0.01) {
    overlays.push({
      id: 'fa-reg-disposal-wdv',
      ledgerName: 'Less: Disposal Net Block Derecognised (FA Register)',
      tallyGroup: 'Fixed Asset Register',
      openingBalance: 0,
      debit: 0,
      credit: totalDisposalWDV,
      closingBalance: -totalDisposalWDV,
      prevYearClosing: 0,
      head: 'Non-Current Assets',
      subHead: 'Property, Plant & Equipment (PPE)',
      mappingStatus: 'User-Mapped',
    });
  }
  if (faSummary.totalDisposalGainLoss > 0.01) {
    overlays.push({
      id: 'fa-reg-disposal-gain',
      ledgerName: 'Profit on Sale of Fixed Assets (FA Register)',
      tallyGroup: 'Fixed Asset Register',
      openingBalance: 0,
      debit: 0,
      credit: faSummary.totalDisposalGainLoss,
      closingBalance: -faSummary.totalDisposalGainLoss,
      prevYearClosing: 0,
      head: 'Income',
      subHead: 'Other Income',
      mappingStatus: 'User-Mapped',
    });
  } else if (faSummary.totalDisposalGainLoss < -0.01) {
    const loss = Math.abs(faSummary.totalDisposalGainLoss);
    overlays.push({
      id: 'fa-reg-disposal-loss',
      ledgerName: 'Loss on Sale of Fixed Assets (FA Register)',
      tallyGroup: 'Fixed Asset Register',
      openingBalance: 0,
      debit: loss,
      credit: 0,
      closingBalance: loss,
      prevYearClosing: 0,
      head: 'Expenses',
      subHead: 'Other Expenses',
      mappingStatus: 'User-Mapped',
    });
  }

  return overlays;
}

function buildTaxOverlayRows(taxResult: TaxComputationResult): TrialBalanceRow[] {
  const overlays: TrialBalanceRow[] = [];
  if (taxResult.currentTaxProvision >= 0.01) {
    overlays.push(
      {
        id: 'tax-calc-current-exp',
        ledgerName: 'Current Tax Expense (Computed)',
        tallyGroup: 'Tax Computation',
        openingBalance: 0,
        debit: taxResult.currentTaxProvision,
        credit: 0,
        closingBalance: taxResult.currentTaxProvision,
        prevYearClosing: 0,
        head: 'Expenses',
        subHead: 'Tax Expense',
        mappingStatus: 'User-Mapped',
      },
      {
        id: 'tax-calc-current-prov',
        ledgerName: 'Provision for Income Tax (Computed)',
        tallyGroup: 'Tax Computation',
        openingBalance: 0,
        debit: 0,
        credit: taxResult.currentTaxProvision,
        closingBalance: -taxResult.currentTaxProvision,
        prevYearClosing: 0,
        head: 'Current Liabilities',
        subHead: 'Short-Term Provisions',
        mappingStatus: 'User-Mapped',
      }
    );
  }
  if (Math.abs(taxResult.deferredTaxExpense) >= 0.01) {
    const dt = taxResult.deferredTaxExpense;
    overlays.push(
      {
        id: 'tax-calc-deferred-exp',
        ledgerName: dt >= 0 ? 'Deferred Tax Expense (Timing Diff)' : 'Deferred Tax Benefit (Timing Diff)',
        tallyGroup: 'Tax Computation',
        openingBalance: 0,
        debit: dt > 0 ? dt : 0,
        credit: dt < 0 ? Math.abs(dt) : 0,
        closingBalance: dt,
        prevYearClosing: 0,
        head: 'Expenses',
        subHead: 'Tax Expense',
        mappingStatus: 'User-Mapped',
      },
      {
        id: 'tax-calc-dtl',
        ledgerName: 'Deferred Tax Liability / (Asset) — Net (Computed)',
        tallyGroup: 'Tax Computation',
        openingBalance: 0,
        debit: dt < 0 ? Math.abs(dt) : 0,
        credit: dt > 0 ? dt : 0,
        closingBalance: -dt,
        prevYearClosing: 0,
        head: 'Non-Current Liabilities',
        subHead: 'Deferred Tax Liabilities',
        mappingStatus: 'User-Mapped',
      }
    );
  }
  return overlays;
}

export function computeFinancialStatements(
  rawInputRows: TrialBalanceRow[],
  config: EntityConfig,
  options?: {
    faRegister?: FixedAssetRegisterData;
    taxData?: TaxComputationData;
  }
): FinancialStatementsBundle {
  const isCompany = config.entityType === 'Private Limited Company';
  const faRegister = options?.faRegister ?? DEFAULT_FIXED_ASSET_REGISTER;
  const taxData = options?.taxData ?? DEFAULT_TAX_COMPUTATION;

  const faSummary = computeFixedAssetRegister(faRegister);
  const faOverlays =
    faRegister.postToStatements && faSummary.rows.length > 0
      ? buildFaOverlayRows(faSummary)
      : [];

  const preTaxRows = [...rawInputRows, ...faOverlays];

  // Compute pre-tax Accounting PBT & Book Dep for Tax Calculator
  let preTaxIncomeCY = 0;
  let preTaxExpCY = 0;
  let preTaxDepCY = 0;
  for (const r of preTaxRows) {
    if (r.head === 'Income') preTaxIncomeCY += normalizeByHead('Income', r.closingBalance);
    if (r.head === 'Expenses' && r.subHead !== 'Tax Expense') {
      const val = normalizeByHead('Expenses', r.closingBalance);
      preTaxExpCY += val;
      if (r.subHead === 'Depreciation & Amortisation') preTaxDepCY += val;
    }
  }
  const preTaxPbtCY = preTaxIncomeCY - preTaxExpCY;
  const taxResult = computeTaxProvision(preTaxPbtCY, preTaxDepCY, faSummary, taxData);

  const taxOverlays = taxData.postToStatements
    ? buildTaxOverlayRows(taxResult)
    : [];

  const rows = [...preTaxRows, ...taxOverlays];

  // Group rows by subHead
  const rowsBySubHead = new Map<SubHeadType, TrialBalanceRow[]>();
  for (const row of rows) {
    if (!row.subHead || !row.head) continue;
    const list = rowsBySubHead.get(row.subHead) ?? [];
    list.push(row);
    rowsBySubHead.set(row.subHead, list);
  }

  const sumSubHead = (head: HeadType, subHead: SubHeadType) => {
    const list = rowsBySubHead.get(subHead) ?? [];
    let cy = 0;
    let py = 0;
    for (const r of list) {
      cy += normalizeByHead(head, r.closingBalance);
      py += normalizeByHead(head, r.prevYearClosing);
    }
    return { cy, py, list };
  };

  // 1. Statement of Profit & Loss
  const revOps = sumSubHead('Income', 'Revenue from Operations');
  const otherInc = sumSubHead('Income', 'Other Income');
  const totalIncomeCY = revOps.cy + otherInc.cy;
  const totalIncomePY = revOps.py + otherInc.py;

  const costMat = sumSubHead('Expenses', 'Cost of Materials / Purchases');
  const chgInv = sumSubHead('Expenses', 'Changes in Inventories');
  const empBen = sumSubHead('Expenses', 'Employee Benefit Expenses');
  const finCost = sumSubHead('Expenses', 'Finance Costs');
  const depExp = sumSubHead('Expenses', 'Depreciation & Amortisation');
  const otherExp = sumSubHead('Expenses', 'Other Expenses');
  const taxExp = sumSubHead('Expenses', 'Tax Expense');

  const totalExpensesBeforeTaxCY =
    costMat.cy + chgInv.cy + empBen.cy + finCost.cy + depExp.cy + otherExp.cy;
  const totalExpensesBeforeTaxPY =
    costMat.py + chgInv.py + empBen.py + finCost.py + depExp.py + otherExp.py;

  const pbtCY = totalIncomeCY - totalExpensesBeforeTaxCY;
  const pbtPY = totalIncomePY - totalExpensesBeforeTaxPY;

  const netProfitCY = pbtCY - taxExp.cy;
  const netProfitPY = pbtPY - taxExp.py;

  const pnl: ProfitAndLossData = {
    revenueFromOpsCY: revOps.cy,
    revenueFromOpsPY: revOps.py,
    otherIncomeCY: otherInc.cy,
    otherIncomePY: otherInc.py,
    totalIncomeCY,
    totalIncomePY,
    costOfMaterialsCY: costMat.cy,
    costOfMaterialsPY: costMat.py,
    changesInInventoriesCY: chgInv.cy,
    changesInInventoriesPY: chgInv.py,
    employeeBenefitCY: empBen.cy,
    employeeBenefitPY: empBen.py,
    financeCostsCY: finCost.cy,
    financeCostsPY: finCost.py,
    depreciationCY: depExp.cy,
    depreciationPY: depExp.py,
    otherExpensesCY: otherExp.cy,
    otherExpensesPY: otherExp.py,
    totalExpensesBeforeTaxCY,
    totalExpensesBeforeTaxPY,
    pbtCY,
    pbtPY,
    taxExpenseCY: taxExp.cy,
    taxExpensePY: taxExp.py,
    netProfitCY,
    netProfitPY,
  };

  // 2. Balance Sheet Sub-Heads
  const capRaw = sumSubHead("Owners' Funds / Equity", 'Capital Account');
  const resRaw = sumSubHead("Owners' Funds / Equity", 'Reserves & Surplus');

  // Drawings vs Capital ledger separation for Capital Account Movement Table
  const isDrawingRow = (r: TrialBalanceRow) =>
    r.ledgerName.toLowerCase().includes('drawing');
  const drawingRows = capRaw.list.filter(isDrawingRow);
  const capitalLedgerRows = capRaw.list.filter((r) => !isDrawingRow(r));

  const drawingsCY = drawingRows.reduce((s, r) => s + r.closingBalance, 0); // Dr positive
  const drawingsPY = drawingRows.reduce((s, r) => s + r.prevYearClosing, 0);
  const capitalBeforeProfitCY = capitalLedgerRows.reduce(
    (s, r) => s - r.closingBalance,
    0
  );
  const capitalBeforeProfitPY = capitalLedgerRows.reduce(
    (s, r) => s - r.prevYearClosing,
    0
  );

  // Transfer Net Profit to Capital Account (NCE/LLP) or Reserves & Surplus (Company)
  const capitalAccountCY = isCompany
    ? capRaw.cy
    : capitalBeforeProfitCY + netProfitCY - drawingsCY;
  const capitalAccountPY = isCompany
    ? capRaw.py
    : capitalBeforeProfitPY + netProfitPY - drawingsPY;

  const reservesCY = isCompany ? resRaw.cy + netProfitCY : resRaw.cy;
  const reservesPY = isCompany ? resRaw.py + netProfitPY : resRaw.py;

  const capitalMovement: CapitalMovement = {
    openingCY: capitalBeforeProfitCY,
    openingPY: capitalBeforeProfitPY,
    netProfitCY,
    netProfitPY,
    drawingsCY,
    drawingsPY,
    closingCY: capitalBeforeProfitCY + netProfitCY - drawingsCY,
    closingPY: capitalBeforeProfitPY + netProfitPY - drawingsPY,
  };

  const totalEquityCY = capitalAccountCY + reservesCY;
  const totalEquityPY = capitalAccountPY + reservesPY;

  const ltb = sumSubHead('Non-Current Liabilities', 'Long-Term Borrowings');
  const dtl = sumSubHead('Non-Current Liabilities', 'Deferred Tax Liabilities');
  const totalNonCurrentLiabCY = ltb.cy + dtl.cy;
  const totalNonCurrentLiabPY = ltb.py + dtl.py;

  const stb = sumSubHead('Current Liabilities', 'Short-Term Borrowings');
  const tp = sumSubHead('Current Liabilities', 'Trade Payables (MSME / Others)');
  const ocl = sumSubHead('Current Liabilities', 'Other Current Liabilities');
  const stp = sumSubHead('Current Liabilities', 'Short-Term Provisions');
  const totalCurrentLiabCY = stb.cy + tp.cy + ocl.cy + stp.cy;
  const totalCurrentLiabPY = stb.py + tp.py + ocl.py + stp.py;

  const totalEquityAndLiabilitiesCY =
    totalEquityCY + totalNonCurrentLiabCY + totalCurrentLiabCY;
  const totalEquityAndLiabilitiesPY =
    totalEquityPY + totalNonCurrentLiabPY + totalCurrentLiabPY;

  const ppe = sumSubHead('Non-Current Assets', 'Property, Plant & Equipment (PPE)');
  const nci = sumSubHead('Non-Current Assets', 'Non-Current Investments');
  const ltla = sumSubHead('Non-Current Assets', 'Long-Term Loans & Advances');
  const totalNonCurrentAssetsCY = ppe.cy + nci.cy + ltla.cy;
  const totalNonCurrentAssetsPY = ppe.py + nci.py + ltla.py;

  const inv = sumSubHead('Current Assets', 'Inventories');
  const rec = sumSubHead('Current Assets', 'Trade Receivables');
  const cash = sumSubHead('Current Assets', 'Cash & Cash Equivalents');
  const stla = sumSubHead('Current Assets', 'Short-Term Loans & Advances');
  const oca = sumSubHead('Current Assets', 'Other Current Assets');
  const totalCurrentAssetsCY = inv.cy + rec.cy + cash.cy + stla.cy + oca.cy;
  const totalCurrentAssetsPY = inv.py + rec.py + cash.py + stla.py + oca.py;

  const totalAssetsCY = totalNonCurrentAssetsCY + totalCurrentAssetsCY;
  const totalAssetsPY = totalNonCurrentAssetsPY + totalCurrentAssetsPY;

  const differenceCY = totalAssetsCY - totalEquityAndLiabilitiesCY;
  const differencePY = totalAssetsPY - totalEquityAndLiabilitiesPY;
  const isTallied =
    Math.abs(differenceCY) < 0.5 && Math.abs(differencePY) < 0.5;

  const balanceSheet: BalanceSheetData = {
    isCompany,
    equitySectionTitle: isCompany ? "Shareholders' Funds" : "Owners' Funds",
    capitalLabel: isCompany
      ? 'Share Capital'
      : config.entityType === 'Partnership Firm' || config.entityType === 'LLP'
      ? "Partners' Capital Account"
      : "Proprietor's Capital Account",
    capitalAccountCY,
    capitalAccountPY,
    reservesCY,
    reservesPY,
    totalEquityCY,
    totalEquityPY,
    longTermBorrowingsCY: ltb.cy,
    longTermBorrowingsPY: ltb.py,
    deferredTaxLiabCY: dtl.cy,
    deferredTaxLiabPY: dtl.py,
    totalNonCurrentLiabCY,
    totalNonCurrentLiabPY,
    shortTermBorrowingsCY: stb.cy,
    shortTermBorrowingsPY: stb.py,
    tradePayablesCY: tp.cy,
    tradePayablesPY: tp.py,
    otherCurrentLiabCY: ocl.cy,
    otherCurrentLiabPY: ocl.py,
    shortTermProvisionsCY: stp.cy,
    shortTermProvisionsPY: stp.py,
    totalCurrentLiabCY,
    totalCurrentLiabPY,
    totalEquityAndLiabilitiesCY,
    totalEquityAndLiabilitiesPY,
    ppeCY: ppe.cy,
    ppePY: ppe.py,
    nonCurrentInvestmentsCY: nci.cy,
    nonCurrentInvestmentsPY: nci.py,
    longTermLoansAdvCY: ltla.cy,
    longTermLoansAdvPY: ltla.py,
    totalNonCurrentAssetsCY,
    totalNonCurrentAssetsPY,
    inventoriesCY: inv.cy,
    inventoriesPY: inv.py,
    tradeReceivablesCY: rec.cy,
    tradeReceivablesPY: rec.py,
    cashAndBankCY: cash.cy,
    cashAndBankPY: cash.py,
    shortTermLoansAdvCY: stla.cy,
    shortTermLoansAdvPY: stla.py,
    otherCurrentAssetsCY: oca.cy,
    otherCurrentAssetsPY: oca.py,
    totalCurrentAssetsCY,
    totalCurrentAssetsPY,
    totalAssetsCY,
    totalAssetsPY,
    differenceCY,
    differencePY,
    isTallied,
  };

  // 3. Auto-Numbered Notes to Accounts (skip notes where CY=0 and PY=0)
  const notes: NoteDetail[] = [];
  const noteNumberBySubHead: Partial<Record<SubHeadType, number>> = {};
  let nextNoteNo = 1;

  for (const entry of ORDERED_NOTE_SUBHEADS) {
    const { head, subHead } = entry;
    const rawRows = rowsBySubHead.get(subHead) ?? [];

    let cyTotal = 0;
    let pyTotal = 0;

    if (subHead === 'Capital Account') {
      cyTotal = capitalAccountCY;
      pyTotal = capitalAccountPY;
    } else if (subHead === 'Reserves & Surplus') {
      cyTotal = reservesCY;
      pyTotal = reservesPY;
    } else {
      const s = sumSubHead(head, subHead);
      cyTotal = s.cy;
      pyTotal = s.py;
    }

    const hasNonZeroRow = rawRows.some(
      (r) => Math.abs(r.closingBalance) >= 0.01 || Math.abs(r.prevYearClosing) >= 0.01
    );

    if (Math.abs(cyTotal) < 0.01 && Math.abs(pyTotal) < 0.01 && !hasNonZeroRow) {
      continue;
    }

    const noteNumber = nextNoteNo++;
    noteNumberBySubHead[subHead] = noteNumber;

    const isPPE = subHead === 'Property, Plant & Equipment (PPE)';
    const items: NoteDetail['items'] = rawRows.map((r) => {
      const cyAmt = normalizeByHead(head, r.closingBalance);
      const pyAmt = normalizeByHead(head, r.prevYearClosing);
      const isContra =
        (isPPE && (r.closingBalance < 0 || r.ledgerName.toLowerCase().includes('depreciation'))) ||
        (subHead === 'Capital Account' && isDrawingRow(r));
      return {
        id: r.id,
        ledgerName: r.ledgerName,
        tallyGroup: r.tallyGroup,
        cyAmount: cyAmt,
        pyAmount: pyAmt,
        isContra,
      };
    });

    // Add Profit Transfer line item inside Capital Account (NCE/LLP) or Reserves & Surplus (Company)
    if (!isCompany && subHead === 'Capital Account' && (Math.abs(netProfitCY) >= 0.01 || Math.abs(netProfitPY) >= 0.01)) {
      items.push({
        id: 'auto-profit-transfer-cap',
        ledgerName: 'Add: Net Profit Transferred from Statement of P&L',
        tallyGroup: 'Profit Appropriation',
        cyAmount: netProfitCY,
        pyAmount: netProfitPY,
      });
    } else if (isCompany && subHead === 'Reserves & Surplus' && (Math.abs(netProfitCY) >= 0.01 || Math.abs(netProfitPY) >= 0.01)) {
      items.push({
        id: 'auto-profit-transfer-res',
        ledgerName: 'Surplus — Profit for the Year (from Statement of P&L)',
        tallyGroup: 'Profit Appropriation',
        cyAmount: netProfitCY,
        pyAmount: netProfitPY,
      });
    }

    let ppeGrossCY: number | undefined;
    let ppeGrossPY: number | undefined;
    let ppeAccumDepCY: number | undefined;
    let ppeAccumDepPY: number | undefined;

    if (isPPE) {
      ppeGrossCY = items
        .filter((i) => !i.isContra)
        .reduce((s, i) => s + i.cyAmount, 0);
      ppeGrossPY = items
        .filter((i) => !i.isContra)
        .reduce((s, i) => s + i.pyAmount, 0);
      ppeAccumDepCY = items
        .filter((i) => i.isContra)
        .reduce((s, i) => s + i.cyAmount, 0);
      ppeAccumDepPY = items
        .filter((i) => i.isContra)
        .reduce((s, i) => s + i.pyAmount, 0);
    }

    const title =
      subHead === 'Capital Account'
        ? balanceSheet.capitalLabel
        : subHead;

    notes.push({
      noteNumber,
      head,
      subHead,
      title,
      cyTotal,
      pyTotal,
      items,
      isPPE,
      ppeGrossCY,
      ppeGrossPY,
      ppeAccumDepCY,
      ppeAccumDepPY,
    });
  }

  // 4. Cash Flow Statement (Indirect Method)
  // Identify Interest Income inside Other Income so Operating/Investing reflect AS-3 cleanly
  const interestIncomeLedgers = otherInc.list.filter((r) =>
    r.ledgerName.toLowerCase().includes('interest')
  );
  const interestIncomeCY = interestIncomeLedgers.reduce(
    (s, r) => s + normalizeByHead('Income', r.closingBalance),
    0
  );

  const depAdjustment = depExp.cy;
  const financeCostAdjustment = finCost.cy;
  const interestIncomeAdjustment = -interestIncomeCY;

  const operatingProfitBeforeWC =
    pbtCY + depAdjustment + financeCostAdjustment + interestIncomeAdjustment;

  const changeInInventories = -(inv.cy - inv.py);
  const changeInReceivables = -(rec.cy - rec.py);
  const changeInSTLoansAdv = -(stla.cy - stla.py);
  const changeInOtherCurrentAssets = -(oca.cy - oca.py);
  const changeInTradePayables = tp.cy - tp.py;
  const changeInOtherCurrentLiab = ocl.cy - ocl.py;
  const changeInShortTermProvisions = stp.cy - stp.py;
  const changeInDTL = dtl.cy - dtl.py;

  const cashGeneratedFromOps =
    operatingProfitBeforeWC +
    changeInInventories +
    changeInReceivables +
    changeInSTLoansAdv +
    changeInOtherCurrentAssets +
    changeInTradePayables +
    changeInOtherCurrentLiab +
    changeInShortTermProvisions +
    changeInDTL;

  const taxesPaid = -taxExp.cy;
  const netCashOperating = cashGeneratedFromOps + taxesPaid;

  // Investing
  // Net PPE_CY - Net PPE_PY = Capex - Dep_CY => Capex = (PPE_CY - PPE_PY) + Dep_CY
  const purchaseOfPPE = -((ppe.cy - ppe.py) + depAdjustment);
  const changeInNonCurrentInv = -(nci.cy - nci.py);
  const changeInLTLoansAdv = -(ltla.cy - ltla.py);
  const interestReceived = interestIncomeCY;
  const netCashInvesting =
    purchaseOfPPE + changeInNonCurrentInv + changeInLTLoansAdv + interestReceived;

  // Financing
  const changeInLongTermBorrowings = ltb.cy - ltb.py;
  const changeInShortTermBorrowings = stb.cy - stb.py;
  // Equity change excluding CY Net Profit = (Capital_CY_before_profit + Reserves_CY) - (Total_Equity_PY)
  const equityLedgersCY = capRaw.cy + resRaw.cy;
  const capitalAndDrawingsMovement = equityLedgersCY - totalEquityPY;
  const financeCostPaid = -financeCostAdjustment;
  const netCashFinancing =
    changeInLongTermBorrowings +
    changeInShortTermBorrowings +
    capitalAndDrawingsMovement +
    financeCostPaid;

  const netIncreaseInCash = netCashOperating + netCashInvesting + netCashFinancing;
  const openingCash = cash.py;
  const closingCashComputed = openingCash + netIncreaseInCash;
  const closingCashActual = cash.cy;

  const cashFlow: CashFlowData = {
    pbtCY,
    depAdjustment,
    financeCostAdjustment,
    interestIncomeAdjustment,
    operatingProfitBeforeWC,
    changeInInventories,
    changeInReceivables,
    changeInSTLoansAdv,
    changeInOtherCurrentAssets,
    changeInTradePayables,
    changeInOtherCurrentLiab,
    changeInShortTermProvisions,
    changeInDTL,
    cashGeneratedFromOps,
    taxesPaid,
    netCashOperating,
    purchaseOfPPE,
    changeInNonCurrentInv,
    changeInLTLoansAdv,
    interestReceived,
    netCashInvesting,
    changeInLongTermBorrowings,
    changeInShortTermBorrowings,
    capitalAndDrawingsMovement,
    financeCostPaid,
    netCashFinancing,
    netIncreaseInCash,
    openingCash,
    closingCashComputed,
    closingCashActual,
    reconciled: Math.abs(closingCashComputed - closingCashActual) < 0.5,
  };

  // 5. Trial Balance Totals & Audit Check Sheet
  let cyOpeningDr = 0;
  let cyOpeningCr = 0;
  let cyDebitTotal = 0;
  let cyCreditTotal = 0;
  let cyClosingDr = 0;
  let cyClosingCr = 0;
  let pyClosingDr = 0;
  let pyClosingCr = 0;
  let unmappedCount = 0;
  let hasAnyPYData = false;

  for (const r of rawInputRows) {
    if (r.openingBalance > 0) cyOpeningDr += r.openingBalance;
    else cyOpeningCr += Math.abs(r.openingBalance);

    cyDebitTotal += r.debit;
    cyCreditTotal += r.credit;

    if (r.closingBalance > 0) cyClosingDr += r.closingBalance;
    else cyClosingCr += Math.abs(r.closingBalance);

    if (r.prevYearClosing > 0) pyClosingDr += r.prevYearClosing;
    else pyClosingCr += Math.abs(r.prevYearClosing);

    if (Math.abs(r.prevYearClosing) > 0.01) hasAnyPYData = true;
    if (!r.head || !r.subHead || r.mappingStatus === 'Unmapped') {
      unmappedCount++;
    }
  }

  const cyClosingNetDiff = cyClosingDr - cyClosingCr;
  const pyClosingNetDiff = pyClosingDr - pyClosingCr;

  const cashBankRows = rows.filter((r) => r.subHead === 'Cash & Cash Equivalents');
  const negativeCashRows = cashBankRows.filter(
    (r) => r.closingBalance < -0.01 || r.prevYearClosing < -0.01
  );

  const auditChecks: AuditCheckItem[] = [
    {
      id: 'tb-balance',
      title: '1. Trial Balance Debit = Credit',
      status:
        Math.abs(cyClosingNetDiff) < 0.5 && (!hasAnyPYData || Math.abs(pyClosingNetDiff) < 0.5)
          ? 'PASS'
          : 'FAIL',
      summary:
        Math.abs(cyClosingNetDiff) < 0.5
          ? `Tallied at ₹${new Intl.NumberFormat('en-IN').format(Math.round(cyClosingDr))}`
          : `Difference of ₹${new Intl.NumberFormat('en-IN').format(Math.round(Math.abs(cyClosingNetDiff)))}`,
      detail:
        Math.abs(cyClosingNetDiff) < 0.5 && (!hasAnyPYData || Math.abs(pyClosingNetDiff) < 0.5)
          ? hasAnyPYData
            ? `Both ${config.currentFy} (Dr/Cr ₹${new Intl.NumberFormat('en-IN').format(Math.round(cyClosingDr))}) and ${config.previousFy} (Dr/Cr ₹${new Intl.NumberFormat('en-IN').format(Math.round(pyClosingDr))}) Trial Balances agree.`
            : `${config.currentFy} Trial Balance Dr/Cr agrees at ₹${new Intl.NumberFormat('en-IN').format(Math.round(cyClosingDr))}.`
          : `Trial Balance has a closing imbalance (${config.currentFy}: ₹${Math.round(cyClosingNetDiff)}, ${config.previousFy}: ₹${Math.round(pyClosingNetDiff)}).`,
    },
    {
      id: 'unmapped-ledgers',
      title: '2. Unmapped Ledgers Count',
      status: unmappedCount === 0 ? 'PASS' : 'FAIL',
      summary:
        unmappedCount === 0
          ? '0 Unmapped Ledgers'
          : `${unmappedCount} Ledger${unmappedCount > 1 ? 's' : ''} Pending`,
      detail:
        unmappedCount === 0
          ? `All ${rows.length} ledgers are mapped to Schedule III / ICAI NCE Heads & Sub-Heads.`
          : `${unmappedCount} ledger(s) still require Head & Sub-Head mapping in Tab 1 before finalising statements.`,
    },
    {
      id: 'bs-tally',
      title: '3. Balance Sheet Assets = Liabilities',
      status: isTallied ? 'PASS' : 'FAIL',
      summary: isTallied
        ? 'Tallied (₹0 Difference)'
        : `CY Diff: ₹${new Intl.NumberFormat('en-IN').format(Math.round(Math.abs(differenceCY)))}`,
      detail: isTallied
        ? `Total Assets equal Total Equity & Liabilities for both ${config.currentFy} and ${config.previousFy} after Profit transfer.`
        : `Balance Sheet is out of balance by ₹${new Intl.NumberFormat('en-IN').format(Math.round(differenceCY))} (${config.currentFy}). Map all pending ledgers or verify TB signs.`,
    },
    {
      id: 'cash-negative',
      title: '4. Negative Cash / Bank Balance',
      status: negativeCashRows.length === 0 ? 'PASS' : 'WARN',
      summary:
        negativeCashRows.length === 0
          ? 'All Cash & Bank Positive'
          : `${negativeCashRows.length} Overdrawn / Negative`,
      detail:
        negativeCashRows.length === 0
          ? `All ${cashBankRows.length} Cash & Bank ledgers carry healthy Debit balances.`
          : `Negative (Credit) balance detected in: ${negativeCashRows.map((r) => r.ledgerName).join(', ')}. Consider reclassifying Bank OD under Short-Term Borrowings.`,
    },
    {
      id: 'py-completeness',
      title: '5. Previous Year Comparative Data',
      status:
        hasAnyPYData && Math.abs(pyClosingNetDiff) < 0.5
          ? 'PASS'
          : hasAnyPYData
          ? 'WARN'
          : 'FAIL',
      summary:
        hasAnyPYData && Math.abs(pyClosingNetDiff) < 0.5
          ? `${config.previousFy} Complete & Tallied`
          : hasAnyPYData
          ? `${config.previousFy} Imbalanced`
          : 'Missing Comparative Figures',
      detail:
        hasAnyPYData && Math.abs(pyClosingNetDiff) < 0.5
          ? `Previous year (${config.previousFy}) comparative figures are complete and balanced across all active ledgers.`
          : hasAnyPYData
          ? `Previous year (${config.previousFy}) closing balances do not net to zero.`
          : 'No previous year comparative balances found. Schedule III / ICAI NCE mandates comparative figures unless first year of operations.',
    },
  ];

  return {
    pnl,
    balanceSheet,
    cashFlow,
    notes,
    noteNumberBySubHead,
    capitalMovement,
    auditChecks,
    faSummary,
    taxResult,
    tbTotals: {
      cyOpeningDr,
      cyOpeningCr,
      cyDebitTotal,
      cyCreditTotal,
      cyClosingDr,
      cyClosingCr,
      cyClosingNetDiff,
      pyClosingDr,
      pyClosingCr,
      pyClosingNetDiff,
      unmappedCount,
    },
  };
}
