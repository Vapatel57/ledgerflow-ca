import { HeadType, SubHeadType } from '../types/accounting';

export interface MappingRule {
  keywords: string[];
  /** 'group' checks Tally Group first, 'ledger' checks Ledger Name, 'both' checks either */
  target: 'group' | 'ledger' | 'both';
  head: HeadType;
  subHead: SubHeadType;
  /** Optional priority (higher runs first) */
  priority?: number;
}

/**
 * Deterministic auto-grouping dictionary (~65 Indian Tally parent groups and ledger keywords)
 * aligned with Schedule III (Companies Act, 2013) & ICAI Guidance Note on NCE / LLPs.
 */
export const INDIAN_TALLY_MAPPING_DICTIONARY: MappingRule[] = [
  // --- Explicit Ambiguous / Unclassified exclusions handled before rules ---
  // 1. Capital & Owners' Funds / Equity (Specific before generic)
  {
    keywords: ['drawings', 'drawing a/c', 'partner drawings', 'partners drawings', 'proprietor drawings'],
    target: 'both',
    head: "Owners' Funds / Equity",
    subHead: 'Capital Account',
    priority: 100,
  },
  {
    keywords: ['capital account', 'partner capital', 'partners capital', 'designated partners contribution', 'proprietor capital', 'share capital', 'equity capital'],
    target: 'both',
    head: "Owners' Funds / Equity",
    subHead: 'Capital Account',
    priority: 95,
  },
  {
    keywords: ['reserves & surplus', 'reserves and surplus', 'general reserve', 'retained earnings', 'profit & loss a/c', 'securities premium', 'capital reserve'],
    target: 'both',
    head: "Owners' Funds / Equity",
    subHead: 'Reserves & Surplus',
    priority: 95,
  },

  // 2. Non-Current Liabilities
  {
    keywords: ['deferred tax liability', 'deferred tax liabilities', 'dtl'],
    target: 'both',
    head: 'Non-Current Liabilities',
    subHead: 'Deferred Tax Liabilities',
    priority: 95,
  },
  {
    keywords: ['term loan', 'secured loans', 'unsecured loans', 'loans (liability)', 'vehicle loan', 'machinery loan', 'housing loan', 'long term borrowing', 'debentures', 'loan from director', 'loan from relative'],
    target: 'both',
    head: 'Non-Current Liabilities',
    subHead: 'Long-Term Borrowings',
    priority: 95,
  },

  // 3. Current Liabilities
  {
    keywords: ['bank od', 'bank occ', 'cash credit', 'overdraft', 'cc limit', 'od limit', 'short term borrowing', 'working capital loan'],
    target: 'both',
    head: 'Current Liabilities',
    subHead: 'Short-Term Borrowings',
    priority: 95,
  },
  {
    keywords: ['sundry creditors', 'trade payables', 'msme', 'micro & small', 'creditors for goods', 'creditors for expenses', 'suppliers'],
    target: 'both',
    head: 'Current Liabilities',
    subHead: 'Trade Payables (MSME / Others)',
    priority: 93,
  },
  {
    keywords: ['cgst payable', 'sgst payable', 'igst payable', 'gst payable', 'duties & taxes', 'tds payable', 'tcs payable', 'epf payable', 'esic payable', 'pf payable', 'pt payable', 'professional tax', 'audit fees payable', 'expenses payable', 'salary payable', 'wages payable', 'electricity payable', 'outstanding salary', 'outstanding expenses', 'advance from customer', 'other current liabilities'],
    target: 'both',
    head: 'Current Liabilities',
    subHead: 'Other Current Liabilities',
    priority: 98,
  },
  {
    keywords: ['provisions', 'provision for tax', 'provision for expenses', 'provision for gratuity', 'provision for leave', 'short-term provisions', 'short term provisions'],
    target: 'both',
    head: 'Current Liabilities',
    subHead: 'Short-Term Provisions',
    priority: 85,
  },

  // 4. Non-Current Assets
  {
    keywords: ['accumulated depreciation', 'provision for depreciation'],
    target: 'both',
    head: 'Non-Current Assets',
    subHead: 'Property, Plant & Equipment (PPE)',
    priority: 100,
  },
  {
    keywords: ['fixed assets', 'plant & machinery', 'plant and machinery', 'computers', 'it equipment', 'laptop', 'furniture & fixtures', 'furniture and fixtures', 'office equipment', 'motor car', 'vehicles', 'land & building', 'factory building', 'air conditioner', 'ppe'],
    target: 'both',
    head: 'Non-Current Assets',
    subHead: 'Property, Plant & Equipment (PPE)',
    priority: 92,
  },
  {
    keywords: ['investments', 'non-current investments', 'mutual fund', 'equity shares investment', 'govt securities', 'nsc'],
    target: 'both',
    head: 'Non-Current Assets',
    subHead: 'Non-Current Investments',
    priority: 88,
  },
  {
    keywords: ['security deposit', 'electricity deposit', 'rent deposit', 'deposits (asset)', 'long-term loans & advances', 'long term advances'],
    target: 'both',
    head: 'Non-Current Assets',
    subHead: 'Long-Term Loans & Advances',
    priority: 85,
  },

  // 5. Current Assets
  {
    keywords: ['closing stock', 'closing inventory', 'stock-in-hand', 'stock in hand', 'inventories'],
    target: 'both',
    head: 'Current Assets',
    subHead: 'Inventories',
    priority: 97,
  },
  {
    keywords: ['raw material', 'work-in-progress', 'finished goods', 'packing material stock'],
    target: 'both',
    head: 'Current Assets',
    subHead: 'Inventories',
    priority: 85,
  },
  {
    keywords: ['sundry debtors', 'trade receivables', 'accounts receivable', 'debtors'],
    target: 'both',
    head: 'Current Assets',
    subHead: 'Trade Receivables',
    priority: 92,
  },
  {
    keywords: ['bank accounts', 'cash-in-hand', 'cash in hand', 'petty cash', 'hdfc bank', 'icici bank', 'sbi current', 'axis bank', 'kotak bank', 'current account', 'fixed deposit', 'fd with bank'],
    target: 'both',
    head: 'Current Assets',
    subHead: 'Cash & Cash Equivalents',
    priority: 92,
  },
  {
    keywords: ['loans & advances (asset)', 'advance to suppliers', 'gst input', 'cgst input', 'sgst input', 'igst input', 'tds receivable', 'advance tax', 'short-term loans'],
    target: 'both',
    head: 'Current Assets',
    subHead: 'Short-Term Loans & Advances',
    priority: 85,
  },
  {
    keywords: ['prepaid insurance', 'prepaid expenses', 'accrued interest', 'other current assets', 'interest receivable'],
    target: 'both',
    head: 'Current Assets',
    subHead: 'Other Current Assets',
    priority: 88,
  },

  // 6. Income
  {
    keywords: ['sales accounts', 'sales revenue', 'sales returns', 'sales - domestic', 'sales - export', 'domestic sales', 'export sales', 'sale of goods', 'sale of services', 'revenue from operations', 'direct incomes', 'direct income', 'consultancy revenue', 'consultancy fees', 'job work income'],
    target: 'both',
    head: 'Income',
    subHead: 'Revenue from Operations',
    priority: 93,
  },
  {
    keywords: ['indirect incomes', 'interest income', 'interest on fd', 'interest received', 'dividend received', 'discount received', 'commission received', 'scrap sales', 'misc income', 'other income'],
    target: 'both',
    head: 'Income',
    subHead: 'Other Income',
    priority: 92,
  },

  // 7. Expenses
  {
    keywords: ['purchase accounts', 'purchases', 'purchase returns', 'raw material consumed', 'freight inward', 'carriage inward', 'direct expenses', 'customs duty', 'clearing charges', 'import purchases'],
    target: 'both',
    head: 'Expenses',
    subHead: 'Cost of Materials / Purchases',
    priority: 96,
  },
  {
    keywords: ['changes in inventories', 'increase/decrease in stock', 'opening stock'],
    target: 'both',
    head: 'Expenses',
    subHead: 'Changes in Inventories',
    priority: 90,
  },
  {
    keywords: ['salaries & wages', 'salaries and wages', 'salary', 'salaries', 'wages', 'partner remuneration', 'partners remuneration', 'director remuneration', 'bonus', 'staff welfare', 'employer contribution to pf', 'gratuity expense'],
    target: 'both',
    head: 'Expenses',
    subHead: 'Employee Benefit Expenses',
    priority: 90,
  },
  {
    keywords: ['bank charges', 'interest on term loan', 'interest on loan', 'interest on cc', 'loan processing fees', 'finance costs', 'finance cost'],
    target: 'both',
    head: 'Expenses',
    subHead: 'Finance Costs',
    priority: 97,
  },
  {
    keywords: ['depreciation expense', 'depreciation', 'amortisation'],
    target: 'both',
    head: 'Expenses',
    subHead: 'Depreciation & Amortisation',
    priority: 92,
  },
  {
    keywords: ['income tax expense', 'current tax', 'tax expense'],
    target: 'both',
    head: 'Expenses',
    subHead: 'Tax Expense',
    priority: 92,
  },
  {
    keywords: [
      'indirect expenses',
      'electricity',
      'power & fuel',
      'rent',
      'office rent',
      'factory rent',
      'audit fees',
      'legal & professional',
      'telephone',
      'internet',
      'printing & stationery',
      'conveyance',
      'travelling',
      'repairs & maintenance',
      'insurance expense',
      'advertisement',
      'freight outward',
      'commission paid',
    ],
    target: 'both',
    head: 'Expenses',
    subHead: 'Other Expenses',
    priority: 80,
  },
];

