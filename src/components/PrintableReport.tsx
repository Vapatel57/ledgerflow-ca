import React from 'react';
import { EntityConfig } from '../types/accounting';
import { FinancialStatementsBundle } from '../utils/financialEngine';
import { formatStatementAmount, getUnitLabel } from '../utils/formatters';

interface PrintableReportProps {
  config: EntityConfig;
  bundle: FinancialStatementsBundle;
}

export const PrintableReport: React.FC<PrintableReportProps> = ({
  config,
  bundle,
}) => {
  const { balanceSheet: bs, pnl, cashFlow: cf, notes, capitalMovement, noteNumberBySubHead } =
    bundle;
  const unitLabel = getUnitLabel(config.roundingUnit);
  const fmt = (n: number, dashZero = false) =>
    formatStatementAmount(n, config.roundingUnit, dashZero);

  const noteNo = (sub: keyof typeof noteNumberBySubHead) =>
    noteNumberBySubHead[sub] ?? '—';

  const SignatureBlock = () => (
    <div className="print-avoid-break mt-8 border-t border-slate-300 pt-4 text-[9.5pt] text-slate-800">
      <p className="italic font-medium">
        &ldquo;As per our report of even date attached&rdquo;
      </p>
      <div className="mt-4 grid grid-cols-2 gap-8">
        <div>
          <div className="font-bold">For {config.signatory.firmName}</div>
          <div>Chartered Accountants</div>
          <div>Firm Reg. No.: {config.signatory.frn}</div>
          <div className="mt-10 font-semibold">{config.signatory.partnerName}</div>
          <div>Partner</div>
          <div>Membership No.: {config.signatory.membershipNo}</div>
          <div>UDIN: {config.signatory.udin}</div>
        </div>
        <div className="text-right">
          <div className="font-bold">For {config.clientName}</div>
          <div>{config.entityType}</div>
          <div className="mt-12 font-semibold">
            {bs.isCompany
              ? 'Director / Authorised Signatory'
              : 'Proprietor / Partner'}
          </div>
          <div>Place: {config.signatory.place}</div>
          <div>Date: {config.signatory.signDate}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="print-only text-slate-900">
      {/* PAGE 1: BALANCE SHEET */}
      <div>
        <div className="border-b-2 border-slate-900 pb-2 text-center">
          <h1 className="text-lg font-bold uppercase tracking-wide">
            {config.clientName}
          </h1>
          <p className="text-xs text-slate-600">{config.entityType}</p>
          <h2 className="mt-1 text-sm font-bold">
            Balance Sheet as at 31st March ({config.currentFy})
          </h2>
          <p className="text-[10px] text-slate-600">
            Prepared in accordance with{' '}
            {bs.isCompany
              ? 'Schedule III of the Companies Act, 2013'
              : 'ICAI Guidance Note on Financial Statements of Non-Corporate Entities & LLPs'}{' '}
            • {unitLabel}
          </p>
        </div>

        <table className="mt-3 w-full border-collapse text-[9.5pt]">
          <thead>
            <tr className="border-y border-slate-800 bg-slate-100 font-bold">
              <th className="py-1.5 px-2 text-left">Particulars</th>
              <th className="py-1.5 px-2 text-center w-16">Note</th>
              <th className="py-1.5 px-2 text-right w-28">{config.currentFy}</th>
              <th className="py-1.5 px-2 text-right w-28">{config.previousFy}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="font-bold bg-slate-50">
              <td colSpan={4} className="py-1 px-2">I. EQUITY AND LIABILITIES</td>
            </tr>
            <tr className="font-semibold">
              <td colSpan={4} className="py-1 px-2">1. {bs.equitySectionTitle}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(a) {bs.capitalLabel}</td>
              <td className="py-1 px-2 text-center">{noteNo('Capital Account')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.capitalAccountCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.capitalAccountPY)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(b) Reserves and Surplus</td>
              <td className="py-1 px-2 text-center">{noteNo('Reserves & Surplus')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.reservesCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.reservesPY)}</td>
            </tr>
            <tr className="font-semibold border-t border-slate-300">
              <td className="py-1 px-2 pl-4">Sub-total</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalEquityCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalEquityPY)}</td>
            </tr>

            <tr className="font-semibold">
              <td colSpan={4} className="py-1 px-2">2. Non-Current Liabilities</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(a) Long-Term Borrowings</td>
              <td className="py-1 px-2 text-center">{noteNo('Long-Term Borrowings')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.longTermBorrowingsCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.longTermBorrowingsPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(b) Deferred Tax Liabilities</td>
              <td className="py-1 px-2 text-center">{noteNo('Deferred Tax Liabilities')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.deferredTaxLiabCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.deferredTaxLiabPY, true)}</td>
            </tr>
            <tr className="font-semibold border-t border-slate-300">
              <td className="py-1 px-2 pl-4">Sub-total</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalNonCurrentLiabCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalNonCurrentLiabPY)}</td>
            </tr>

            <tr className="font-semibold">
              <td colSpan={4} className="py-1 px-2">3. Current Liabilities</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(a) Short-Term Borrowings</td>
              <td className="py-1 px-2 text-center">{noteNo('Short-Term Borrowings')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.shortTermBorrowingsCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.shortTermBorrowingsPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(b) Trade Payables (MSME &amp; Others)</td>
              <td className="py-1 px-2 text-center">{noteNo('Trade Payables (MSME / Others)')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.tradePayablesCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.tradePayablesPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(c) Other Current Liabilities</td>
              <td className="py-1 px-2 text-center">{noteNo('Other Current Liabilities')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.otherCurrentLiabCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.otherCurrentLiabPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(d) Short-Term Provisions</td>
              <td className="py-1 px-2 text-center">{noteNo('Short-Term Provisions')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.shortTermProvisionsCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.shortTermProvisionsPY, true)}</td>
            </tr>
            <tr className="font-semibold border-t border-slate-300">
              <td className="py-1 px-2 pl-4">Sub-total</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalCurrentLiabCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalCurrentLiabPY)}</td>
            </tr>

            <tr className="border-y-2 border-slate-900 font-bold bg-slate-100">
              <td className="py-1.5 px-2">TOTAL EQUITY AND LIABILITIES</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">{fmt(bs.totalEquityAndLiabilitiesCY)}</td>
              <td className="py-1.5 px-2 text-right tabular-nums">{fmt(bs.totalEquityAndLiabilitiesPY)}</td>
            </tr>

            <tr className="font-bold bg-slate-50">
              <td colSpan={4} className="py-1 px-2 pt-2">II. ASSETS</td>
            </tr>
            <tr className="font-semibold">
              <td colSpan={4} className="py-1 px-2">1. Non-Current Assets</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(a) Property, Plant &amp; Equipment (Net)</td>
              <td className="py-1 px-2 text-center">{noteNo('Property, Plant & Equipment (PPE)')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.ppeCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.ppePY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(b) Non-Current Investments</td>
              <td className="py-1 px-2 text-center">{noteNo('Non-Current Investments')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.nonCurrentInvestmentsCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.nonCurrentInvestmentsPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(c) Long-Term Loans &amp; Advances</td>
              <td className="py-1 px-2 text-center">{noteNo('Long-Term Loans & Advances')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.longTermLoansAdvCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.longTermLoansAdvPY, true)}</td>
            </tr>
            <tr className="font-semibold border-t border-slate-300">
              <td className="py-1 px-2 pl-4">Sub-total</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalNonCurrentAssetsCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalNonCurrentAssetsPY)}</td>
            </tr>

            <tr className="font-semibold">
              <td colSpan={4} className="py-1 px-2">2. Current Assets</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(a) Inventories</td>
              <td className="py-1 px-2 text-center">{noteNo('Inventories')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.inventoriesCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.inventoriesPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(b) Trade Receivables</td>
              <td className="py-1 px-2 text-center">{noteNo('Trade Receivables')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.tradeReceivablesCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.tradeReceivablesPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(c) Cash and Cash Equivalents</td>
              <td className="py-1 px-2 text-center">{noteNo('Cash & Cash Equivalents')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.cashAndBankCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.cashAndBankPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(d) Short-Term Loans &amp; Advances</td>
              <td className="py-1 px-2 text-center">{noteNo('Short-Term Loans & Advances')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.shortTermLoansAdvCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.shortTermLoansAdvPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">(e) Other Current Assets</td>
              <td className="py-1 px-2 text-center">{noteNo('Other Current Assets')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.otherCurrentAssetsCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.otherCurrentAssetsPY, true)}</td>
            </tr>
            <tr className="font-semibold border-t border-slate-300">
              <td className="py-1 px-2 pl-4">Sub-total</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalCurrentAssetsCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(bs.totalCurrentAssetsPY)}</td>
            </tr>

            <tr className="border-y-2 border-slate-900 font-bold bg-slate-100">
              <td className="py-1.5 px-2">TOTAL ASSETS</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">{fmt(bs.totalAssetsCY)}</td>
              <td className="py-1.5 px-2 text-right tabular-nums">{fmt(bs.totalAssetsPY)}</td>
            </tr>
          </tbody>
        </table>
        <SignatureBlock />
      </div>

      {/* PAGE 2: STATEMENT OF P&L & CASH FLOW */}
      <div className="print-break-before">
        <div className="border-b-2 border-slate-900 pb-2 text-center">
          <h1 className="text-base font-bold uppercase">{config.clientName}</h1>
          <h2 className="text-sm font-bold">
            Statement of Profit and Loss for {config.currentFy}
          </h2>
          <p className="text-[10px] text-slate-600">{unitLabel}</p>
        </div>

        <table className="mt-3 w-full border-collapse text-[9.5pt]">
          <thead>
            <tr className="border-y border-slate-800 bg-slate-100 font-bold">
              <th className="py-1.5 px-2 text-left">Particulars</th>
              <th className="py-1.5 px-2 text-center w-16">Note</th>
              <th className="py-1.5 px-2 text-right w-28">{config.currentFy}</th>
              <th className="py-1.5 px-2 text-right w-28">{config.previousFy}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-1 px-2">I. Revenue from Operations</td>
              <td className="py-1 px-2 text-center">{noteNo('Revenue from Operations')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.revenueFromOpsCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.revenueFromOpsPY)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2">II. Other Income</td>
              <td className="py-1 px-2 text-center">{noteNo('Other Income')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.otherIncomeCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.otherIncomePY, true)}</td>
            </tr>
            <tr className="font-bold border-t border-slate-300 bg-slate-50">
              <td className="py-1 px-2">III. Total Income (I + II)</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.totalIncomeCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.totalIncomePY)}</td>
            </tr>
            <tr className="font-semibold">
              <td colSpan={4} className="py-1 px-2">IV. Expenses</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">Cost of Materials / Purchases</td>
              <td className="py-1 px-2 text-center">{noteNo('Cost of Materials / Purchases')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.costOfMaterialsCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.costOfMaterialsPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">Changes in Inventories</td>
              <td className="py-1 px-2 text-center">{noteNo('Changes in Inventories')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.changesInInventoriesCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.changesInInventoriesPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">Employee Benefit Expenses</td>
              <td className="py-1 px-2 text-center">{noteNo('Employee Benefit Expenses')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.employeeBenefitCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.employeeBenefitPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">Finance Costs</td>
              <td className="py-1 px-2 text-center">{noteNo('Finance Costs')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.financeCostsCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.financeCostsPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">Depreciation &amp; Amortisation</td>
              <td className="py-1 px-2 text-center">{noteNo('Depreciation & Amortisation')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.depreciationCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.depreciationPY, true)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2 pl-6">Other Expenses</td>
              <td className="py-1 px-2 text-center">{noteNo('Other Expenses')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.otherExpensesCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.otherExpensesPY, true)}</td>
            </tr>
            <tr className="font-semibold border-t border-slate-300">
              <td className="py-1 px-2">Total Expenses (IV)</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.totalExpensesBeforeTaxCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.totalExpensesBeforeTaxPY)}</td>
            </tr>
            <tr className="font-semibold">
              <td className="py-1 px-2">V. Profit Before Tax (III - IV)</td>
              <td />
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.pbtCY)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.pbtPY)}</td>
            </tr>
            <tr>
              <td className="py-1 px-2">VI. Tax Expense</td>
              <td className="py-1 px-2 text-center">{noteNo('Tax Expense')}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.taxExpenseCY, true)}</td>
              <td className="py-1 px-2 text-right tabular-nums">{fmt(pnl.taxExpensePY, true)}</td>
            </tr>
            <tr className="border-y-2 border-slate-900 font-bold bg-slate-100">
              <td className="py-1.5 px-2">VII. Net Profit / (Loss) for the Year (V - VI)</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">{fmt(pnl.netProfitCY)}</td>
              <td className="py-1.5 px-2 text-right tabular-nums">{fmt(pnl.netProfitPY)}</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-6">
          <h3 className="text-sm font-bold border-b border-slate-800 pb-1">
            Cash Flow Statement (Indirect Method) — {config.currentFy} {unitLabel}
          </h3>
          <table className="mt-2 w-full border-collapse text-[9pt]">
            <tbody>
              <tr className="font-semibold">
                <td className="py-1 px-2">A. Net Cash from Operating Activities</td>
                <td className="py-1 px-2 text-right tabular-nums w-32">{fmt(cf.netCashOperating)}</td>
              </tr>
              <tr className="font-semibold">
                <td className="py-1 px-2">B. Net Cash from Investing Activities</td>
                <td className="py-1 px-2 text-right tabular-nums">{fmt(cf.netCashInvesting)}</td>
              </tr>
              <tr className="font-semibold">
                <td className="py-1 px-2">C. Net Cash from Financing Activities</td>
                <td className="py-1 px-2 text-right tabular-nums">{fmt(cf.netCashFinancing)}</td>
              </tr>
              <tr className="border-t border-slate-300 font-semibold">
                <td className="py-1 px-2">Net Increase / (Decrease) in Cash &amp; Cash Equivalents</td>
                <td className="py-1 px-2 text-right tabular-nums">{fmt(cf.netIncreaseInCash)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">Opening Cash &amp; Cash Equivalents ({config.previousFy})</td>
                <td className="py-1 px-2 text-right tabular-nums">{fmt(cf.openingCash)}</td>
              </tr>
              <tr className="border-y-2 border-slate-900 font-bold bg-slate-100">
                <td className="py-1 px-2">Closing Cash &amp; Cash Equivalents ({config.currentFy})</td>
                <td className="py-1 px-2 text-right tabular-nums">{fmt(cf.closingCashComputed)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <SignatureBlock />
      </div>

      {/* PAGE 3+: NOTES TO ACCOUNTS */}
      <div className="print-break-before">
        <div className="border-b-2 border-slate-900 pb-2 text-center">
          <h1 className="text-base font-bold uppercase">{config.clientName}</h1>
          <h2 className="text-sm font-bold">
            Notes Forming Part of Financial Statements ({config.currentFy})
          </h2>
          <p className="text-[10px] text-slate-600">{unitLabel}</p>
        </div>

        {!bs.isCompany && (
          <div className="print-avoid-break mt-4 border border-slate-300 p-3">
            <h3 className="text-xs font-bold uppercase">
              Capital Account Movement Schedule
            </h3>
            <table className="mt-1.5 w-full border-collapse text-[9pt]">
              <thead>
                <tr className="border-b border-slate-300 font-semibold">
                  <th className="py-1 text-left">Particulars</th>
                  <th className="py-1 text-right w-28">{config.currentFy}</th>
                  <th className="py-1 text-right w-28">{config.previousFy}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-0.5">Opening Balance</td>
                  <td className="py-0.5 text-right tabular-nums">{fmt(capitalMovement.openingCY)}</td>
                  <td className="py-0.5 text-right tabular-nums">{fmt(capitalMovement.openingPY)}</td>
                </tr>
                <tr>
                  <td className="py-0.5">Add: Net Profit for the Year</td>
                  <td className="py-0.5 text-right tabular-nums">{fmt(capitalMovement.netProfitCY)}</td>
                  <td className="py-0.5 text-right tabular-nums">{fmt(capitalMovement.netProfitPY)}</td>
                </tr>
                <tr>
                  <td className="py-0.5">Less: Drawings</td>
                  <td className="py-0.5 text-right tabular-nums">{fmt(-capitalMovement.drawingsCY)}</td>
                  <td className="py-0.5 text-right tabular-nums">{fmt(-capitalMovement.drawingsPY)}</td>
                </tr>
                <tr className="border-t border-slate-800 font-bold">
                  <td className="py-1">Closing Balance</td>
                  <td className="py-1 text-right tabular-nums">{fmt(capitalMovement.closingCY)}</td>
                  <td className="py-1 text-right tabular-nums">{fmt(capitalMovement.closingPY)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4">
          {notes.map((note) => (
            <div
              key={note.noteNumber}
              className="print-avoid-break border border-slate-300 p-2.5"
            >
              <div className="flex justify-between border-b border-slate-300 pb-1 text-xs font-bold">
                <span>
                  Note {note.noteNumber}: {note.title}
                </span>
                <span className="font-normal text-slate-600">{note.head}</span>
              </div>
              <table className="mt-1 w-full border-collapse text-[8.5pt]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-0.5 text-left">Particulars</th>
                    <th className="py-0.5 text-right w-24">{config.currentFy}</th>
                    <th className="py-0.5 text-right w-24">{config.previousFy}</th>
                  </tr>
                </thead>
                <tbody>
                  {note.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-0.5">{item.ledgerName}</td>
                      <td className="py-0.5 text-right tabular-nums">
                        {fmt(item.cyAmount, true)}
                      </td>
                      <td className="py-0.5 text-right tabular-nums">
                        {fmt(item.pyAmount, true)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-slate-800 font-bold">
                    <td className="py-1">Total</td>
                    <td className="py-1 text-right tabular-nums">{fmt(note.cyTotal)}</td>
                    <td className="py-1 text-right tabular-nums">{fmt(note.pyTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>

        <SignatureBlock />
      </div>
    </div>
  );
};
