export type DepMethod = 'SLM' | 'WDV';

export interface FixedAssetRow {
  id: string;
  assetName: string;
  blockCategory: string;
  method: DepMethod;
  ratePercent: number;
  itRatePercent: number;
  openingGrossBlock: number;
  additionsGt180: number;
  additionsLt180: number;
  disposalCost: number;
  saleProceeds: number;
  openingAccumDep: number;
}

export interface FixedAssetComputed extends FixedAssetRow {
  closingGrossBlock: number;
  bookDepreciation: number;
  itDepreciation: number;
  disposalAccumDep: number;
  disposalWDV: number;
  disposalGainLoss: number;
  closingAccumDep: number;
  closingNetBlockCY: number;
  closingNetBlockPY: number;
}

export interface FixedAssetRegisterData {
  assets: FixedAssetRow[];
  postToStatements: boolean;
}

export interface FixedAssetSummary {
  rows: FixedAssetComputed[];
  totalOpeningGross: number;
  totalAdditions: number;
  totalDisposalCost: number;
  totalSaleProceeds: number;
  totalClosingGross: number;
  totalBookDep: number;
  totalItDep: number;
  totalDisposalGainLoss: number;
  totalClosingAccumDep: number;
  totalNetBlockCY: number;
  totalNetBlockPY: number;
  /** Net PPE change from register postings (additions - disposalWDV - bookDep) */
  netBlockDeltaFromRegister: number;
}

export const DEFAULT_FIXED_ASSET_REGISTER: FixedAssetRegisterData = {
  assets: [],
  postToStatements: false,
};

export const BLOCK_RATE_PRESETS: {
  category: string;
  slmRate: number;
  wdvRate: number;
  itRate: number;
}[] = [
  { category: 'Plant & Machinery', slmRate: 6.33, wdvRate: 18.1, itRate: 15 },
  { category: 'Computers & IT Equipment', slmRate: 31.67, wdvRate: 63.16, itRate: 40 },
  { category: 'Furniture & Fixtures', slmRate: 9.5, wdvRate: 25.89, itRate: 10 },
  { category: 'Office Equipment', slmRate: 19.0, wdvRate: 45.07, itRate: 15 },
  { category: 'Vehicles', slmRate: 11.88, wdvRate: 31.23, itRate: 15 },
  { category: 'Buildings', slmRate: 3.17, wdvRate: 9.5, itRate: 10 },
  { category: 'Intangible Assets', slmRate: 10.0, wdvRate: 25.0, itRate: 25 },
];

export function computeFixedAssetRegister(
  data: FixedAssetRegisterData
): FixedAssetSummary {
  const rows: FixedAssetComputed[] = data.assets.map((row) => {
    const openGross = Math.max(0, Number(row.openingGrossBlock) || 0);
    const addGt = Math.max(0, Number(row.additionsGt180) || 0);
    const addLt = Math.max(0, Number(row.additionsLt180) || 0);
    const dispCost = Math.min(openGross, Math.max(0, Number(row.disposalCost) || 0));
    const saleProc = Math.max(0, Number(row.saleProceeds) || 0);
    const openAccum = Math.min(openGross, Math.max(0, Number(row.openingAccumDep) || 0));
    const rate = Math.max(0, Number(row.ratePercent) || 0);
    const itRate = Math.max(0, Number(row.itRatePercent) || 0);

    const closingGrossBlock = Math.max(0, openGross + addGt + addLt - dispCost);
    const disposalAccumDep =
      openGross > 0 && dispCost > 0 ? (dispCost / openGross) * openAccum : 0;
    const disposalWDV = Math.max(0, dispCost - disposalAccumDep);
    const disposalGainLoss =
      saleProc > 0 || dispCost > 0 ? saleProc - disposalWDV : 0;

    const openNet = Math.max(0, openGross - openAccum);
    const remainingOpenNet = Math.max(0, openNet - disposalWDV);
    const remainingOpenGross = Math.max(0, openGross - dispCost);

    let rawBookDep = 0;
    if (row.method === 'WDV') {
      rawBookDep =
        remainingOpenNet * (rate / 100) +
        addGt * (rate / 100) +
        addLt * (rate / 100) * 0.5;
    } else {
      rawBookDep =
        remainingOpenGross * (rate / 100) +
        addGt * (rate / 100) +
        addLt * (rate / 100) * 0.5;
    }

    const maxDepreciable = Math.max(0, remainingOpenNet + addGt + addLt);
    const bookDepreciation = Math.min(maxDepreciable, Math.max(0, rawBookDep));

    // Income Tax Act Sec 32 Block calculation (50% on additions < 180 days)
    const poolAfterGt = Math.max(0, openNet + addGt - saleProc);
    const excessProceeds = Math.max(0, saleProc - (openNet + addGt));
    const eligibleLt180 = Math.max(0, addLt - excessProceeds);
    const itDepreciation =
      poolAfterGt * (itRate / 100) + eligibleLt180 * (itRate / 100) * 0.5;

    const closingAccumDep = Math.max(
      0,
      openAccum - disposalAccumDep + bookDepreciation
    );
    const closingNetBlockCY = Math.max(0, closingGrossBlock - closingAccumDep);
    const closingNetBlockPY = openNet;

    return {
      ...row,
      closingGrossBlock,
      bookDepreciation,
      itDepreciation,
      disposalAccumDep,
      disposalWDV,
      disposalGainLoss,
      closingAccumDep,
      closingNetBlockCY,
      closingNetBlockPY,
    };
  });

  const sum = (fn: (r: FixedAssetComputed) => number) =>
    rows.reduce((acc, r) => acc + fn(r), 0);

  const totalBookDep = sum((r) => r.bookDepreciation);
  const totalDisposalWDV = sum((r) => r.disposalWDV);

  return {
    rows,
    totalOpeningGross: sum((r) => r.openingGrossBlock),
    totalAdditions: sum((r) => r.additionsGt180 + r.additionsLt180),
    totalDisposalCost: sum((r) => r.disposalCost),
    totalSaleProceeds: sum((r) => r.saleProceeds),
    totalClosingGross: sum((r) => r.closingGrossBlock),
    totalBookDep,
    totalItDep: sum((r) => r.itDepreciation),
    totalDisposalGainLoss: sum((r) => r.disposalGainLoss),
    totalClosingAccumDep: sum((r) => r.closingAccumDep),
    totalNetBlockCY: sum((r) => r.closingNetBlockCY),
    totalNetBlockPY: sum((r) => r.closingNetBlockPY),
    netBlockDeltaFromRegister: -(totalBookDep + totalDisposalWDV),
  };
}

