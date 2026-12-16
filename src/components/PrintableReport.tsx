import React from 'react';
import { EntityConfig } from '../types/accounting';
import { FinancialStatementsBundle } from '../utils/financialEngine';
import {
  computeRoundedStatements,
  formatScaledValue,
} from '../utils/roundingEngine';
import { formatStatementAmount, getUnitLabel } from '../utils/formatters';

interface PrintableReportProps {
  config: EntityConfig;
  bundle: FinancialStatementsBundle;
  includeCashFlow?: boolean;
  hideZeroRows?: boolean;
}

export const PrintableReport: React.FC<PrintableReportProps> = ({
  config,
  bundle,
  includeCashFlow = true,
  hideZeroRows = false,
}) => {
  const { balanceSheet: bs, cashFlow: cf, notes, capitalMovement, noteNumberBySubHead } =
    bundle;
  const rounded = computeRoundedStatements(bundle, config.roundingUnit);
  const rbs = rounded.bs;
  const rpnl = rounded.pnl;
  const unitLabel = getUnitLabel(config.roundingUnit);
  const fmt = (n: number, dashZero = false) =>
    formatStatementAmount(n, config.roundingUnit, dashZero);
  const fmtScaled = (n: number, dashZero = false) =>
    formatScaledValue(n, config.roundingUnit, dashZero);
  const showFaceRow = (cy: number, py: number) =>
    !hideZeroRows || Math.abs(cy) >= 0.005 || Math.abs(py) >= 0.005;

  const noteNo = (sub: keyof typeof noteNumberBySubHead) =>
    noteNumberBySubHead[sub] ?? '—';

  const entityDisplayName = (config.clientName || 'ENTITY NAME').trim();
  const frameworkLabel = bs.isCompany
    ? 'Prepared in accordance with Schedule III of the Companies Act, 2013'
    : `Prepared in accordance with ICAI Guidance Note on Financial Statements of ${config.entityType}`;

  const StatementHeader: React.FC<{
    title: string;
    subtitle?: string;
  }> = ({ title, subtitle }) => (
    <div className="mb-2.5 border-t-[3px] border-slate-900 pt-2">
      <div className="flex items-start justify-between gap-4 border-b border-slate-400 pb-2">
        <div>
          <h1 className="text-[13pt] font-bold uppercase tracking-wide text-slate-900 leading-tight">
            {entityDisplayName}
          </h1>
          <div className="mt-0.5 text-[8pt] font-medium text-slate-600">
            {config.entityType}
            {config.panOrCin ? ` • PAN / CIN: ${config.panOrCin}` : ''}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10.5pt] font-bold text-slate-900 leading-tight">
            {title}
          </div>
          <div className="mt-0.5 text-[8pt] text-slate-600">
            {subtitle || frameworkLabel}
          </div>
        </div>
      </div>
      <div className="mt-1 flex items-center justify-between text-[7.8pt] text-slate-600">
        <span>{frameworkLabel}</span>
        <span className="font-semibold text-slate-800">{unitLabel}</span>
      </div>
    </div>
  );

  const SignatureBlock: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
    const firmDisplay = config.signatory.firmName?.trim() || '__________________________';
    const frnDisplay = config.signatory.frn?.trim() || '_____________';
    const partnerDisplay = config.signatory.partnerName?.trim() || '______________________';
    const memDisplay = config.signatory.membershipNo?.trim() || '__________';
    const udinDisplay = config.signatory.udin?.trim() || '__________________';
    const placeDisplay = config.signatory.place?.trim() || '______________';
    const dateDisplay = config.signatory.signDate?.trim() || '______________';

    return (
      <div
        className={`print-avoid-break border-t border-slate-400 text-[8.2pt] text-slate-800 ${
          compact ? 'mt-3 pt-2' : 'mt-5 pt-3'
        }`}
      >
        <p className="italic font-medium text-slate-700">
          &ldquo;As per our report of even date attached&rdquo;
        </p>
        <div className={`grid grid-cols-2 gap-10 ${compact ? 'mt-1.5' : 'mt-2.5'}`}>
          <div>
            <div className="font-bold text-slate-900">
              For {firmDisplay}
            </div>
            <div className="text-slate-600">Chartered Accountants</div>
            <div className="text-slate-600">Firm Reg. No. (FRN): {frnDisplay}</div>
            <div
              className={`inline-block border-t border-slate-500 pt-1 font-semibold text-slate-900 ${
                compact ? 'mt-6' : 'mt-8'
              }`}
            >
              {partnerDisplay}
            </div>
            <div className="text-slate-600">
              Partner • M. No.: {memDisplay}
            </div>
            <div className="text-slate-600">UDIN: {udinDisplay}</div>
          </div>

          <div className="text-right">
            <div className="font-bold uppercase text-slate-900">
              For {entityDisplayName}
            </div>
            <div className="text-slate-600">{config.entityType}</div>
            <div
              className={`inline-block border-t border-slate-500 pt-1 font-semibold text-slate-900 ${
                compact ? 'mt-9' : 'mt-11'
              }`}
            >
              {bs.isCompany
                ? 'Director / Authorised Signatory'
                : 'Proprietor / Partner'}
            </div>
            <div className="text-slate-600">Place: {placeDisplay}</div>
            <div className="text-slate-600">Date: {dateDisplay}</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="print-only text-slate-900">
      {/* =================================================================== */}
      {/* PAGE 1: BALANCE SHEET (Engineered to fit cleanly on 1 A4 page)      */}
      {/* =================================================================== */}
      <div>
        <StatementHeader
          title={`Balance Sheet as at 31st March, ${config.currentFy}`}
          subtitle={`Comparative Figures as at 31st March, ${config.previousFy}`}
        />

        <table className="w-full border-collapse text-[8.7pt] leading-snug">
          <thead>
            <tr className="border-y-[1.5px] border-slate-900 bg-slate-100 text-[8.2pt] font-bold uppercase tracking-wider text-slate-900">
              <th className="py-1.5 px-2 text-left">Particulars</th>
              <th className="py-1.5 px-2 text-center w-14">Note</th>
              <th className="py-1.5 px-2 text-right w-28">
                As at 31.03.{config.currentFy}
              </th>
              <th className="py-1.5 px-2 text-right w-28">
                As at 31.03.{config.previousFy}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-slate-900/5 font-bold uppercase tracking-wide text-slate-900 text-[8.2pt]">
              <td colSpan={4} className="py-1 px-2 border-b border-slate-300">
                I. Equity and Liabilities
              </td>
            </tr>
            <tr className="font-semibold text-slate-800">
              <td colSpan={4} className="pt-1 pb-0.5 px-2">
                1. {bs.equitySectionTitle}
              </td>
            </tr>
            {showFaceRow(rbs.capitalAccountCY, rbs.capitalAccountPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(a) {bs.capitalLabel}</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Capital Account')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.capitalAccountCY)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.capitalAccountPY)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.reservesCY, rbs.reservesPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(b) Reserves and Surplus</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Reserves & Surplus')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.reservesCY)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.reservesPY)}
                </td>
              </tr>
            )}
            <tr className="font-semibold border-t border-slate-300 bg-slate-50/70">
              <td className="py-[3px] px-2 pl-4">
                Sub-total — {bs.equitySectionTitle}
              </td>
              <td />
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalEquityCY)}
              </td>
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalEquityPY)}
              </td>
            </tr>

            <tr className="font-semibold text-slate-800">
              <td colSpan={4} className="pt-1 pb-0.5 px-2">
                2. Non-Current Liabilities
              </td>
            </tr>
            {showFaceRow(rbs.longTermBorrowingsCY, rbs.longTermBorrowingsPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(a) Long-Term Borrowings</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Long-Term Borrowings')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.longTermBorrowingsCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.longTermBorrowingsPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.deferredTaxLiabCY, rbs.deferredTaxLiabPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">
                  (b) Deferred Tax Liabilities (Net)
                </td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Deferred Tax Liabilities')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.deferredTaxLiabCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.deferredTaxLiabPY, true)}
                </td>
              </tr>
            )}
            <tr className="font-semibold border-t border-slate-300 bg-slate-50/70">
              <td className="py-[3px] px-2 pl-4">
                Sub-total — Non-Current Liabilities
              </td>
              <td />
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalNonCurrentLiabCY)}
              </td>
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalNonCurrentLiabPY)}
              </td>
            </tr>

            <tr className="font-semibold text-slate-800">
              <td colSpan={4} className="pt-1 pb-0.5 px-2">
                3. Current Liabilities
              </td>
            </tr>
            {showFaceRow(rbs.shortTermBorrowingsCY, rbs.shortTermBorrowingsPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(a) Short-Term Borrowings</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Short-Term Borrowings')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.shortTermBorrowingsCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.shortTermBorrowingsPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.tradePayablesCY, rbs.tradePayablesPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">
                  (b) Trade Payables (MSME &amp; Others)
                </td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Trade Payables (MSME / Others)')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.tradePayablesCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.tradePayablesPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.otherCurrentLiabCY, rbs.otherCurrentLiabPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(c) Other Current Liabilities</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Other Current Liabilities')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.otherCurrentLiabCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.otherCurrentLiabPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.shortTermProvisionsCY, rbs.shortTermProvisionsPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(d) Short-Term Provisions</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Short-Term Provisions')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.shortTermProvisionsCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.shortTermProvisionsPY, true)}
                </td>
              </tr>
            )}
            <tr className="font-semibold border-t border-slate-300 bg-slate-50/70">
              <td className="py-[3px] px-2 pl-4">Sub-total — Current Liabilities</td>
              <td />
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalCurrentLiabCY)}
              </td>
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalCurrentLiabPY)}
              </td>
            </tr>

            <tr className="border-t-[1.5px] border-b-[3px] border-double border-slate-900 font-bold bg-slate-100">
              <td className="py-1.5 px-2">TOTAL EQUITY AND LIABILITIES</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalEquityAndLiabilitiesCY)}
              </td>
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalEquityAndLiabilitiesPY)}
              </td>
            </tr>

            <tr className="bg-slate-900/5 font-bold uppercase tracking-wide text-slate-900 text-[8.2pt]">
              <td colSpan={4} className="py-1 px-2 border-y border-slate-300">
                II. Assets
              </td>
            </tr>
            <tr className="font-semibold text-slate-800">
              <td colSpan={4} className="pt-1 pb-0.5 px-2">
                1. Non-Current Assets
              </td>
            </tr>
            {showFaceRow(rbs.ppeCY, rbs.ppePY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">
                  (a) Property, Plant &amp; Equipment (Net Block)
                </td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Property, Plant & Equipment (PPE)')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.ppeCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.ppePY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.nonCurrentInvestmentsCY, rbs.nonCurrentInvestmentsPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(b) Non-Current Investments</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Non-Current Investments')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.nonCurrentInvestmentsCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.nonCurrentInvestmentsPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.longTermLoansAdvCY, rbs.longTermLoansAdvPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">
                  (c) Long-Term Loans &amp; Advances
                </td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Long-Term Loans & Advances')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.longTermLoansAdvCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.longTermLoansAdvPY, true)}
                </td>
              </tr>
            )}
            <tr className="font-semibold border-t border-slate-300 bg-slate-50/70">
              <td className="py-[3px] px-2 pl-4">
                Sub-total — Non-Current Assets
              </td>
              <td />
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalNonCurrentAssetsCY)}
              </td>
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalNonCurrentAssetsPY)}
              </td>
            </tr>

            <tr className="font-semibold text-slate-800">
              <td colSpan={4} className="pt-1 pb-0.5 px-2">
                2. Current Assets
              </td>
            </tr>
            {showFaceRow(rbs.inventoriesCY, rbs.inventoriesPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(a) Inventories</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Inventories')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.inventoriesCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.inventoriesPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.tradeReceivablesCY, rbs.tradeReceivablesPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(b) Trade Receivables</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Trade Receivables')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.tradeReceivablesCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.tradeReceivablesPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.cashAndBankCY, rbs.cashAndBankPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">
                  (c) Cash and Cash Equivalents
                </td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Cash & Cash Equivalents')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.cashAndBankCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.cashAndBankPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.shortTermLoansAdvCY, rbs.shortTermLoansAdvPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">
                  (d) Short-Term Loans &amp; Advances
                </td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Short-Term Loans & Advances')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.shortTermLoansAdvCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.shortTermLoansAdvPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rbs.otherCurrentAssetsCY, rbs.otherCurrentAssetsPY) && (
              <tr>
                <td className="py-[2.5px] px-2 pl-6">(e) Other Current Assets</td>
                <td className="py-[2.5px] px-2 text-center font-medium text-slate-700">
                  {noteNo('Other Current Assets')}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums">
                  {fmtScaled(rbs.otherCurrentAssetsCY, true)}
                </td>
                <td className="py-[2.5px] px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rbs.otherCurrentAssetsPY, true)}
                </td>
              </tr>
            )}
            <tr className="font-semibold border-t border-slate-300 bg-slate-50/70">
              <td className="py-[3px] px-2 pl-4">Sub-total — Current Assets</td>
              <td />
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalCurrentAssetsCY)}
              </td>
              <td className="py-[3px] px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalCurrentAssetsPY)}
              </td>
            </tr>

            <tr className="border-t-[1.5px] border-b-[3px] border-double border-slate-900 font-bold bg-slate-100">
              <td className="py-1.5 px-2">TOTAL ASSETS</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalAssetsCY)}
              </td>
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rbs.totalAssetsPY)}
              </td>
            </tr>
          </tbody>
        </table>

        <SignatureBlock compact />
      </div>

      {/* =================================================================== */}
      {/* PAGE 2: STATEMENT OF PROFIT AND LOSS                                */}
      {/* =================================================================== */}
      <div className="print-break-before">
        <StatementHeader
          title={`Statement of Profit and Loss for the Year Ended 31st March, ${config.currentFy}`}
          subtitle={`Comparative Period: FY ${config.previousFy}`}
        />

        <table className="w-full border-collapse text-[9pt] leading-snug">
          <thead>
            <tr className="border-y-[1.5px] border-slate-900 bg-slate-100 text-[8.3pt] font-bold uppercase tracking-wider text-slate-900">
              <th className="py-1.5 px-2 text-left">Particulars</th>
              <th className="py-1.5 px-2 text-center w-14">Note</th>
              <th className="py-1.5 px-2 text-right w-28">
                For FY {config.currentFy}
              </th>
              <th className="py-1.5 px-2 text-right w-28">
                For FY {config.previousFy}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {showFaceRow(rpnl.revenueFromOpsCY, rpnl.revenueFromOpsPY) && (
              <tr>
                <td className="py-1.5 px-2 font-medium">
                  I. Revenue from Operations
                </td>
                <td className="py-1.5 px-2 text-center font-medium text-slate-700">
                  {noteNo('Revenue from Operations')}
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums font-medium">
                  {fmtScaled(rpnl.revenueFromOpsCY)}
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.revenueFromOpsPY)}
                </td>
              </tr>
            )}
            {showFaceRow(rpnl.otherIncomeCY, rpnl.otherIncomePY) && (
              <tr>
                <td className="py-1.5 px-2 font-medium">II. Other Income</td>
                <td className="py-1.5 px-2 text-center font-medium text-slate-700">
                  {noteNo('Other Income')}
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums font-medium">
                  {fmtScaled(rpnl.otherIncomeCY, true)}
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.otherIncomePY, true)}
                </td>
              </tr>
            )}
            <tr className="font-bold border-t border-slate-400 bg-slate-50">
              <td className="py-1.5 px-2">III. Total Income (I + II)</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.totalIncomeCY)}
              </td>
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.totalIncomePY)}
              </td>
            </tr>

            <tr className="bg-slate-900/5 font-bold uppercase tracking-wide text-slate-800 text-[8.2pt]">
              <td colSpan={4} className="py-1 px-2">
                IV. Expenses
              </td>
            </tr>
            {showFaceRow(rpnl.costOfMaterialsCY, rpnl.costOfMaterialsPY) && (
              <tr>
                <td className="py-1 px-2 pl-6">
                  (a) Cost of Materials / Purchases
                </td>
                <td className="py-1 px-2 text-center font-medium text-slate-700">
                  {noteNo('Cost of Materials / Purchases')}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmtScaled(rpnl.costOfMaterialsCY, true)}
                </td>
                <td className="py-1 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.costOfMaterialsPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(
              rpnl.changesInInventoriesCY,
              rpnl.changesInInventoriesPY
            ) && (
              <tr>
                <td className="py-1 px-2 pl-6">
                  (b) Changes in Inventories of Stock-in-Trade
                </td>
                <td className="py-1 px-2 text-center font-medium text-slate-700">
                  {noteNo('Changes in Inventories')}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmtScaled(rpnl.changesInInventoriesCY, true)}
                </td>
                <td className="py-1 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.changesInInventoriesPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rpnl.employeeBenefitCY, rpnl.employeeBenefitPY) && (
              <tr>
                <td className="py-1 px-2 pl-6">
                  (c) Employee Benefit Expenses
                </td>
                <td className="py-1 px-2 text-center font-medium text-slate-700">
                  {noteNo('Employee Benefit Expenses')}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmtScaled(rpnl.employeeBenefitCY, true)}
                </td>
                <td className="py-1 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.employeeBenefitPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rpnl.financeCostsCY, rpnl.financeCostsPY) && (
              <tr>
                <td className="py-1 px-2 pl-6">(d) Finance Costs</td>
                <td className="py-1 px-2 text-center font-medium text-slate-700">
                  {noteNo('Finance Costs')}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmtScaled(rpnl.financeCostsCY, true)}
                </td>
                <td className="py-1 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.financeCostsPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rpnl.depreciationCY, rpnl.depreciationPY) && (
              <tr>
                <td className="py-1 px-2 pl-6">
                  (e) Depreciation &amp; Amortisation Expense
                </td>
                <td className="py-1 px-2 text-center font-medium text-slate-700">
                  {noteNo('Depreciation & Amortisation')}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmtScaled(rpnl.depreciationCY, true)}
                </td>
                <td className="py-1 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.depreciationPY, true)}
                </td>
              </tr>
            )}
            {showFaceRow(rpnl.otherExpensesCY, rpnl.otherExpensesPY) && (
              <tr>
                <td className="py-1 px-2 pl-6">(f) Other Expenses</td>
                <td className="py-1 px-2 text-center font-medium text-slate-700">
                  {noteNo('Other Expenses')}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmtScaled(rpnl.otherExpensesCY, true)}
                </td>
                <td className="py-1 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.otherExpensesPY, true)}
                </td>
              </tr>
            )}
            <tr className="font-semibold border-t border-slate-400 bg-slate-50">
              <td className="py-1.5 px-2">Total Expenses (IV)</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.totalExpensesBeforeTaxCY)}
              </td>
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.totalExpensesBeforeTaxPY)}
              </td>
            </tr>

            <tr className="font-bold">
              <td className="py-1.5 px-2">V. Profit Before Tax (III − IV)</td>
              <td />
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.pbtCY)}
              </td>
              <td className="py-1.5 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.pbtPY)}
              </td>
            </tr>
            {showFaceRow(rpnl.taxExpenseCY, rpnl.taxExpensePY) && (
              <tr>
                <td className="py-1.5 px-2">VI. Tax Expense</td>
                <td className="py-1.5 px-2 text-center font-medium text-slate-700">
                  {noteNo('Tax Expense')}
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums">
                  {fmtScaled(rpnl.taxExpenseCY, true)}
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums text-slate-700">
                  {fmtScaled(rpnl.taxExpensePY, true)}
                </td>
              </tr>
            )}
            <tr className="border-t-[1.5px] border-b-[3px] border-double border-slate-900 font-bold bg-slate-100">
              <td className="py-2 px-2">
                VII. Profit / (Loss) for the Year (V − VI)
              </td>
              <td />
              <td className="py-2 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.netProfitCY)}
              </td>
              <td className="py-2 px-2 text-right tabular-nums">
                {fmtScaled(rpnl.netProfitPY)}
              </td>
            </tr>
          </tbody>
        </table>

        <SignatureBlock />
      </div>

      {/* =================================================================== */}
      {/* PAGE 3: CASH FLOW STATEMENT (AS-3 / Ind AS 7 Indirect Method)       */}
      {/* =================================================================== */}
      {includeCashFlow && (
        <div className="print-break-before">
          <StatementHeader
            title={`Cash Flow Statement for the Year Ended 31st March, ${config.currentFy}`}
            subtitle="Indirect Method pursuant to Accounting Standard (AS-3) / Ind AS 7"
          />

          <table className="w-full border-collapse text-[8.8pt] leading-snug">
            <thead>
              <tr className="border-y-[1.5px] border-slate-900 bg-slate-100 text-[8.2pt] font-bold uppercase tracking-wider text-slate-900">
                <th className="py-1.5 px-2 text-left">Particulars</th>
                <th className="py-1.5 px-2 text-right w-36">
                  FY {config.currentFy}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-slate-900/5 font-bold uppercase text-[8.2pt] text-slate-900">
                <td colSpan={2} className="py-1 px-2">
                  A. Cash Flow from Operating Activities
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 font-medium">
                  Net Profit Before Tax (as per Statement of P&amp;L)
                </td>
                <td className="py-1 px-2 text-right tabular-nums font-medium">
                  {fmt(cf.pbtCY)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Add: Depreciation &amp; Amortisation Expense
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.depAdjustment, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Add: Finance Costs (Reclassified to Financing)
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.financeCostAdjustment, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Less: Interest Income (Reclassified to Investing)
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.interestIncomeAdjustment, true)}
                </td>
              </tr>
              <tr className="border-t border-slate-300 bg-slate-50/70 font-semibold">
                <td className="py-1 px-2 pl-4">
                  Operating Profit before Working Capital Changes
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.operatingProfitBeforeWC)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  (Increase) / Decrease in Inventories
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.changeInInventories, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  (Increase) / Decrease in Trade Receivables
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.changeInReceivables, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  (Increase) / Decrease in Short-Term Loans &amp; Other Current Assets
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.changeInSTLoansAdv + cf.changeInOtherCurrentAssets, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Increase / (Decrease) in Trade Payables
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.changeInTradePayables, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Increase / (Decrease) in Other Current Liabilities, Provisions &amp; DTL
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(
                    cf.changeInOtherCurrentLiab +
                      cf.changeInShortTermProvisions +
                      cf.changeInDTL,
                    true
                  )}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Less: Income Taxes Paid
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.taxesPaid, true)}
                </td>
              </tr>
              <tr className="border-t border-slate-400 bg-slate-100 font-bold">
                <td className="py-1.5 px-2">
                  Net Cash Generated from Operating Activities (A)
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums">
                  {fmt(cf.netCashOperating)}
                </td>
              </tr>

              <tr className="bg-slate-900/5 font-bold uppercase text-[8.2pt] text-slate-900">
                <td colSpan={2} className="py-1 px-2">
                  B. Cash Flow from Investing Activities
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Purchase / Additions to Property, Plant &amp; Equipment
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.purchaseOfPPE, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  (Increase) / Decrease in Non-Current Investments &amp; LT Advances
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.changeInNonCurrentInv + cf.changeInLTLoansAdv, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">Interest Received</td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.interestReceived, true)}
                </td>
              </tr>
              <tr className="border-t border-slate-400 bg-slate-100 font-bold">
                <td className="py-1.5 px-2">
                  Net Cash Used in Investing Activities (B)
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums">
                  {fmt(cf.netCashInvesting)}
                </td>
              </tr>

              <tr className="bg-slate-900/5 font-bold uppercase text-[8.2pt] text-slate-900">
                <td colSpan={2} className="py-1 px-2">
                  C. Cash Flow from Financing Activities
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Proceeds / (Repayment) of Long-Term &amp; Short-Term Borrowings
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(
                    cf.changeInLongTermBorrowings + cf.changeInShortTermBorrowings,
                    true
                  )}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Proceeds from Capital / Equity Movement &amp; Drawings
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.capitalAndDrawingsMovement, true)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 pl-6 text-slate-700">
                  Finance Costs Paid
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.financeCostPaid, true)}
                </td>
              </tr>
              <tr className="border-t border-slate-400 bg-slate-100 font-bold">
                <td className="py-1.5 px-2">
                  Net Cash Used in Financing Activities (C)
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums">
                  {fmt(cf.netCashFinancing)}
                </td>
              </tr>

              <tr className="font-semibold border-t border-slate-400">
                <td className="py-1 px-2">
                  Net Increase / (Decrease) in Cash &amp; Cash Equivalents (A + B + C)
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.netIncreaseInCash)}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 text-slate-700">
                  Cash &amp; Cash Equivalents at Beginning of Year (31.03.{config.previousFy})
                </td>
                <td className="py-1 px-2 text-right tabular-nums">
                  {fmt(cf.openingCash)}
                </td>
              </tr>
              <tr className="border-t-[1.5px] border-b-[3px] border-double border-slate-900 font-bold bg-slate-100">
                <td className="py-1.5 px-2">
                  Cash &amp; Cash Equivalents at End of Year (31.03.{config.currentFy})
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums">
                  {fmt(cf.closingCashComputed)}
                </td>
              </tr>
            </tbody>
          </table>

          <SignatureBlock compact />
        </div>
      )}

      {/* =================================================================== */}
      {/* PAGE 4+: NOTES FORMING PART OF FINANCIAL STATEMENTS                 */}
      {/* =================================================================== */}
      <div className="print-break-before">
        <StatementHeader
          title={`Notes Forming Part of Financial Statements (${config.currentFy})`}
          subtitle={`${notes.length} Active Sequential Schedules`}
        />

        {!bs.isCompany && (
          <div className="print-avoid-break mb-3.5 rounded border border-slate-300 overflow-hidden">
            <div className="bg-slate-100 border-b border-slate-300 px-3 py-1.5 text-[8.5pt] font-bold uppercase tracking-wide text-slate-900">
              Capital Account Movement Schedule ({config.entityType})
            </div>
            <table className="w-full border-collapse text-[8.5pt]">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50 font-semibold text-slate-700">
                  <th className="py-1 px-3 text-left">Particulars</th>
                  <th className="py-1 px-3 text-right w-28">{config.currentFy}</th>
                  <th className="py-1 px-3 text-right w-28">{config.previousFy}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-1 px-3">Opening Capital Balance</td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(capitalMovement.openingCY)}
                  </td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(capitalMovement.openingPY)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 px-3">Add: Net Profit for the Year</td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(capitalMovement.netProfitCY)}
                  </td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(capitalMovement.netProfitPY)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 px-3">Less: Drawings during the Year</td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(-capitalMovement.drawingsCY)}
                  </td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(-capitalMovement.drawingsPY)}
                  </td>
                </tr>
                <tr className="border-t border-slate-900 border-b-[3px] border-double bg-slate-50 font-bold">
                  <td className="py-1 px-3">Closing Capital Balance</td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(capitalMovement.closingCY)}
                  </td>
                  <td className="py-1 px-3 text-right tabular-nums">
                    {fmt(capitalMovement.closingPY)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 items-start">
          {notes.map((note) => (
            <div
              key={note.noteNumber}
              className="print-avoid-break rounded border border-slate-300 overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-300 bg-slate-100 px-2.5 py-1.5 text-[8pt] font-bold text-slate-900">
                <span>
                  Note {note.noteNumber}: {note.title}
                </span>
                <span className="font-medium text-slate-600 text-[7.2pt]">
                  {note.head}
                </span>
              </div>
              <table className="w-full border-collapse text-[8pt]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-[7.5pt]">
                    <th className="py-1 px-2.5 text-left">Particulars</th>
                    <th className="py-1 px-2 text-right w-20">{config.currentFy}</th>
                    <th className="py-1 px-2.5 text-right w-20">{config.previousFy}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {note.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-1 px-2.5 text-slate-800">
                        {item.ledgerName}
                      </td>
                      <td className="py-1 px-2 text-right tabular-nums">
                        {fmt(item.cyAmount, true)}
                      </td>
                      <td className="py-1 px-2.5 text-right tabular-nums text-slate-700">
                        {fmt(item.pyAmount, true)}
                      </td>
                    </tr>
                  ))}
                  {note.isPPE && (
                    <tr className="bg-slate-50 text-[7.4pt] font-semibold text-slate-700">
                      <td className="py-0.5 px-2.5">
                        Net Block (Gross {fmt(note.ppeGrossCY ?? 0)} − Dep{' '}
                        {fmt(Math.abs(note.ppeAccumDepCY ?? 0))})
                      </td>
                      <td className="py-0.5 px-2 text-right tabular-nums">
                        {fmt(note.cyTotal)}
                      </td>
                      <td className="py-0.5 px-2.5 text-right tabular-nums">
                        {fmt(note.pyTotal)}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-800 border-b-[3px] border-double bg-slate-50 font-bold text-slate-900">
                    <td className="py-1 px-2.5">Total</td>
                    <td className="py-1 px-2 text-right tabular-nums">
                      {fmt(note.cyTotal)}
                    </td>
                    <td className="py-1 px-2.5 text-right tabular-nums">
                      {fmt(note.pyTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>

        <SignatureBlock compact />
      </div>
    </div>
  );
};
