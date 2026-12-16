import { RoundingUnit } from '../types/accounting';
import { FinancialStatementsBundle } from './financialEngine';
import { getDivisor } from './formatters';

export interface RoundedAdjustmentBadge {
  cyDelta: number;
  pyDelta: number;
  cyLabel: string | null;
  pyLabel: string | null;
}

export interface RoundedStatementsView {
  // Balance Sheet rounded display values (in scaled units)
  bs: {
    capitalAccountCY: number;
    capitalAccountPY: number;
    reservesCY: number;
    reservesPY: number;
    totalEquityCY: number;
    totalEquityPY: number;

    longTermBorrowingsCY: number;
    longTermBorrowingsPY: number;
    deferredTaxLiabCY: number;
    deferredTaxLiabPY: number;
    totalNonCurrentLiabCY: number;
    totalNonCurrentLiabPY: number;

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

    ppeCY: number;
    ppePY: number;
    nonCurrentInvestmentsCY: number;
    nonCurrentInvestmentsPY: number;
    longTermLoansAdvCY: number;
    longTermLoansAdvPY: number;
    totalNonCurrentAssetsCY: number;
    totalNonCurrentAssetsPY: number;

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
  };
  pnl: {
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
  };
  /** Tracks which line items absorbed a rounding casting adjustment */
  adjustments: {
    otherExpenses: RoundedAdjustmentBadge;
    otherCurrentAssets: RoundedAdjustmentBadge;
    otherCurrentLiab: RoundedAdjustmentBadge;
    otherIncome: RoundedAdjustmentBadge;
  };
}

function roundScaled(amount: number, divisor: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((amount / divisor) * factor) / factor;
}

export function formatScaledValue(
  scaledVal: number,
  unit: RoundingUnit,
  showZeroAsDash = false
): string {
  if (Math.abs(scaledVal) < 0.005) {
    return showZeroAsDash ? '—' : unit === 'Actuals (₹)' ? '0' : '0.00';
  }
  const isNeg = scaledVal < 0;
  const absVal = Math.abs(scaledVal);
  const decimals =
    unit === 'Actuals (₹)'
      ? Math.abs(absVal - Math.round(absVal)) > 0.001
        ? 2
        : 0
      : 2;

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absVal);

  return isNeg ? `(${formatted})` : formatted;
}

function makeBadge(cyDelta: number, pyDelta: number): RoundedAdjustmentBadge {
  const fmt = (d: number) =>
    Math.abs(d) >= 0.005 ? `Rounded ${d > 0 ? '+' : ''}${d.toFixed(2)} adjusted` : null;
  return {
    cyDelta,
    pyDelta,
    cyLabel: fmt(cyDelta),
    pyLabel: fmt(pyDelta),
  };
}

/**
 * Computes scaled figures for Balance Sheet & P&L and automatically absorbs ±1
 * (or ±0.01) rounding casting discrepancies into Other Expenses / Other Current Assets /
 * Other Current Liabilities so every printed table casts accurately.
 */
