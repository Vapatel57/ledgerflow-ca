export type ConstitutionType =
  | 'Proprietorship'
  | 'Partnership Firm'
  | 'LLP'
  | 'Private Limited Company';

export type RoundingUnit = 'Actuals (₹)' | 'Hundreds' | 'Thousands' | 'Lakhs' | 'Crores';

export type HeadType =
  | "Owners' Funds / Equity"
  | 'Non-Current Liabilities'
  | 'Current Liabilities'
  | 'Non-Current Assets'
  | 'Current Assets'
  | 'Income'
  | 'Expenses';

export type SubHeadType =
  // Owners' Funds / Equity
  | 'Capital Account'
  | 'Reserves & Surplus'
  // Non-Current Liabilities
  | 'Long-Term Borrowings'
  | 'Deferred Tax Liabilities'
  // Current Liabilities
  | 'Short-Term Borrowings'
  | 'Trade Payables (MSME / Others)'
  | 'Other Current Liabilities'
  | 'Short-Term Provisions'
  // Non-Current Assets
  | 'Property, Plant & Equipment (PPE)'
  | 'Non-Current Investments'
  | 'Long-Term Loans & Advances'
  // Current Assets
  | 'Inventories'
  | 'Trade Receivables'
  | 'Cash & Cash Equivalents'
  | 'Short-Term Loans & Advances'
  | 'Other Current Assets'
  // Income
  | 'Revenue from Operations'
  | 'Other Income'
  // Expenses
  | 'Cost of Materials / Purchases'
  | 'Changes in Inventories'
  | 'Employee Benefit Expenses'
  | 'Finance Costs'
  | 'Depreciation & Amortisation'
  | 'Other Expenses'
  | 'Tax Expense';

export type ConfidenceType = 'Auto-Mapped' | 'User-Mapped' | 'Unmapped';

export interface LedgerEntryRecord {
  id: string;
  versionId: string;
  ledgerName: string;
  tallyGroup: string;
  openingBalance: number;
  debit: number;
  credit: number;
  closingBalance: number;
  closingType: 'Dr' | 'Cr';
  prevYearClosing: number;
  prevYearType: 'Dr' | 'Cr';
  mappedHead: string;
  mappedSubHead: string;
  confidence: ConfidenceType;
}

export interface TrialBalanceVersionSummary {
  id: string;
  financialYearId: string;
  versionNumber: number;
  sourceType: 'Tally Live' | 'Tally XML' | 'Excel/CSV' | string;
  importedAt: string;
  totalDebit: number;
  totalCredit: number;
  _count?: { ledgers: number };
}

export interface TrialBalanceVersionDetail extends TrialBalanceVersionSummary {
  ledgers: LedgerEntryRecord[];
}

export interface VersionDiffRow {
  ledgerName: string;
  tallyGroup: string;
  prevClosingSigned: number;
  latestClosingSigned: number;
  varianceSigned: number;
  status: 'Modified' | 'New' | 'Removed' | 'Unchanged';
  mappedHead: string;
  mappedSubHead: string;
  confidence: string;
}

export interface FinancialYearRecord {
  id: string;
  clientId: string;
  currentFyLabel: string;
  prevFyLabel: string;
  status: string;
  signatoryJson: string;
  versions?: TrialBalanceVersionSummary[];
}

export interface ClientRecord {
  id: string;
  name: string;
  constitution: ConstitutionType | string;
  panOrCin: string;
  roundingUnit: RoundingUnit | string;
  createdAt: string;
  financialYears: FinancialYearRecord[];
}

export interface MappingRuleRecord {
  id: string;
  clientId: string | null;
  matchPattern: string;
  tallyGroupPattern: string;
  targetHead: string;
  targetSubHead: string;
  priority: number;
}

export type ScheduleType =
  | 'CapitalMovement'
  | 'FixedAssets'
  | 'TaxComputation'
  | 'MSMEAgeing'
  | 'ReceivableAgeing'
  | 'RatioExplanations';

export interface DisclosureRecord {
  id: string;
  financialYearId: string;
  scheduleType: ScheduleType;
  jsonData: string;
}