export type TaxRatePreset = '115BAA' | 'Company25' | 'FirmLLP' | 'Custom';

export interface TaxComputationData {
  preset: TaxRatePreset;
  taxRatePercent: number;
  disallowances: number;
  useRegisterDep: boolean;
  manualBookDep: number;
  manualItDep: number;
  postToStatements: boolean;
}

export const TAX_PRESET_RATES: Record<TaxRatePreset, { label: string; rate: number }> = {
  '115BAA': { label: 'Sec 115BAA Domestic Co. (25.17%)', rate: 25.17 },
  Company25: { label: 'Domestic Co. Turnover <400Cr (26.00%)', rate: 26.0 },
  FirmLLP: { label: 'Partnership Firm / LLP (31.20%)', rate: 31.2 },
  Custom: { label: 'Custom Rate (%)', rate: 30.0 },
};

export const DEFAULT_TAX_COMPUTATION: TaxComputationData = {
  preset: '115BAA',
  taxRatePercent: 25.17,
  disallowances: 0,
  useRegisterDep: true,
  manualBookDep: 0,
  manualItDep: 0,
  postToStatements: false,
};

export interface TaxComputationResult {
  accountingPbt: number;
  bookDepAddedBack: number;
  disallowancesAddedBack: number;
  itDepDeducted: number;
  taxableIncome: number;
  taxRatePercent: number;
  currentTaxProvision: number;
  /** Book Dep - IT Dep */
  timingDifference: number;
  /** Positive = Deferred Tax Expense (DTL increases); Negative = Deferred Tax Benefit */
  deferredTaxExpense: number;
  totalTaxExpense: number;
}

export function computeTaxProvision(
  accountingPbt: number,
  pnlBookDep: number,
  faSummary: FixedAssetSummary,
  taxData: TaxComputationData
): TaxComputationResult {
  const bookDepAddedBack = taxData.useRegisterDep
    ? faSummary.rows.length > 0
      ? faSummary.totalBookDep
      : pnlBookDep
    : Math.max(0, Number(taxData.manualBookDep) || 0);

  const itDepDeducted = taxData.useRegisterDep
    ? faSummary.rows.length > 0
      ? faSummary.totalItDep
      : pnlBookDep
    : Math.max(0, Number(taxData.manualItDep) || 0);

  const disallowancesAddedBack = Math.max(0, Number(taxData.disallowances) || 0);
  const rate = Math.max(0, Number(taxData.taxRatePercent) || 0);

  const taxableIncome =
    accountingPbt + bookDepAddedBack + disallowancesAddedBack - itDepDeducted;
  const currentTaxProvision = Math.max(0, taxableIncome) * (rate / 100);

  const timingDifference = bookDepAddedBack - itDepDeducted;
  // When IT Dep > Book Dep, taxable income is lower now -> Deferred Tax Liability created
  const deferredTaxExpense = (itDepDeducted - bookDepAddedBack) * (rate / 100);
  const totalTaxExpense = currentTaxProvision + deferredTaxExpense;

  return {
    accountingPbt,
    bookDepAddedBack,
    disallowancesAddedBack,
    itDepDeducted,
    taxableIncome,
    taxRatePercent: rate,
    currentTaxProvision,
    timingDifference,
    deferredTaxExpense,
    totalTaxExpense,
  };
}
