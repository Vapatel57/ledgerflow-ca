import {
  ConstitutionType,
  EntityConfig,
  TrialBalanceRow,
} from '../types/accounting';
import { FinancialStatementsBundle } from './financialEngine';
import { TaxComputationData } from './assetAndTaxEngine';

export type ItrFormType = 'ITR-3' | 'ITR-5' | 'ITR-6';

export interface ItrLineItem {
  code: string;
  label: string;
  cyAmount: number;
  pyAmount: number;
  isTotal?: boolean;
}

export interface ItrScheduleBundle {
  formType: ItrFormType;
  formDescription: string;
  assessmentYear: string;
  isManufacturingActive: boolean;
  manufacturingAccount: ItrLineItem[];
  costOfGoodsProducedCY: number;
  costOfGoodsProducedPY: number;
  tradingAccount: ItrLineItem[];
  grossProfitCY: number;
  grossProfitPY: number;
  partAPnL: ItrLineItem[];
  partABS_Sources: ItrLineItem[];
  partABS_Application: ItrLineItem[];
  bookToTaxReconciliation: {
    accountingPbt: number;
    bookDepAddBack: number;
    disallowancesAddBack: number;
    itDepDeduction: number;
    taxableBusinessIncome: number;
    currentTaxProvision: number;
    deferredTaxExpense: number;
  };
}

export function resolveItrFormType(constitution: ConstitutionType): {
  formType: ItrFormType;
  formDescription: string;
} {
  if (constitution === 'Private Limited Company') {
    return {
      formType: 'ITR-6',
      formDescription:
        'Companies other than companies claiming exemption under section 11',
    };
  }
  if (constitution === 'Partnership Firm' || constitution === 'LLP') {
    return {
      formType: 'ITR-5',
      formDescription:
        'Firms, LLPs, AOPs, BOIs, Artificial Juridical Persons & Business Trusts',
    };
  }
  return {
    formType: 'ITR-3',
    formDescription:
      'Individuals and HUFs having income from profits and gains of business or profession',
  };
}

export function deriveAssessmentYear(currentFy: string): string {
  const m = currentFy.match(/\d{4}/);
  const fyEnd = m ? Number(m[0]) : 2026;
  const ayStart = fyEnd;
  const ayEndShort = String((fyEnd + 1) % 100).padStart(2, '0');
  return `AY ${ayStart}-${ayEndShort}`;
}