const AMBIGUOUS_PATTERNS = ['suspense', 'diwali gift', 'unclassified', 'pending'];

function matchesTokenPattern(text: string, pattern: string): boolean {
  if (!text || !pattern) return false;
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^a-z0-9-])${escaped}(?:$|[^a-z0-9-])`, 'i');
  return re.test(text);
}

export function autoMapLedger(
  ledgerName: string,
  tallyGroup: string
): { head: HeadType | ''; subHead: SubHeadType | ''; matchedKeyword?: string } {
  const normLedger = ledgerName.trim().toLowerCase();
  const normGroup = tallyGroup.trim().toLowerCase();

  // Keep intentionally ambiguous or pending items unmapped for manual CA review
  if (
    AMBIGUOUS_PATTERNS.some((pat) => normLedger.includes(pat) || normGroup.includes(pat))
  ) {
    return { head: '', subHead: '' };
  }

  const sortedRules = [...INDIAN_TALLY_MAPPING_DICTIONARY].sort(
    (a, b) => (b.priority ?? 50) - (a.priority ?? 50)
  );

  // First pass: check Tally Group + Ledger Name against sorted rules with token boundaries
  for (const rule of sortedRules) {
    for (const kw of rule.keywords) {
      if (
        (rule.target === 'group' || rule.target === 'both') &&
        normGroup &&
        matchesTokenPattern(normGroup, kw)
      ) {
        return { head: rule.head, subHead: rule.subHead, matchedKeyword: kw };
      }
      if (
        (rule.target === 'ledger' || rule.target === 'both') &&
        matchesTokenPattern(normLedger, kw)
      ) {
        return { head: rule.head, subHead: rule.subHead, matchedKeyword: kw };
      }
    }
  }

  return { head: '', subHead: '' };
}