/** Normalized signed row consumed by the financial calculation engine */
export interface TrialBalanceRow {
  id: string;
  ledgerName: string;
  tallyGroup: string;
  openingBalance: number;
  debit: number;
  credit: number;
  /** Signed: + = Dr, - = Cr */
  closingBalance: number;
  /** Signed: + = Dr, - = Cr */
  prevYearClosing: number;
  head: HeadType | '';
  subHead: SubHeadType | '';
  mappingStatus: ConfidenceType;
}

export interface SignatoryConfig {
  firmName: string;
  frn: string;
  partnerName: string;
  membershipNo: string;
  udin: string;
  place: string;
  signDate: string;
}

export interface EntityConfig {
  clientName: string;
  panOrCin: string;
  entityType: ConstitutionType;
  currentFy: string;
  previousFy: string;
  roundingUnit: RoundingUnit;
  signatory: SignatoryConfig;
}

export const HEAD_SUBHEAD_MAP: Record<HeadType, SubHeadType[]> = {
  "Owners' Funds / Equity": ['Capital Account', 'Reserves & Surplus'],
  'Non-Current Liabilities': ['Long-Term Borrowings', 'Deferred Tax Liabilities'],
  'Current Liabilities': [
    'Short-Term Borrowings',
    'Trade Payables (MSME / Others)',
    'Other Current Liabilities',
    'Short-Term Provisions',
  ],
  'Non-Current Assets': [
    'Property, Plant & Equipment (PPE)',
    'Non-Current Investments',
    'Long-Term Loans & Advances',
  ],
  'Current Assets': [
    'Inventories',
    'Trade Receivables',
    'Cash & Cash Equivalents',
    'Short-Term Loans & Advances',
    'Other Current Assets',
  ],
  Income: ['Revenue from Operations', 'Other Income'],
  Expenses: [
    'Cost of Materials / Purchases',
    'Changes in Inventories',
    'Employee Benefit Expenses',
    'Finance Costs',
    'Depreciation & Amortisation',
    'Other Expenses',
    'Tax Expense',
  ],
};

export const ALL_HEADS: HeadType[] = [
  "Owners' Funds / Equity",
  'Non-Current Liabilities',
  'Current Liabilities',
  'Non-Current Assets',
  'Current Assets',
  'Income',
  'Expenses',
];

export type ActiveTab =
  | 'tb'
  | 'statements'
  | 'notes'
  | 'consolidation'
  | 'itr'
  | 'diff'
  | 'audit';

export type ConsolidationUnitType = 'Head Office' | 'Branch' | 'Subsidiary';

export interface ConsolidationUnitRecord {
  id: string;
  financialYearId: string;
  unitName: string;
  unitCodeOrGstin: string;
  unitType: ConsolidationUnitType | string;
  ledgersJson: string;
  totalDebit: number;
  totalCredit: number;
  createdAt: string;
}

export type EliminationType =
  | 'Inter-Branch Control'
  | 'Inter-Company Loan'
  | 'Inter-Unit Sales/Purchases'
  | 'Other';

export interface ConsolidationEliminationRecord {
  id: string;
  financialYearId: string;
  description: string;
  debitUnitId: string;
  debitLedgerName: string;
  creditUnitId: string;
  creditLedgerName: string;
  amount: number;
  eliminationType: EliminationType | string;
  createdAt: string;
}

export function ledgerRecordToRow(entry: LedgerEntryRecord): TrialBalanceRow {
  const closingSigned =
    entry.closingType === 'Cr'
      ? -Math.abs(entry.closingBalance)
      : Math.abs(entry.closingBalance);
  const prevSigned =
    entry.prevYearType === 'Cr'
      ? -Math.abs(entry.prevYearClosing)
      : Math.abs(entry.prevYearClosing);

  return {
    id: entry.id,
    ledgerName: entry.ledgerName,
    tallyGroup: entry.tallyGroup,
    openingBalance: entry.openingBalance,
    debit: entry.debit,
    credit: entry.credit,
    closingBalance: closingSigned,
    prevYearClosing: prevSigned,
    head: (entry.mappedHead as HeadType) || '',
    subHead: (entry.mappedSubHead as SubHeadType) || '',
    mappingStatus: entry.confidence,
  };
}