export function computeItrSchedules(
  rows: TrialBalanceRow[],
  bundle: FinancialStatementsBundle,
  config: EntityConfig,
  _taxData: TaxComputationData
): ItrScheduleBundle {
  const { formType, formDescription } = resolveItrFormType(config.entityType);
  const assessmentYear = deriveAssessmentYear(config.currentFy);
  const { pnl, balanceSheet: bs, taxResult, faSummary } = bundle;

  // Identify Manufacturing ledgers (Raw Material, WIP, Direct Wages, Power & Fuel, Factory Overheads)
  const hasAny = (txt: string, kws: string[]) => kws.some((k) => txt.includes(k));

  let mfgOpenRawCY = 0;
  let mfgOpenRawPY = 0;
  let mfgCloseRawCY = 0;
  let mfgCloseRawPY = 0;
  let mfgPurchasesCY = 0;
  let mfgPurchasesPY = 0;
  let directWagesCY = 0;
  let directWagesPY = 0;
  let powerFuelCY = 0;
  let powerFuelPY = 0;
  let factoryOverheadsCY = 0;
  let factoryOverheadsPY = 0;

  let tradingOpenStockCY = 0;
  let tradingOpenStockPY = 0;

  for (const r of rows) {
    const ln = r.ledgerName.toLowerCase();
    const tg = r.tallyGroup.toLowerCase();
    const combined = `${ln} ${tg}`;

    if (r.subHead === 'Inventories') {
      if (hasAny(combined, ['raw material', 'wip', 'work in progress', 'consumable', 'packing'])) {
        mfgOpenRawCY += Math.max(0, r.prevYearClosing);
        mfgCloseRawCY += Math.max(0, r.closingBalance);
      } else {
        tradingOpenStockCY += Math.max(0, r.prevYearClosing);
      }
    }

    if (r.subHead === 'Cost of Materials / Purchases') {
      if (hasAny(combined, ['raw material', 'consumable', 'component', 'packing'])) {
        mfgPurchasesCY += Math.max(0, r.closingBalance);
        mfgPurchasesPY += Math.max(0, r.prevYearClosing);
      }
    }

    if (r.subHead === 'Employee Benefit Expenses') {
      if (hasAny(combined, ['wage', 'labour', 'factory', 'job work', 'worker'])) {
        directWagesCY += Math.max(0, r.closingBalance);
        directWagesPY += Math.max(0, r.prevYearClosing);
      }
    }

    if (r.subHead === 'Other Expenses' || r.subHead === 'Cost of Materials / Purchases') {
      if (hasAny(combined, ['power', 'fuel', 'electricity', 'diesel', 'coal', 'gas'])) {
        powerFuelCY += Math.max(0, r.closingBalance);
        powerFuelPY += Math.max(0, r.prevYearClosing);
      } else if (
        hasAny(combined, [
          'factory',
          'manufacturing',
          'freight inward',
          'carriage inward',
          'cartage',
          'machinery repair',
          'job work',
        ])
      ) {
        factoryOverheadsCY += Math.max(0, r.closingBalance);
        factoryOverheadsPY += Math.max(0, r.prevYearClosing);
      }
    }
  }

  // Fallback for Changes in Inventories if PY inventories were not populated on asset rows
  const totalInvCloseCY = bs.inventoriesCY;
  const totalInvClosePY = bs.inventoriesPY;
  if (tradingOpenStockCY === 0 && totalInvClosePY > 0) {
    tradingOpenStockCY = Math.max(0, totalInvClosePY - mfgOpenRawCY);
  }
  const tradingCloseStockCY = Math.max(0, totalInvCloseCY - mfgCloseRawCY);

  // Use Changes in Inventories if opening/closing weren't split cleanly
  const chgInvCY = pnl.changesInInventoriesCY; // Opening - Closing
  const derivedTradingOpenCY =
    tradingOpenStockCY > 0
      ? tradingOpenStockCY
      : Math.max(0, tradingCloseStockCY + chgInvCY);

  const isManufacturingActive =
    mfgPurchasesCY > 0 ||
    mfgOpenRawCY > 0 ||
    mfgCloseRawCY > 0 ||
    directWagesCY > 0 ||
    powerFuelCY > 0 ||
    factoryOverheadsCY > 0;

  // Compute Cost of Goods Produced (only costs actually extracted from TB)
  const costOfGoodsProducedCY = Math.max(
    0,
    mfgOpenRawCY +
      mfgPurchasesCY +
      directWagesCY +
      powerFuelCY +
      factoryOverheadsCY -
      mfgCloseRawCY
  );
  const costOfGoodsProducedPY = Math.max(
    0,
    mfgOpenRawPY +
      mfgPurchasesPY +
      directWagesPY +
      powerFuelPY +
      factoryOverheadsPY -
      mfgCloseRawPY
  );

  const manufacturingAccount: ItrLineItem[] = [
    {
      code: 'MFG-1',
      label: 'Opening Stock (Raw Material, WIP & Consumables)',
      cyAmount: mfgOpenRawCY,
      pyAmount: mfgOpenRawPY,
    },
    {
      code: 'MFG-2',
      label: 'Purchases of Raw Materials & Components',
      cyAmount: mfgPurchasesCY,
      pyAmount: mfgPurchasesPY,
    },
    {
      code: 'MFG-3',
      label: 'Direct Wages & Factory Labour',
      cyAmount: directWagesCY,
      pyAmount: directWagesPY,
    },
    {
      code: 'MFG-4',
      label: 'Power, Fuel & Utilities',
      cyAmount: powerFuelCY,
      pyAmount: powerFuelPY,
    },
    {
      code: 'MFG-5',
      label: 'Other Factory & Manufacturing Overheads',
      cyAmount: factoryOverheadsCY,
      pyAmount: factoryOverheadsPY,
    },
    {
      code: 'MFG-6',
      label: 'Less: Closing Stock (Raw Material & WIP)',
      cyAmount: -mfgCloseRawCY,
      pyAmount: -mfgCloseRawPY,
    },
    {
      code: 'MFG-7',
      label: 'Cost of Goods Produced (Transferred to Trading A/c)',
      cyAmount: costOfGoodsProducedCY,
      pyAmount: costOfGoodsProducedPY,
      isTotal: true,
    },
  ];

  // Trading Account (ensures remaining Purchases/Direct Costs don't double-count MFG items)
  const residualPurchasesCY = Math.max(0, pnl.costOfMaterialsCY - mfgPurchasesCY);
  const residualPurchasesPY = Math.max(0, pnl.costOfMaterialsPY - mfgPurchasesPY);
  const directCostsAlreadyInMfgCY = powerFuelCY + factoryOverheadsCY;
  const directCostsAlreadyInMfgPY = powerFuelPY + factoryOverheadsPY;

  const totalDebitsTradingCY =
    derivedTradingOpenCY + residualPurchasesCY + costOfGoodsProducedCY;
  const totalDebitsTradingPY =
    tradingOpenStockPY + residualPurchasesPY + costOfGoodsProducedPY;

  const grossProfitCY =
    pnl.revenueFromOpsCY + tradingCloseStockCY - totalDebitsTradingCY;
  const grossProfitPY =
    pnl.revenueFromOpsPY + totalInvClosePY - totalDebitsTradingPY;

  const tradingAccount: ItrLineItem[] = [
    {
      code: 'TRD-1',
      label: 'Sales / Gross Receipts from Operations (Net of Returns)',
      cyAmount: pnl.revenueFromOpsCY,
      pyAmount: pnl.revenueFromOpsPY,
    },
    {
      code: 'TRD-2',
      label: 'Closing Stock of Finished Goods / Stock-in-Trade',
      cyAmount: tradingCloseStockCY,
      pyAmount: totalInvClosePY,
    },
    {
      code: 'TRD-3',
      label: 'Less: Opening Stock of Finished Goods / Stock-in-Trade',
      cyAmount: -derivedTradingOpenCY,
      pyAmount: -tradingOpenStockPY,
    },
    {
      code: 'TRD-4',
      label: 'Less: Purchases (Stock-in-Trade / Net of Raw Material)',
      cyAmount: -residualPurchasesCY,
      pyAmount: -residualPurchasesPY,
    },
    {
      code: 'TRD-5',
      label: 'Less: Cost of Goods Produced (from Manufacturing A/c)',
      cyAmount: -costOfGoodsProducedCY,
      pyAmount: -costOfGoodsProducedPY,
    },
    {
      code: 'TRD-6',
      label: 'Gross Profit Transferred to Part A-P&L',
      cyAmount: grossProfitCY,
      pyAmount: grossProfitPY,
      isTotal: true,
    },
  ];

  // Part A-P&L
  const adminEmployeeExpCY = Math.max(0, pnl.employeeBenefitCY - directWagesCY);
  const adminEmployeeExpPY = Math.max(0, pnl.employeeBenefitPY - directWagesPY);
  const adminOtherExpCY = Math.max(0, pnl.otherExpensesCY - directCostsAlreadyInMfgCY);
  const adminOtherExpPY = Math.max(0, pnl.otherExpensesPY - directCostsAlreadyInMfgPY);

  const partAPnL: ItrLineItem[] = [
    { code: 'PL-1', label: 'Gross Profit from Trading Account', cyAmount: grossProfitCY, pyAmount: grossProfitPY },
    { code: 'PL-2', label: 'Other Income (Interest, Misc. Income)', cyAmount: pnl.otherIncomeCY, pyAmount: pnl.otherIncomePY },
    { code: 'PL-3', label: 'Employee Benefit / Compensation (Admin & Selling)', cyAmount: adminEmployeeExpCY, pyAmount: adminEmployeeExpPY },
    { code: 'PL-4', label: 'Finance Charges / Interest Expense', cyAmount: pnl.financeCostsCY, pyAmount: pnl.financeCostsPY },
    { code: 'PL-5', label: 'Depreciation & Amortisation (Per Books / Schedule II)', cyAmount: pnl.depreciationCY, pyAmount: pnl.depreciationPY },
    { code: 'PL-6', label: 'Rates, Taxes, Rent, Repairs & Other Expenses', cyAmount: adminOtherExpCY, pyAmount: adminOtherExpPY },
    { code: 'PL-7', label: 'Profit Before Tax (Accounting PBT)', cyAmount: pnl.pbtCY, pyAmount: pnl.pbtPY, isTotal: true },
    { code: 'PL-8', label: 'Provision for Current & Deferred Tax', cyAmount: pnl.taxExpenseCY, pyAmount: pnl.taxExpensePY },
    { code: 'PL-9', label: 'Net Profit / (Loss) Carried to Balance Sheet', cyAmount: pnl.netProfitCY, pyAmount: pnl.netProfitPY, isTotal: true },
  ];

  // Part A-BS (Official ITR Schema Style: Sources of Funds & Application of Funds)
  const ppeNote = bundle.notes.find(
    (n) => n.subHead === 'Property, Plant & Equipment (PPE)'
  );
  const grossBlockCY =
    faSummary.rows.length > 0 && _taxData
      ? Math.max(faSummary.totalClosingGross, ppeNote?.ppeGrossCY ?? bs.ppeCY)
      : ppeNote?.ppeGrossCY ?? bs.ppeCY;
  const accumDepCY =
    faSummary.rows.length > 0
      ? Math.max(faSummary.totalClosingAccumDep, Math.abs(ppeNote?.ppeAccumDepCY ?? 0))
      : Math.abs(ppeNote?.ppeAccumDepCY ?? 0);

  const partABS_Sources: ItrLineItem[] = [
    {
      code: 'BS-S1',
      label:
        formType === 'ITR-6'
          ? 'Share Capital (Authorized, Issued & Paid-up)'
          : formType === 'ITR-5'
          ? "Partners' / Members' Capital Account"
          : "Proprietor's Capital Account",
      cyAmount: bs.capitalAccountCY,
      pyAmount: bs.capitalAccountPY,
    },
    {
      code: 'BS-S2',
      label: 'Reserves and Surplus',
      cyAmount: bs.reservesCY,
      pyAmount: bs.reservesPY,
    },
    {
      code: 'BS-S3',
      label: 'Long-Term Borrowings / Loan Funds (Secured & Unsecured)',
      cyAmount: bs.longTermBorrowingsCY,
      pyAmount: bs.longTermBorrowingsPY,
    },
    {
      code: 'BS-S4',
      label: 'Deferred Tax Liability (Net)',
      cyAmount: bs.deferredTaxLiabCY,
      pyAmount: bs.deferredTaxLiabPY,
    },
    {
      code: 'BS-S5',
      label: 'Short-Term Borrowings & Bank Overdraft',
      cyAmount: bs.shortTermBorrowingsCY,
      pyAmount: bs.shortTermBorrowingsPY,
    },
    {
      code: 'BS-S6',
      label: 'Sundry Creditors / Trade Payables',
      cyAmount: bs.tradePayablesCY,
      pyAmount: bs.tradePayablesPY,
    },
    {
      code: 'BS-S7',
      label: 'Other Current Liabilities & Short-Term Provisions',
      cyAmount: bs.otherCurrentLiabCY + bs.shortTermProvisionsCY,
      pyAmount: bs.otherCurrentLiabPY + bs.shortTermProvisionsPY,
    },
    {
      code: 'BS-ST',
      label: 'Total Sources of Funds (Part A-BS)',
      cyAmount: bs.totalEquityAndLiabilitiesCY,
      pyAmount: bs.totalEquityAndLiabilitiesPY,
      isTotal: true,
    },
  ];

  const partABS_Application: ItrLineItem[] = [
    {
      code: 'BS-A1',
      label: `Fixed Assets — Net Block (Gross ${Math.round(grossBlockCY).toLocaleString('en-IN')} − Dep ${Math.round(accumDepCY).toLocaleString('en-IN')})`,
      cyAmount: bs.ppeCY,
      pyAmount: bs.ppePY,
    },
    {
      code: 'BS-A2',
      label: 'Non-Current Investments',
      cyAmount: bs.nonCurrentInvestmentsCY,
      pyAmount: bs.nonCurrentInvestmentsPY,
    },
    {
      code: 'BS-A3',
      label: 'Long-Term Loans & Advances / Deposits',
      cyAmount: bs.longTermLoansAdvCY,
      pyAmount: bs.longTermLoansAdvPY,
    },
    {
      code: 'BS-A4',
      label: 'Inventories / Closing Stock',
      cyAmount: bs.inventoriesCY,
      pyAmount: bs.inventoriesPY,
    },
    {
      code: 'BS-A5',
      label: 'Sundry Debtors / Trade Receivables',
      cyAmount: bs.tradeReceivablesCY,
      pyAmount: bs.tradeReceivablesPY,
    },
    {
      code: 'BS-A6',
      label: 'Cash-in-Hand & Balances with Banks',
      cyAmount: bs.cashAndBankCY,
      pyAmount: bs.cashAndBankPY,
    },
    {
      code: 'BS-A7',
      label: 'Short-Term Loans, Advances & Other Current Assets',
      cyAmount: bs.shortTermLoansAdvCY + bs.otherCurrentAssetsCY,
      pyAmount: bs.shortTermLoansAdvPY + bs.otherCurrentAssetsPY,
    },
    {
      code: 'BS-AT',
      label: 'Total Application of Funds (Part A-BS)',
      cyAmount: bs.totalAssetsCY,
      pyAmount: bs.totalAssetsPY,
      isTotal: true,
    },
  ];

  return {
    formType,
    formDescription,
    assessmentYear,
    isManufacturingActive,
    manufacturingAccount,
    costOfGoodsProducedCY,
    costOfGoodsProducedPY,
    tradingAccount,
    grossProfitCY,
    grossProfitPY,
    partAPnL,
    partABS_Sources,
    partABS_Application,
    bookToTaxReconciliation: {
      accountingPbt: taxResult.accountingPbt,
      bookDepAddBack: taxResult.bookDepAddedBack,
      disallowancesAddBack: taxResult.disallowancesAddedBack,
      itDepDeduction: taxResult.itDepDeducted,
      taxableBusinessIncome: taxResult.taxableIncome,
      currentTaxProvision: taxResult.currentTaxProvision,
      deferredTaxExpense: taxResult.deferredTaxExpense,
    },
  };
}
