import ExcelJS from 'exceljs';
import {
  ConsolidationEliminationRecord,
  EntityConfig,
  SubHeadType,
  TrialBalanceRow,
  TrialBalanceVersionSummary,
} from '../types/accounting';
import { FinancialStatementsBundle } from './financialEngine';
import { ConsolidationSummary } from './consolidationEngine';
import { ItrScheduleBundle } from './itrEngine';
import { getDivisor, getUnitLabel } from './formatters';

const INR_NUM_FMT = '#,##,##0.00;(#,##,##0.00);"-"';

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF1F5F9' },
  };
  row.border = {
    top: { style: 'thin', color: { argb: 'FF94A3B8' } },
    bottom: { style: 'thin', color: { argb: 'FF334155' } },
  };
}

function styleTotalRow(row: ExcelJS.Row, bgHex = 'FFE2E8F0') {
  row.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: bgHex },
  };
  row.border = {
    top: { style: 'thin', color: { argb: 'FF334155' } },
    bottom: { style: 'double', color: { argb: 'FF0F172A' } },
  };
}

function configurePrintSetup(ws: ExcelJS.Worksheet) {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.5,
      right: 0.5,
      top: 0.6,
      bottom: 0.6,
      header: 0.3,
      footer: 0.3,
    },
  };
}