export function computeRoundedStatements(
  bundle: FinancialStatementsBundle,
  unit: RoundingUnit
): RoundedStatementsView {
  const divisor = getDivisor(unit);
  const decimals = unit === 'Actuals (₹)' ? 2 : 2;
  const r = (n: number) => roundScaled(n, divisor, decimals);
  const fix = (n: number) => Math.round(n * 100) / 100;

  const { balanceSheet: bs, pnl } = bundle;

  // --- P&L ---
  const revOpsCY = r(pnl.revenueFromOpsCY);
  const revOpsPY = r(pnl.revenueFromOpsPY);
  let otherIncCY = r(pnl.otherIncomeCY);
  let otherIncPY = r(pnl.otherIncomePY);
  const totalIncCY = r(pnl.totalIncomeCY);
  const totalIncPY = r(pnl.totalIncomePY);

  let incAdjCY = 0;
  let incAdjPY = 0;
  if (unit !== 'Actuals (₹)') {
    incAdjCY = fix(totalIncCY - (revOpsCY + otherIncCY));
    incAdjPY = fix(totalIncPY - (revOpsPY + otherIncPY));
    if (Math.abs(incAdjCY) >= 0.005) otherIncCY = fix(otherIncCY + incAdjCY);
    if (Math.abs(incAdjPY) >= 0.005) otherIncPY = fix(otherIncPY + incAdjPY);
  }

  const costCY = r(pnl.costOfMaterialsCY);
  const costPY = r(pnl.costOfMaterialsPY);
  const chgInvCY = r(pnl.changesInInventoriesCY);
  const chgInvPY = r(pnl.changesInInventoriesPY);
  const empCY = r(pnl.employeeBenefitCY);
  const empPY = r(pnl.employeeBenefitPY);
  const finCY = r(pnl.financeCostsCY);
  const finPY = r(pnl.financeCostsPY);
  const depCY = r(pnl.depreciationCY);
  const depPY = r(pnl.depreciationPY);
  let otherExpCY = r(pnl.otherExpensesCY);
  let otherExpPY = r(pnl.otherExpensesPY);
  const totalExpCY = r(pnl.totalExpensesBeforeTaxCY);
  const totalExpPY = r(pnl.totalExpensesBeforeTaxPY);

  let expAdjCY = 0;
  let expAdjPY = 0;
  if (unit !== 'Actuals (₹)') {
    const sumExpCY = fix(costCY + chgInvCY + empCY + finCY + depCY + otherExpCY);
    const sumExpPY = fix(costPY + chgInvPY + empPY + finPY + depPY + otherExpPY);
    expAdjCY = fix(totalExpCY - sumExpCY);
    expAdjPY = fix(totalExpPY - sumExpPY);
    if (Math.abs(expAdjCY) >= 0.005) otherExpCY = fix(otherExpCY + expAdjCY);
    if (Math.abs(expAdjPY) >= 0.005) otherExpPY = fix(otherExpPY + expAdjPY);
  }

  const pbtCY = fix(totalIncCY - totalExpCY);
  const pbtPY = fix(totalIncPY - totalExpPY);
  const taxCY = r(pnl.taxExpenseCY);
  const taxPY = r(pnl.taxExpensePY);
  const netProfitCY = fix(pbtCY - taxCY);
  const netProfitPY = fix(pbtPY - taxPY);

  // --- Balance Sheet ---
  const capCY = r(bs.capitalAccountCY);
  const capPY = r(bs.capitalAccountPY);
  const resCY = r(bs.reservesCY);
  const resPY = r(bs.reservesPY);
  const totalEqCY = fix(capCY + resCY);
  const totalEqPY = fix(capPY + resPY);

  const ltbCY = r(bs.longTermBorrowingsCY);
  const ltbPY = r(bs.longTermBorrowingsPY);
  const dtlCY = r(bs.deferredTaxLiabCY);
  const dtlPY = r(bs.deferredTaxLiabPY);
  const totalNclCY = fix(ltbCY + dtlCY);
  const totalNclPY = fix(ltbPY + dtlPY);

  const stbCY = r(bs.shortTermBorrowingsCY);
  const stbPY = r(bs.shortTermBorrowingsPY);
  const tpCY = r(bs.tradePayablesCY);
  const tpPY = r(bs.tradePayablesPY);
  let oclCY = r(bs.otherCurrentLiabCY);
  let oclPY = r(bs.otherCurrentLiabPY);
  const stpCY = r(bs.shortTermProvisionsCY);
  const stpPY = r(bs.shortTermProvisionsPY);
  const totalClCY = r(bs.totalCurrentLiabCY);
  const totalClPY = r(bs.totalCurrentLiabPY);

  let oclAdjCY = 0;
  let oclAdjPY = 0;
  if (unit !== 'Actuals (₹)') {
    oclAdjCY = fix(totalClCY - (stbCY + tpCY + oclCY + stpCY));
    oclAdjPY = fix(totalClPY - (stbPY + tpPY + oclPY + stpPY));
    if (Math.abs(oclAdjCY) >= 0.005) oclCY = fix(oclCY + oclAdjCY);
    if (Math.abs(oclAdjPY) >= 0.005) oclPY = fix(oclPY + oclAdjPY);
  }

  const totalEqLiabCY = fix(totalEqCY + totalNclCY + totalClCY);
  const totalEqLiabPY = fix(totalEqPY + totalNclPY + totalClPY);

  const ppeCY = r(bs.ppeCY);
  const ppePY = r(bs.ppePY);
  const nciCY = r(bs.nonCurrentInvestmentsCY);
  const nciPY = r(bs.nonCurrentInvestmentsPY);
  const ltlaCY = r(bs.longTermLoansAdvCY);
  const ltlaPY = r(bs.longTermLoansAdvPY);
  const totalNcaCY = fix(ppeCY + nciCY + ltlaCY);
  const totalNcaPY = fix(ppePY + nciPY + ltlaPY);

  const invCY = r(bs.inventoriesCY);
  const invPY = r(bs.inventoriesPY);
  const recCY = r(bs.tradeReceivablesCY);
  const recPY = r(bs.tradeReceivablesPY);
  const cashCY = r(bs.cashAndBankCY);
  const cashPY = r(bs.cashAndBankPY);
  const stlaCY = r(bs.shortTermLoansAdvCY);
  const stlaPY = r(bs.shortTermLoansAdvPY);
  let ocaCY = r(bs.otherCurrentAssetsCY);
  let ocaPY = r(bs.otherCurrentAssetsPY);
  const totalCaTargetCY = bs.isTallied ? fix(totalEqLiabCY - totalNcaCY) : r(bs.totalCurrentAssetsCY);
  const totalCaTargetPY = bs.isTallied ? fix(totalEqLiabPY - totalNcaPY) : r(bs.totalCurrentAssetsPY);

  let ocaAdjCY = 0;
  let ocaAdjPY = 0;
  if (unit !== 'Actuals (₹)') {
    const sumCaCY = fix(invCY + recCY + cashCY + stlaCY + ocaCY);
    const sumCaPY = fix(invPY + recPY + cashPY + stlaPY + ocaPY);
    ocaAdjCY = fix(totalCaTargetCY - sumCaCY);
    ocaAdjPY = fix(totalCaTargetPY - sumCaPY);
    if (Math.abs(ocaAdjCY) >= 0.005) ocaCY = fix(ocaCY + ocaAdjCY);
    if (Math.abs(ocaAdjPY) >= 0.005) ocaPY = fix(ocaPY + ocaAdjPY);
  }

  const totalCaCY = fix(invCY + recCY + cashCY + stlaCY + ocaCY);
  const totalCaPY = fix(invPY + recPY + cashPY + stlaPY + ocaPY);
  const totalAssetsCY = fix(totalNcaCY + totalCaCY);
  const totalAssetsPY = fix(totalNcaPY + totalCaPY);

  return {
    bs: {
      capitalAccountCY: capCY,
      capitalAccountPY: capPY,
      reservesCY: resCY,
      reservesPY: resPY,
      totalEquityCY: totalEqCY,
      totalEquityPY: totalEqPY,
      longTermBorrowingsCY: ltbCY,
      longTermBorrowingsPY: ltbPY,
      deferredTaxLiabCY: dtlCY,
      deferredTaxLiabPY: dtlPY,
      totalNonCurrentLiabCY: totalNclCY,
      totalNonCurrentLiabPY: totalNclPY,
      shortTermBorrowingsCY: stbCY,
      shortTermBorrowingsPY: stbPY,
      tradePayablesCY: tpCY,
      tradePayablesPY: tpPY,
      otherCurrentLiabCY: oclCY,
      otherCurrentLiabPY: oclPY,
      shortTermProvisionsCY: stpCY,
      shortTermProvisionsPY: stpPY,
      totalCurrentLiabCY: totalClCY,
      totalCurrentLiabPY: totalClPY,
      totalEquityAndLiabilitiesCY: totalEqLiabCY,
      totalEquityAndLiabilitiesPY: totalEqLiabPY,
      ppeCY,
      ppePY,
      nonCurrentInvestmentsCY: nciCY,
      nonCurrentInvestmentsPY: nciPY,
      longTermLoansAdvCY: ltlaCY,
      longTermLoansAdvPY: ltlaPY,
      totalNonCurrentAssetsCY: totalNcaCY,
      totalNonCurrentAssetsPY: totalNcaPY,
      inventoriesCY: invCY,
      inventoriesPY: invPY,
      tradeReceivablesCY: recCY,
      tradeReceivablesPY: recPY,
      cashAndBankCY: cashCY,
      cashAndBankPY: cashPY,
      shortTermLoansAdvCY: stlaCY,
      shortTermLoansAdvPY: stlaPY,
      otherCurrentAssetsCY: ocaCY,
      otherCurrentAssetsPY: ocaPY,
      totalCurrentAssetsCY: totalCaCY,
      totalCurrentAssetsPY: totalCaPY,
      totalAssetsCY,
      totalAssetsPY,
    },
    pnl: {
      revenueFromOpsCY: revOpsCY,
      revenueFromOpsPY: revOpsPY,
      otherIncomeCY: otherIncCY,
      otherIncomePY: otherIncPY,
      totalIncomeCY: totalIncCY,
      totalIncomePY: totalIncPY,
      costOfMaterialsCY: costCY,
      costOfMaterialsPY: costPY,
      changesInInventoriesCY: chgInvCY,
      changesInInventoriesPY: chgInvPY,
      employeeBenefitCY: empCY,
      employeeBenefitPY: empPY,
      financeCostsCY: finCY,
      financeCostsPY: finPY,
      depreciationCY: depCY,
      depreciationPY: depPY,
      otherExpensesCY: otherExpCY,
      otherExpensesPY: otherExpPY,
      totalExpensesBeforeTaxCY: totalExpCY,
      totalExpensesBeforeTaxPY: totalExpPY,
      pbtCY,
      pbtPY,
      taxExpenseCY: taxCY,
      taxExpensePY: taxPY,
      netProfitCY,
      netProfitPY,
    },
    adjustments: {
      otherExpenses: makeBadge(expAdjCY, expAdjPY),
      otherCurrentAssets: makeBadge(ocaAdjCY, ocaAdjPY),
      otherCurrentLiab: makeBadge(oclAdjCY, oclAdjPY),
      otherIncome: makeBadge(incAdjCY, incAdjPY),
    },
  };
}