export async function exportCompleteWorkbook(
  config: EntityConfig,
  rows: TrialBalanceRow[],
  bundle: FinancialStatementsBundle,
  activeVersion: TrialBalanceVersionSummary | null,
  extras?: {
    itr?: ItrScheduleBundle;
    consolidation?: {
      summary: ConsolidationSummary;
      eliminations: ConsolidationEliminationRecord[];
    };
  }
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LedgerFlow CA';
  wb.created = new Date();

  const divisor = getDivisor(config.roundingUnit);
  const scale = (n: number) => Number((n / divisor).toFixed(2));
  const unitLabel = getUnitLabel(config.roundingUnit);
  const { balanceSheet: bs, pnl, notes, auditChecks } = bundle;

  // Create sheets in logical reading order
  const wsSummary = wb.addWorksheet('Summary');
  const wsBS = wb.addWorksheet('Balance Sheet');
  const wsPnL = wb.addWorksheet('Profit & Loss');
  const wsNotes = wb.addWorksheet('Notes to Accounts');
  const wsTB = wb.addWorksheet('Mapped TB');

  // =========================================================================
  // 1. NOTES TO ACCOUNTS (Build P&L Notes first or track Profit cell cleanly)
  // To avoid circular Excel formulas:
  // - Non-Equity Notes write raw scaled ledger values + =SUM(...)
  // - P&L sheet references Income & Expense Notes -> computes Net Profit via =C{PBT}-C{Tax}
  // - Equity Notes (Capital / Reserves) write Profit Transfer row as ='Profit & Loss'!C{netProfitRow}
  // =========================================================================
  wsNotes.columns = [
    { width: 46 },
    { width: 24 },
    { width: 18 },
    { width: 18 },
  ];

  wsNotes.addRow([config.clientName]).font = { bold: true, size: 14 };
  wsNotes.addRow([
    `Notes Forming Part of Financial Statements (${config.currentFy})`,
    '',
    unitLabel,
  ]).font = { italic: true, size: 10, color: { argb: 'FF475569' } };
  wsNotes.addRow([]);

  const noteTotalRowBySubHead = new Map<SubHeadType, number>();
  const nonEquityNotes = notes.filter(
    (n) => n.head !== "Owners' Funds / Equity"
  );
  const equityNotes = notes.filter((n) => n.head === "Owners' Funds / Equity");

  const writeNoteBlock = (
    note: (typeof notes)[number],
    profitTransferCell?: { cyRef: string; pyRef: string }
  ) => {
    const titleRow = wsNotes.addRow([
      `Note ${note.noteNumber}: ${note.title}`,
      note.head,
    ]);
    titleRow.font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };

    const hdr = wsNotes.addRow([
      'Ledger / Particulars',
      'Tally Group',
      config.currentFy,
      config.previousFy,
    ]);
    styleHeaderRow(hdr);

    const startRow = wsNotes.rowCount + 1;
    for (const item of note.items) {
      const isProfitTransfer =
        item.id === 'auto-profit-transfer-cap' ||
        item.id === 'auto-profit-transfer-res';

      if (isProfitTransfer && profitTransferCell) {
        const r = wsNotes.addRow([
          item.ledgerName,
          item.tallyGroup,
          { formula: profitTransferCell.cyRef, result: scale(item.cyAmount) },
          { formula: profitTransferCell.pyRef, result: scale(item.pyAmount) },
        ]);
        r.getCell(3).numFmt = INR_NUM_FMT;
        r.getCell(4).numFmt = INR_NUM_FMT;
      } else {
        const r = wsNotes.addRow([
          item.ledgerName,
          item.tallyGroup || '—',
          scale(item.cyAmount),
          scale(item.pyAmount),
        ]);
        r.getCell(3).numFmt = INR_NUM_FMT;
        r.getCell(4).numFmt = INR_NUM_FMT;
      }
    }
    const endRow = wsNotes.rowCount;

    const totalRow = wsNotes.addRow([
      `Total — Note ${note.noteNumber}`,
      '',
      startRow <= endRow
        ? { formula: `SUM(C${startRow}:C${endRow})`, result: scale(note.cyTotal) }
        : 0,
      startRow <= endRow
        ? { formula: `SUM(D${startRow}:D${endRow})`, result: scale(note.pyTotal) }
        : 0,
    ]);
    styleTotalRow(totalRow);
    totalRow.getCell(3).numFmt = INR_NUM_FMT;
    totalRow.getCell(4).numFmt = INR_NUM_FMT;

    noteTotalRowBySubHead.set(note.subHead, totalRow.number);
    wsNotes.addRow([]);
  };

  // Write all Non-Equity Notes first so P&L can reference them cleanly
  for (const note of nonEquityNotes) {
    writeNoteBlock(note);
  }

  // =========================================================================
  // 2. STATEMENT OF PROFIT & LOSS (Formula-driven from Notes)
  // =========================================================================
  wsPnL.columns = [
    { width: 48 },
    { width: 12 },
    { width: 20 },
    { width: 20 },
  ];
  wsPnL.addRow([config.clientName]).font = { bold: true, size: 14 };
  wsPnL.addRow([
    `Statement of Profit and Loss for the year ended 31st March (${config.currentFy})`,
    '',
    '',
    unitLabel,
  ]).font = { italic: true, size: 10, color: { argb: 'FF475569' } };
  wsPnL.addRow([]);

  const pnlHdr = wsPnL.addRow([
    'Particulars',
    'Note No.',
    config.currentFy,
    config.previousFy,
  ]);
  styleHeaderRow(pnlHdr);

  const noteFormulaOrZero = (
    subHead: SubHeadType,
    fallbackVal: number,
    col: 'C' | 'D'
  ) => {
    const rNo = noteTotalRowBySubHead.get(subHead);
    if (!rNo) return 0;
    return { formula: `'Notes to Accounts'!${col}${rNo}`, result: scale(fallbackVal) };
  };

  const noteNumDisplay = (subHead: SubHeadType) =>
    bundle.noteNumberBySubHead[subHead] ?? '';

  const addPnlLine = (
    label: string,
    subHead: SubHeadType,
    cyVal: number,
    pyVal: number
  ) => {
    const r = wsPnL.addRow([
      label,
      noteNumDisplay(subHead),
      noteFormulaOrZero(subHead, cyVal, 'C'),
      noteFormulaOrZero(subHead, pyVal, 'D'),
    ]);
    r.getCell(2).alignment = { horizontal: 'center' };
    r.getCell(3).numFmt = INR_NUM_FMT;
    r.getCell(4).numFmt = INR_NUM_FMT;
    return r.number;
  };

  const revOpsRow = addPnlLine(
    'I. Revenue from Operations',
    'Revenue from Operations',
    pnl.revenueFromOpsCY,
    pnl.revenueFromOpsPY
  );
  const otherIncRow = addPnlLine(
    'II. Other Income',
    'Other Income',
    pnl.otherIncomeCY,
    pnl.otherIncomePY
  );
  const totalIncomeRow = wsPnL.addRow([
    'III. Total Income (I + II)',
    '',
    { formula: `SUM(C${revOpsRow}:C${otherIncRow})`, result: scale(pnl.totalIncomeCY) },
    { formula: `SUM(D${revOpsRow}:D${otherIncRow})`, result: scale(pnl.totalIncomePY) },
  ]);
  styleTotalRow(totalIncomeRow, 'FFF1F5F9');
  totalIncomeRow.getCell(3).numFmt = INR_NUM_FMT;
  totalIncomeRow.getCell(4).numFmt = INR_NUM_FMT;

  wsPnL.addRow(['IV. Expenses:']).font = { bold: true };
  const expStartRow =
    addPnlLine(
      '   Cost of Materials / Purchases',
      'Cost of Materials / Purchases',
      pnl.costOfMaterialsCY,
      pnl.costOfMaterialsPY
    );
  addPnlLine(
    '   Changes in Inventories',
    'Changes in Inventories',
    pnl.changesInInventoriesCY,
    pnl.changesInInventoriesPY
  );
  addPnlLine(
    '   Employee Benefit Expenses',
    'Employee Benefit Expenses',
    pnl.employeeBenefitCY,
    pnl.employeeBenefitPY
  );
  addPnlLine(
    '   Finance Costs',
    'Finance Costs',
    pnl.financeCostsCY,
    pnl.financeCostsPY
  );
  addPnlLine(
    '   Depreciation & Amortisation',
    'Depreciation & Amortisation',
    pnl.depreciationCY,
    pnl.depreciationPY
  );
  const expEndRow = addPnlLine(
    '   Other Expenses',
    'Other Expenses',
    pnl.otherExpensesCY,
    pnl.otherExpensesPY
  );

  const totalExpRow = wsPnL.addRow([
    'Total Expenses (IV)',
    '',
    {
      formula: `SUM(C${expStartRow}:C${expEndRow})`,
      result: scale(pnl.totalExpensesBeforeTaxCY),
    },
    {
      formula: `SUM(D${expStartRow}:D${expEndRow})`,
      result: scale(pnl.totalExpensesBeforeTaxPY),
    },
  ]);
  styleTotalRow(totalExpRow, 'FFF1F5F9');
  totalExpRow.getCell(3).numFmt = INR_NUM_FMT;
  totalExpRow.getCell(4).numFmt = INR_NUM_FMT;

  const pbtRow = wsPnL.addRow([
    'V. Profit Before Tax (III - IV)',
    '',
    {
      formula: `C${totalIncomeRow.number}-C${totalExpRow.number}`,
      result: scale(pnl.pbtCY),
    },
    {
      formula: `D${totalIncomeRow.number}-D${totalExpRow.number}`,
      result: scale(pnl.pbtPY),
    },
  ]);
  pbtRow.font = { bold: true };
  pbtRow.getCell(3).numFmt = INR_NUM_FMT;
  pbtRow.getCell(4).numFmt = INR_NUM_FMT;

  const taxRow = addPnlLine(
    'VI. Tax Expense',
    'Tax Expense',
    pnl.taxExpenseCY,
    pnl.taxExpensePY
  );

  const netProfitRow = wsPnL.addRow([
    'VII. Profit / (Loss) for the Year (V - VI)',
    '',
    {
      formula: `C${pbtRow.number}-C${taxRow}`,
      result: scale(pnl.netProfitCY),
    },
    {
      formula: `D${pbtRow.number}-D${taxRow}`,
      result: scale(pnl.netProfitPY),
    },
  ]);
  styleTotalRow(netProfitRow, 'FFD1FAE5');
  netProfitRow.getCell(3).numFmt = INR_NUM_FMT;
  netProfitRow.getCell(4).numFmt = INR_NUM_FMT;

  // Now write Equity Notes in wsNotes linking Net Profit directly from wsPnL!
  const pnlRef = {
    cyRef: `'Profit & Loss'!C${netProfitRow.number}`,
    pyRef: `'Profit & Loss'!D${netProfitRow.number}`,
  };
  for (const note of equityNotes) {
    writeNoteBlock(note, pnlRef);
  }

  // =========================================================================
  // 3. BALANCE SHEET (Formula-driven from Notes)
  // =========================================================================
  wsBS.columns = [
    { width: 48 },
    { width: 12 },
    { width: 20 },
    { width: 20 },
  ];
  wsBS.addRow([config.clientName]).font = { bold: true, size: 14 };
  wsBS.addRow([
    `Balance Sheet as at 31st March (${config.currentFy})`,
    '',
    '',
    unitLabel,
  ]).font = { italic: true, size: 10, color: { argb: 'FF475569' } };
  wsBS.addRow([]);

  const bsHdr = wsBS.addRow([
    'Particulars',
    'Note No.',
    config.currentFy,
    config.previousFy,
  ]);
  styleHeaderRow(bsHdr);

  const addBsLine = (
    label: string,
    subHead: SubHeadType,
    cyVal: number,
    pyVal: number
  ) => {
    const r = wsBS.addRow([
      label,
      noteNumDisplay(subHead),
      noteFormulaOrZero(subHead, cyVal, 'C'),
      noteFormulaOrZero(subHead, pyVal, 'D'),
    ]);
    r.getCell(2).alignment = { horizontal: 'center' };
    r.getCell(3).numFmt = INR_NUM_FMT;
    r.getCell(4).numFmt = INR_NUM_FMT;
    return r.number;
  };

  wsBS.addRow(['I. EQUITY AND LIABILITIES']).font = { bold: true, size: 11 };
  wsBS.addRow([`1. ${bs.equitySectionTitle}`]).font = { bold: true };
  const eq1 = addBsLine(
    `   (a) ${bs.capitalLabel}`,
    'Capital Account',
    bs.capitalAccountCY,
    bs.capitalAccountPY
  );
  const eq2 = addBsLine(
    '   (b) Reserves and Surplus',
    'Reserves & Surplus',
    bs.reservesCY,
    bs.reservesPY
  );
  const subEq = wsBS.addRow([
    `   Sub-total — ${bs.equitySectionTitle}`,
    '',
    { formula: `SUM(C${eq1}:C${eq2})`, result: scale(bs.totalEquityCY) },
    { formula: `SUM(D${eq1}:D${eq2})`, result: scale(bs.totalEquityPY) },
  ]);
  subEq.font = { bold: true };
  subEq.getCell(3).numFmt = INR_NUM_FMT;
  subEq.getCell(4).numFmt = INR_NUM_FMT;

  wsBS.addRow(['2. Non-Current Liabilities']).font = { bold: true };
  const ncl1 = addBsLine(
    '   (a) Long-Term Borrowings',
    'Long-Term Borrowings',
    bs.longTermBorrowingsCY,
    bs.longTermBorrowingsPY
  );
  const ncl2 = addBsLine(
    '   (b) Deferred Tax Liabilities',
    'Deferred Tax Liabilities',
    bs.deferredTaxLiabCY,
    bs.deferredTaxLiabPY
  );
  const subNcl = wsBS.addRow([
    '   Sub-total — Non-Current Liabilities',
    '',
    { formula: `SUM(C${ncl1}:C${ncl2})`, result: scale(bs.totalNonCurrentLiabCY) },
    { formula: `SUM(D${ncl1}:D${ncl2})`, result: scale(bs.totalNonCurrentLiabPY) },
  ]);
  subNcl.font = { bold: true };
  subNcl.getCell(3).numFmt = INR_NUM_FMT;
  subNcl.getCell(4).numFmt = INR_NUM_FMT;

  wsBS.addRow(['3. Current Liabilities']).font = { bold: true };
  const cl1 = addBsLine(
    '   (a) Short-Term Borrowings',
    'Short-Term Borrowings',
    bs.shortTermBorrowingsCY,
    bs.shortTermBorrowingsPY
  );
  addBsLine(
    '   (b) Trade Payables (MSME / Others)',
    'Trade Payables (MSME / Others)',
    bs.tradePayablesCY,
    bs.tradePayablesPY
  );
  addBsLine(
    '   (c) Other Current Liabilities',
    'Other Current Liabilities',
    bs.otherCurrentLiabCY,
    bs.otherCurrentLiabPY
  );
  const cl4 = addBsLine(
    '   (d) Short-Term Provisions',
    'Short-Term Provisions',
    bs.shortTermProvisionsCY,
    bs.shortTermProvisionsPY
  );
  const subCl = wsBS.addRow([
    '   Sub-total — Current Liabilities',
    '',
    { formula: `SUM(C${cl1}:C${cl4})`, result: scale(bs.totalCurrentLiabCY) },
    { formula: `SUM(D${cl1}:D${cl4})`, result: scale(bs.totalCurrentLiabPY) },
  ]);
  subCl.font = { bold: true };
  subCl.getCell(3).numFmt = INR_NUM_FMT;
  subCl.getCell(4).numFmt = INR_NUM_FMT;

  const totalLiabEqRow = wsBS.addRow([
    'TOTAL EQUITY AND LIABILITIES',
    '',
    {
      formula: `C${subEq.number}+C${subNcl.number}+C${subCl.number}`,
      result: scale(bs.totalEquityAndLiabilitiesCY),
    },
    {
      formula: `D${subEq.number}+D${subNcl.number}+D${subCl.number}`,
      result: scale(bs.totalEquityAndLiabilitiesPY),
    },
  ]);
  styleTotalRow(totalLiabEqRow);
  totalLiabEqRow.getCell(3).numFmt = INR_NUM_FMT;
  totalLiabEqRow.getCell(4).numFmt = INR_NUM_FMT;

  wsBS.addRow([]);
  wsBS.addRow(['II. ASSETS']).font = { bold: true, size: 11 };
  wsBS.addRow(['1. Non-Current Assets']).font = { bold: true };
  const nca1 = addBsLine(
    '   (a) Property, Plant & Equipment (Net)',
    'Property, Plant & Equipment (PPE)',
    bs.ppeCY,
    bs.ppePY
  );
  addBsLine(
    '   (b) Non-Current Investments',
    'Non-Current Investments',
    bs.nonCurrentInvestmentsCY,
    bs.nonCurrentInvestmentsPY
  );
  const nca3 = addBsLine(
    '   (c) Long-Term Loans & Advances',
    'Long-Term Loans & Advances',
    bs.longTermLoansAdvCY,
    bs.longTermLoansAdvPY
  );
  const subNca = wsBS.addRow([
    '   Sub-total — Non-Current Assets',
    '',
    { formula: `SUM(C${nca1}:C${nca3})`, result: scale(bs.totalNonCurrentAssetsCY) },
    { formula: `SUM(D${nca1}:D${nca3})`, result: scale(bs.totalNonCurrentAssetsPY) },
  ]);
  subNca.font = { bold: true };
  subNca.getCell(3).numFmt = INR_NUM_FMT;
  subNca.getCell(4).numFmt = INR_NUM_FMT;

  wsBS.addRow(['2. Current Assets']).font = { bold: true };
  const ca1 = addBsLine('   (a) Inventories', 'Inventories', bs.inventoriesCY, bs.inventoriesPY);
  addBsLine(
    '   (b) Trade Receivables',
    'Trade Receivables',
    bs.tradeReceivablesCY,
    bs.tradeReceivablesPY
  );
  addBsLine(
    '   (c) Cash and Cash Equivalents',
    'Cash & Cash Equivalents',
    bs.cashAndBankCY,
    bs.cashAndBankPY
  );
  addBsLine(
    '   (d) Short-Term Loans & Advances',
    'Short-Term Loans & Advances',
    bs.shortTermLoansAdvCY,
    bs.shortTermLoansAdvPY
  );
  const ca5 = addBsLine(
    '   (e) Other Current Assets',
    'Other Current Assets',
    bs.otherCurrentAssetsCY,
    bs.otherCurrentAssetsPY
  );
  const subCa = wsBS.addRow([
    '   Sub-total — Current Assets',
    '',
    { formula: `SUM(C${ca1}:C${ca5})`, result: scale(bs.totalCurrentAssetsCY) },
    { formula: `SUM(D${ca1}:D${ca5})`, result: scale(bs.totalCurrentAssetsPY) },
  ]);
  subCa.font = { bold: true };
  subCa.getCell(3).numFmt = INR_NUM_FMT;
  subCa.getCell(4).numFmt = INR_NUM_FMT;

  const totalAssetsRow = wsBS.addRow([
    'TOTAL ASSETS',
    '',
    {
      formula: `C${subNca.number}+C${subCa.number}`,
      result: scale(bs.totalAssetsCY),
    },
    {
      formula: `D${subNca.number}+D${subCa.number}`,
      result: scale(bs.totalAssetsPY),
    },
  ]);
  styleTotalRow(totalAssetsRow);
  totalAssetsRow.getCell(3).numFmt = INR_NUM_FMT;
  totalAssetsRow.getCell(4).numFmt = INR_NUM_FMT;

  const diffRow = wsBS.addRow([
    'Check: Difference (Assets - Equity & Liabilities)',
    '',
    {
      formula: `C${totalAssetsRow.number}-C${totalLiabEqRow.number}`,
      result: scale(bs.differenceCY),
    },
    {
      formula: `D${totalAssetsRow.number}-D${totalLiabEqRow.number}`,
      result: scale(bs.differencePY),
    },
  ]);
  diffRow.font = { italic: true, size: 10 };
  diffRow.getCell(3).numFmt = INR_NUM_FMT;
  diffRow.getCell(4).numFmt = INR_NUM_FMT;

  // =========================================================================
  // 4. MAPPED TB
  // =========================================================================
  wsTB.columns = [
    { width: 32 },
    { width: 22 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 24 },
    { width: 28 },
    { width: 14 },
  ];
  const tbHdr = wsTB.addRow([
    'Ledger Name',
    'Tally Group',
    'Opening (Signed)',
    'Period Debit',
    'Period Credit',
    'Closing Dr',
    'Closing Cr',
    'Mapped Head',
    'Mapped Sub-Head',
    'Confidence',
  ]);
  styleHeaderRow(tbHdr);

  const tbStart = wsTB.rowCount + 1;
  for (const r of rows) {
    const clDr = r.closingBalance > 0 ? r.closingBalance : 0;
    const clCr = r.closingBalance < 0 ? Math.abs(r.closingBalance) : 0;
    const tr = wsTB.addRow([
      r.ledgerName,
      r.tallyGroup || '—',
      r.openingBalance,
      r.debit,
      r.credit,
      clDr,
      clCr,
      r.head || 'UNMAPPED',
      r.subHead || 'UNMAPPED',
      r.mappingStatus,
    ]);
    for (const c of [3, 4, 5, 6, 7]) {
      tr.getCell(c).numFmt = INR_NUM_FMT;
    }
  }
  const tbEnd = wsTB.rowCount;
  const tbTot = wsTB.addRow([
    'TOTALS',
    '',
    { formula: `SUM(C${tbStart}:C${tbEnd})` },
    { formula: `SUM(D${tbStart}:D${tbEnd})` },
    { formula: `SUM(E${tbStart}:E${tbEnd})` },
    { formula: `SUM(F${tbStart}:F${tbEnd})` },
    { formula: `SUM(G${tbStart}:G${tbEnd})` },
  ]);
  styleTotalRow(tbTot);
  for (const c of [3, 4, 5, 6, 7]) {
    tbTot.getCell(c).numFmt = INR_NUM_FMT;
  }

  // =========================================================================
  // 5. SUMMARY SHEET
  // =========================================================================
  wsSummary.columns = [
    { width: 38 },
    { width: 24 },
    { width: 24 },
    { width: 52 },
  ];
  wsSummary.addRow(['LedgerFlow CA — Statutory Financial Statements Workbook']).font = {
    bold: true,
    size: 14,
  };
  wsSummary.addRow(['Exported On', new Date().toLocaleString('en-IN')]);
  wsSummary.addRow([]);

  const profHdr = wsSummary.addRow(['Client Profile', 'Value']);
  styleHeaderRow(profHdr);
  wsSummary.addRow(['Client Name', config.clientName]);
  wsSummary.addRow(['PAN / CIN', config.panOrCin || '—']);
  wsSummary.addRow(['Constitution', config.entityType]);
  wsSummary.addRow(['Current FY', config.currentFy]);
  wsSummary.addRow(['Previous FY', config.previousFy]);
  wsSummary.addRow([
    'Trial Balance Version',
    activeVersion
      ? `v${activeVersion.versionNumber} (${activeVersion.sourceType})`
      : '—',
  ]);
  wsSummary.addRow(['Rounding Unit', config.roundingUnit]);
  wsSummary.addRow([]);

  const kpiHdr = wsSummary.addRow([
    'Financial Highlights (Formula Linked)',
    config.currentFy,
    config.previousFy,
  ]);
  styleHeaderRow(kpiHdr);
  const addKpi = (lbl: string, cyFormula: string, pyFormula: string, cyRes: number, pyRes: number) => {
    const r = wsSummary.addRow([
      lbl,
      { formula: cyFormula, result: scale(cyRes) },
      { formula: pyFormula, result: scale(pyRes) },
    ]);
    r.getCell(2).numFmt = INR_NUM_FMT;
    r.getCell(3).numFmt = INR_NUM_FMT;
  };
  addKpi(
    'Total Income',
    `'Profit & Loss'!C${totalIncomeRow.number}`,
    `'Profit & Loss'!D${totalIncomeRow.number}`,
    pnl.totalIncomeCY,
    pnl.totalIncomePY
  );
  addKpi(
    'Net Profit for the Year',
    `'Profit & Loss'!C${netProfitRow.number}`,
    `'Profit & Loss'!D${netProfitRow.number}`,
    pnl.netProfitCY,
    pnl.netProfitPY
  );
  addKpi(
    'Total Assets',
    `'Balance Sheet'!C${totalAssetsRow.number}`,
    `'Balance Sheet'!D${totalAssetsRow.number}`,
    bs.totalAssetsCY,
    bs.totalAssetsPY
  );
  addKpi(
    'Balance Sheet Difference',
    `'Balance Sheet'!C${diffRow.number}`,
    `'Balance Sheet'!D${diffRow.number}`,
    bs.differenceCY,
    bs.differencePY
  );

  wsSummary.addRow([]);
  const audHdr = wsSummary.addRow(['Audit Check Sheet', 'Status', 'Summary', 'Details']);
  styleHeaderRow(audHdr);
  for (const c of auditChecks) {
    wsSummary.addRow([c.title, c.status, c.summary, c.detail]);
  }

  for (const ws of [wsSummary, wsBS, wsPnL, wsNotes, wsTB]) {
    configurePrintSetup(ws);
  }

  // =========================================================================
  // 6. ITR SCHEDULES WORKSHEET (ITR-3 / ITR-5 / ITR-6)
  // =========================================================================
  if (extras?.itr) {
    const itr = extras.itr;
    const wsItr = wb.addWorksheet('ITR Schedules');
    wsItr.columns = [
      { width: 48 },
      { width: 16 },
      { width: 20 },
      { width: 20 },
    ];
    wsItr.addRow([
      `${config.clientName} — ${itr.formType} (${itr.assessmentYear})`,
    ]).font = { bold: true, size: 14 };
    wsItr.addRow([itr.formDescription, '', '', unitLabel]).font = {
      italic: true,
      size: 10,
      color: { argb: 'FF475569' },
    };
    wsItr.addRow([]);

    const writeItrSection = (
      title: string,
      items: typeof itr.manufacturingAccount
    ) => {
      const tRow = wsItr.addRow([title]);
      tRow.font = { bold: true, size: 11 };
      const hdr = wsItr.addRow([
        'ITR Schedule Line Item',
        'Schema Code',
        config.currentFy,
        config.previousFy,
      ]);
      styleHeaderRow(hdr);
      for (const item of items) {
        const r = wsItr.addRow([
          item.label,
          item.code,
          scale(item.cyAmount),
          scale(item.pyAmount),
        ]);
        r.getCell(3).numFmt = INR_NUM_FMT;
        r.getCell(4).numFmt = INR_NUM_FMT;
        if (item.isTotal) styleTotalRow(r, 'FFF1F5F9');
      }
      wsItr.addRow([]);
    };

    writeItrSection('Part A — Manufacturing Account', itr.manufacturingAccount);
    writeItrSection('Part A — Trading Account', itr.tradingAccount);
    writeItrSection('Part A — Profit & Loss Account', itr.partAPnL);
    writeItrSection('Part A — BS: Sources of Funds', itr.partABS_Sources);
    writeItrSection('Part A — BS: Application of Funds', itr.partABS_Application);

    const btr = itr.bookToTaxReconciliation;
    wsItr.addRow(['Schedule BP — Book-to-Tax Reconciliation']).font = {
      bold: true,
      size: 11,
    };
    const bpRows: [string, number][] = [
      ['Accounting Profit Before Tax', btr.accountingPbt],
      ['Add: Book Depreciation', btr.bookDepAddBack],
      ['Add: Disallowances (Sec 37 / 40(a) / 43B)', btr.disallowancesAddBack],
      ['Less: Income Tax Depreciation (Sec 32)', -btr.itDepDeduction],
      ['Computed Taxable Business Income', btr.taxableBusinessIncome],
    ];
    for (const [lbl, val] of bpRows) {
      const r = wsItr.addRow([lbl, 'SCH-BP', scale(val), '']);
      r.getCell(3).numFmt = INR_NUM_FMT;
    }
    configurePrintSetup(wsItr);
  }

  // =========================================================================
  // 7. CONSOLIDATION COLUMNAR & ELIMINATION REPORT SHEETS
  // =========================================================================
  if (extras?.consolidation && extras.consolidation.summary.parsedUnits.length > 0) {
    const { summary, eliminations } = extras.consolidation;
    const wsCons = wb.addWorksheet('Consolidation BS & PL');
    const unitNames = summary.parsedUnits.map((u) => u.unit.unitName);
    wsCons.columns = [
      { width: 38 },
      ...unitNames.map(() => ({ width: 16 })),
      { width: 18 },
      { width: 18 },
      { width: 20 },
    ];
    wsCons.addRow([
      `${config.clientName} — Columnar Consolidation (${config.currentFy})`,
    ]).font = { bold: true, size: 14 };
    wsCons.addRow([`${unitNames.length} Units • ${unitLabel}`]).font = {
      italic: true,
      size: 10,
      color: { argb: 'FF475569' },
    };
    wsCons.addRow([]);

    const consHdr = wsCons.addRow([
      'Particulars',
      ...unitNames,
      'Gross Total',
      'Eliminations',
      'Consolidated Net',
    ]);
    styleHeaderRow(consHdr);

    for (const row of summary.columnarRows) {
      const r = wsCons.addRow([
        row.label,
        ...row.unitValuesCY.map((v) => scale(v)),
        scale(row.grossCY),
        scale(row.elimCY),
        scale(row.netCY),
      ]);
      for (let c = 2; c <= unitNames.length + 4; c++) {
        r.getCell(c).numFmt = INR_NUM_FMT;
      }
      if (row.isTotal) styleTotalRow(r);
    }
    configurePrintSetup(wsCons);

    const wsElim = wb.addWorksheet('Elimination Report');
    wsElim.columns = [
      { width: 24 },
      { width: 38 },
      { width: 28 },
      { width: 28 },
      { width: 18 },
    ];
    wsElim.addRow(['Consolidation Elimination & Reconciliation Report']).font = {
      bold: true,
      size: 14,
    };
    wsElim.addRow([
      'Residual Inter-Unit Imbalance',
      '',
      '',
      '',
      scale(summary.interUnitNetImbalance),
    ]);
    wsElim.addRow([]);
    const eHdr = wsElim.addRow([
      'Type',
      'Description',
      'Dr Leg (+Dr)',
      'Cr Leg (−Cr)',
      'Amount',
    ]);
    styleHeaderRow(eHdr);
    const nameMap = new Map(summary.parsedUnits.map((u) => [u.unit.id, u.unit.unitName]));
    for (const el of eliminations) {
      const r = wsElim.addRow([
        el.eliminationType,
        el.description,
        `${nameMap.get(el.debitUnitId) ?? 'Unit'}: ${el.debitLedgerName}`,
        `${nameMap.get(el.creditUnitId) ?? 'Unit'}: ${el.creditLedgerName}`,
        scale(el.amount),
      ]);
      r.getCell(5).numFmt = INR_NUM_FMT;
    }
    configurePrintSetup(wsElim);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeClient =
    config.clientName.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') ||
    'Client';
  const safeFy = config.currentFy.replace(/[^a-z0-9-]+/gi, '');
  const verSuffix = activeVersion ? `_v${activeVersion.versionNumber}` : '';
  a.href = url;
  a.download = `${safeClient}_${safeFy}${verSuffix}_LedgerFlow_CA.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
