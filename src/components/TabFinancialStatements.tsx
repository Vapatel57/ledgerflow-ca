import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  FileText,
  TrendingUp,
  ArrowRightLeft,
  ExternalLink,
} from 'lucide-react';
import { EntityConfig, SubHeadType } from '../types/accounting';
import { FinancialStatementsBundle } from '../utils/financialEngine';
import { formatStatementAmount, getUnitLabel } from '../utils/formatters';

interface TabFinancialStatementsProps {
  config: EntityConfig;
  bundle: FinancialStatementsBundle;
  onSelectNote: (subHead: SubHeadType) => void;
}

type StatementView = 'all' | 'bs' | 'pnl' | 'cf';

export const TabFinancialStatements: React.FC<TabFinancialStatementsProps> = ({
  config,
  bundle,
  onSelectNote,
}) => {
  const [view, setView] = useState<StatementView>('all');
  const { balanceSheet: bs, pnl, cashFlow: cf, noteNumberBySubHead } = bundle;
  const unitLabel = getUnitLabel(config.roundingUnit);

  const fmt = (val: number, dashZero = false) =>
    formatStatementAmount(val, config.roundingUnit, dashZero);

  const renderNoteLink = (subHead: SubHeadType) => {
    const no = noteNumberBySubHead[subHead];
    if (!no) return <span className="text-slate-300">—</span>;
    return (
      <button
        type="button"
        onClick={() => onSelectNote(subHead)}
        title={`View Note ${no}: ${subHead}`}
        className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
      >
        <span>{no}</span>
        <ExternalLink className="h-2.5 w-2.5" />
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation & Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'All Statements'],
              ['bs', 'Balance Sheet'],
              ['pnl', 'Statement of P&L'],
              ['cf', 'Cash Flow (Indirect)'],
            ] as [StatementView, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                view === id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {bundle.tbTotals.unmappedCount > 0 && (
            <span className="text-xs font-medium text-amber-700">
              {bundle.tbTotals.unmappedCount} unmapped ledger(s) excluded from statements
            </span>
          )}
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
              bs.isTallied
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-rose-50 text-rose-700 ring-rose-200'
            }`}
          >
            {bs.isTallied ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Tallied (Assets = Liabilities, ₹0 Difference)</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                <span>
                  Difference: CY {fmt(bs.differenceCY)} | PY {fmt(bs.differencePY)}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 1. BALANCE SHEET */}
      {(view === 'all' || view === 'bs') && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">
                  {config.clientName} — Balance Sheet
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                As at 31st March ({config.currentFy}) •{' '}
                {bs.isCompany
                  ? 'Schedule III (Companies Act, 2013)'
                  : `ICAI Guidance Note on ${config.entityType}`}
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600">{unitLabel}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3 text-left">Particulars</th>
                  <th className="px-4 py-3 text-center w-24">Note No.</th>
                  <th className="px-6 py-3 text-right w-40">{config.currentFy}</th>
                  <th className="px-6 py-3 text-right w-40">{config.previousFy}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* EQUITY AND LIABILITIES */}
                <tr className="bg-slate-900/5">
                  <td colSpan={4} className="px-6 py-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                    I. Equity and Liabilities
                  </td>
                </tr>

                {/* 1. Owners' / Shareholders' Funds */}
                <tr className="bg-slate-50/50">
                  <td colSpan={4} className="px-6 py-2 font-semibold text-slate-800">
                    1. {bs.equitySectionTitle}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (a) {bs.capitalLabel}
                    {!bs.isCompany && (
                      <span className="ml-2 text-[11px] text-emerald-700 font-medium">
                        (incl. Net Profit &amp; Drawings)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Capital Account')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.capitalAccountCY)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.capitalAccountPY)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (b) Reserves and Surplus
                    {bs.isCompany && (
                      <span className="ml-2 text-[11px] text-emerald-700 font-medium">
                        (incl. Net Profit transferred)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Reserves & Surplus')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.reservesCY)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.reservesPY)}
                  </td>
                </tr>
                <tr className="bg-slate-50/70 font-semibold">
                  <td className="px-6 py-2 pl-8 text-slate-800">
                    Sub-total — {bs.equitySectionTitle}
                  </td>
                  <td />
                  <td className="px-6 py-2 text-right tabular-nums text-slate-900">
                    {fmt(bs.totalEquityCY)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(bs.totalEquityPY)}
                  </td>
                </tr>

                {/* 2. Non-Current Liabilities */}
                <tr className="bg-slate-50/50">
                  <td colSpan={4} className="px-6 py-2 font-semibold text-slate-800">
                    2. Non-Current Liabilities
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (a) Long-Term Borrowings
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Long-Term Borrowings')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.longTermBorrowingsCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.longTermBorrowingsPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (b) Deferred Tax Liabilities (Net)
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Deferred Tax Liabilities')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.deferredTaxLiabCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.deferredTaxLiabPY, true)}
                  </td>
                </tr>
                <tr className="bg-slate-50/70 font-semibold">
                  <td className="px-6 py-2 pl-8 text-slate-800">
                    Sub-total — Non-Current Liabilities
                  </td>
                  <td />
                  <td className="px-6 py-2 text-right tabular-nums text-slate-900">
                    {fmt(bs.totalNonCurrentLiabCY)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(bs.totalNonCurrentLiabPY)}
                  </td>
                </tr>

                {/* 3. Current Liabilities */}
                <tr className="bg-slate-50/50">
                  <td colSpan={4} className="px-6 py-2 font-semibold text-slate-800">
                    3. Current Liabilities
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (a) Short-Term Borrowings
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Short-Term Borrowings')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.shortTermBorrowingsCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.shortTermBorrowingsPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (b) Trade Payables (MSME &amp; Others)
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Trade Payables (MSME / Others)')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.tradePayablesCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.tradePayablesPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (c) Other Current Liabilities
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Other Current Liabilities')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.otherCurrentLiabCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.otherCurrentLiabPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (d) Short-Term Provisions
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Short-Term Provisions')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.shortTermProvisionsCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.shortTermProvisionsPY, true)}
                  </td>
                </tr>
                <tr className="bg-slate-50/70 font-semibold">
                  <td className="px-6 py-2 pl-8 text-slate-800">
                    Sub-total — Current Liabilities
                  </td>
                  <td />
                  <td className="px-6 py-2 text-right tabular-nums text-slate-900">
                    {fmt(bs.totalCurrentLiabCY)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(bs.totalCurrentLiabPY)}
                  </td>
                </tr>

                <tr className="border-y-2 border-slate-800 bg-slate-100 font-bold text-slate-900">
                  <td className="px-6 py-3">TOTAL EQUITY AND LIABILITIES</td>
                  <td />
                  <td className="px-6 py-3 text-right tabular-nums">
                    {fmt(bs.totalEquityAndLiabilitiesCY)}
                  </td>
                  <td className="px-6 py-3 text-right tabular-nums">
                    {fmt(bs.totalEquityAndLiabilitiesPY)}
                  </td>
                </tr>

                {/* ASSETS */}
                <tr className="bg-slate-900/5">
                  <td colSpan={4} className="px-6 py-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                    II. Assets
                  </td>
                </tr>

                {/* 1. Non-Current Assets */}
                <tr className="bg-slate-50/50">
                  <td colSpan={4} className="px-6 py-2 font-semibold text-slate-800">
                    1. Non-Current Assets
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (a) Property, Plant &amp; Equipment (Net Block)
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Property, Plant & Equipment (PPE)')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.ppeCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.ppePY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (b) Non-Current Investments
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Non-Current Investments')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.nonCurrentInvestmentsCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.nonCurrentInvestmentsPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (c) Long-Term Loans &amp; Advances
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Long-Term Loans & Advances')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.longTermLoansAdvCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.longTermLoansAdvPY, true)}
                  </td>
                </tr>
                <tr className="bg-slate-50/70 font-semibold">
                  <td className="px-6 py-2 pl-8 text-slate-800">
                    Sub-total — Non-Current Assets
                  </td>
                  <td />
                  <td className="px-6 py-2 text-right tabular-nums text-slate-900">
                    {fmt(bs.totalNonCurrentAssetsCY)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(bs.totalNonCurrentAssetsPY)}
                  </td>
                </tr>

                {/* 2. Current Assets */}
                <tr className="bg-slate-50/50">
                  <td colSpan={4} className="px-6 py-2 font-semibold text-slate-800">
                    2. Current Assets
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">(a) Inventories</td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Inventories')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.inventoriesCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.inventoriesPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (b) Trade Receivables
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Trade Receivables')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.tradeReceivablesCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.tradeReceivablesPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (c) Cash and Cash Equivalents
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Cash & Cash Equivalents')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.cashAndBankCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.cashAndBankPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (d) Short-Term Loans &amp; Advances
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Short-Term Loans & Advances')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.shortTermLoansAdvCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.shortTermLoansAdvPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    (e) Other Current Assets
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Other Current Assets')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(bs.otherCurrentAssetsCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(bs.otherCurrentAssetsPY, true)}
                  </td>
                </tr>
                <tr className="bg-slate-50/70 font-semibold">
                  <td className="px-6 py-2 pl-8 text-slate-800">
                    Sub-total — Current Assets
                  </td>
                  <td />
                  <td className="px-6 py-2 text-right tabular-nums text-slate-900">
                    {fmt(bs.totalCurrentAssetsCY)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(bs.totalCurrentAssetsPY)}
                  </td>
                </tr>

                <tr className="border-y-2 border-slate-800 bg-slate-100 font-bold text-slate-900">
                  <td className="px-6 py-3">TOTAL ASSETS</td>
                  <td />
                  <td className="px-6 py-3 text-right tabular-nums">
                    {fmt(bs.totalAssetsCY)}
                  </td>
                  <td className="px-6 py-3 text-right tabular-nums">
                    {fmt(bs.totalAssetsPY)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. STATEMENT OF PROFIT & LOSS */}
      {(view === 'all' || view === 'pnl') && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  {config.clientName} — Statement of Profit and Loss
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                For the year ended 31st March ({config.currentFy}) • Net Profit
                auto-transferred to {bs.isCompany ? 'Reserves & Surplus' : bs.capitalLabel}
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600">{unitLabel}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3 text-left">Particulars</th>
                  <th className="px-4 py-3 text-center w-24">Note No.</th>
                  <th className="px-6 py-3 text-right w-40">{config.currentFy}</th>
                  <th className="px-6 py-3 text-right w-40">{config.previousFy}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-6 py-2.5 font-medium text-slate-800">
                    I. Revenue from Operations
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {renderNoteLink('Revenue from Operations')}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.revenueFromOpsCY)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums text-slate-600">
                    {fmt(pnl.revenueFromOpsPY)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2.5 font-medium text-slate-800">
                    II. Other Income
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {renderNoteLink('Other Income')}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.otherIncomeCY, true)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums text-slate-600">
                    {fmt(pnl.otherIncomePY, true)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td className="px-6 py-2.5">III. Total Income (I + II)</td>
                  <td />
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(pnl.totalIncomeCY)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(pnl.totalIncomePY)}
                  </td>
                </tr>

                <tr className="bg-slate-50/40">
                  <td colSpan={4} className="px-6 py-2 font-semibold text-slate-800">
                    IV. Expenses
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    Cost of Materials / Purchases
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Cost of Materials / Purchases')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.costOfMaterialsCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(pnl.costOfMaterialsPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    Changes in Inventories of Stock-in-Trade
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Changes in Inventories')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.changesInInventoriesCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(pnl.changesInInventoriesPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    Employee Benefit Expenses
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Employee Benefit Expenses')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.employeeBenefitCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(pnl.employeeBenefitPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">Finance Costs</td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Finance Costs')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.financeCostsCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(pnl.financeCostsPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    Depreciation and Amortisation Expense
                  </td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Depreciation & Amortisation')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.depreciationCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(pnl.depreciationPY, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">Other Expenses</td>
                  <td className="px-4 py-2 text-center">
                    {renderNoteLink('Other Expenses')}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium text-slate-900">
                    {fmt(pnl.otherExpensesCY, true)}
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-600">
                    {fmt(pnl.otherExpensesPY, true)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-semibold text-slate-900">
                  <td className="px-6 py-2.5">Total Expenses (IV)</td>
                  <td />
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(pnl.totalExpensesBeforeTaxCY)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(pnl.totalExpensesBeforeTaxPY)}
                  </td>
                </tr>

                <tr className="font-semibold text-slate-900">
                  <td className="px-6 py-2.5">V. Profit Before Tax (III - IV)</td>
                  <td />
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(pnl.pbtCY)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(pnl.pbtPY)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2.5 text-slate-700">VI. Tax Expense</td>
                  <td className="px-4 py-2.5 text-center">
                    {renderNoteLink('Tax Expense')}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums text-slate-900">
                    {fmt(pnl.taxExpenseCY, true)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums text-slate-600">
                    {fmt(pnl.taxExpensePY, true)}
                  </td>
                </tr>
                <tr className="border-y-2 border-slate-800 bg-emerald-50/70 font-bold text-slate-900">
                  <td className="px-6 py-3">
                    VII. Profit / (Loss) for the Year (V - VI)
                  </td>
                  <td />
                  <td className="px-6 py-3 text-right tabular-nums text-emerald-800">
                    {fmt(pnl.netProfitCY)}
                  </td>
                  <td className="px-6 py-3 text-right tabular-nums text-emerald-700">
                    {fmt(pnl.netProfitPY)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. CASH FLOW STATEMENT (INDIRECT METHOD) */}
      {(view === 'all' || view === 'cf') && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-sky-600" />
                <h2 className="text-base font-bold text-slate-900">
                  {config.clientName} — Cash Flow Statement (Indirect Method)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                For {config.currentFy} derived from {config.previousFy} vs{' '}
                {config.currentFy} movements (AS-3 / Ind AS 7)
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  cf.reconciled
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200'
                }`}
              >
                {cf.reconciled ? '✓ Cash Reconciled' : 'Pending Full Mapping'}
              </span>
              <span className="text-xs font-semibold text-slate-600">{unitLabel}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3 text-left">Particulars</th>
                  <th className="px-6 py-3 text-right w-44">{config.currentFy}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* Operating */}
                <tr className="bg-slate-50/70">
                  <td colSpan={2} className="px-6 py-2 font-bold text-slate-800">
                    A. Cash Flow from Operating Activities
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-700">
                    Net Profit Before Tax
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums font-medium">
                    {fmt(cf.pbtCY)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Add: Depreciation &amp; Amortisation
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(cf.depAdjustment, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Add: Finance Costs
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(cf.financeCostAdjustment, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Less: Interest Income (reclassified to Investing)
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums text-slate-700">
                    {fmt(cf.interestIncomeAdjustment, true)}
                  </td>
                </tr>
                <tr className="bg-slate-50/50 font-semibold">
                  <td className="px-6 py-2 pl-8 text-slate-800">
                    Operating Profit before Working Capital Changes
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.operatingProfitBeforeWC)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    (Increase) / Decrease in Inventories
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.changeInInventories, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    (Increase) / Decrease in Trade Receivables
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.changeInReceivables, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    (Increase) / Decrease in Short-Term Loans &amp; Other Current Assets
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.changeInSTLoansAdv + cf.changeInOtherCurrentAssets, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Increase / (Decrease) in Trade Payables
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.changeInTradePayables, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Increase / (Decrease) in Other Current Liabilities &amp; Provisions
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(
                      cf.changeInOtherCurrentLiab +
                        cf.changeInShortTermProvisions +
                        cf.changeInDTL,
                      true
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Less: Income Taxes Paid
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.taxesPaid, true)}
                  </td>
                </tr>
                <tr className="bg-slate-100 font-bold text-slate-900">
                  <td className="px-6 py-2.5">
                    Net Cash Generated from Operating Activities (A)
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(cf.netCashOperating)}
                  </td>
                </tr>

                {/* Investing */}
                <tr className="bg-slate-50/70">
                  <td colSpan={2} className="px-6 py-2 font-bold text-slate-800">
                    B. Cash Flow from Investing Activities
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Purchase / Additions to Property, Plant &amp; Equipment
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.purchaseOfPPE, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    (Increase) / Decrease in Non-Current Investments &amp; LT Advances
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.changeInNonCurrentInv + cf.changeInLTLoansAdv, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Interest Received
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.interestReceived, true)}
                  </td>
                </tr>
                <tr className="bg-slate-100 font-bold text-slate-900">
                  <td className="px-6 py-2.5">
                    Net Cash Used in Investing Activities (B)
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(cf.netCashInvesting)}
                  </td>
                </tr>

                {/* Financing */}
                <tr className="bg-slate-50/70">
                  <td colSpan={2} className="px-6 py-2 font-bold text-slate-800">
                    C. Cash Flow from Financing Activities
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Proceeds / (Repayment) of Long-Term &amp; Short-Term Borrowings
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(
                      cf.changeInLongTermBorrowings + cf.changeInShortTermBorrowings,
                      true
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Net Capital Movement / (Drawings)
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.capitalAndDrawingsMovement, true)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 pl-10 text-slate-600">
                    Finance Costs Paid
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.financeCostPaid, true)}
                  </td>
                </tr>
                <tr className="bg-slate-100 font-bold text-slate-900">
                  <td className="px-6 py-2.5">
                    Net Cash Used in Financing Activities (C)
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(cf.netCashFinancing)}
                  </td>
                </tr>

                <tr className="font-semibold text-slate-900">
                  <td className="px-6 py-2.5">
                    Net Increase / (Decrease) in Cash &amp; Cash Equivalents (A + B + C)
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums">
                    {fmt(cf.netIncreaseInCash)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2 text-slate-700">
                    Cash &amp; Cash Equivalents at Beginning of Year ({config.previousFy})
                  </td>
                  <td className="px-6 py-2 text-right tabular-nums">
                    {fmt(cf.openingCash)}
                  </td>
                </tr>
                <tr className="border-y-2 border-slate-800 bg-sky-50/70 font-bold text-slate-900">
                  <td className="px-6 py-3">
                    Cash &amp; Cash Equivalents at End of Year ({config.currentFy})
                  </td>
                  <td className="px-6 py-3 text-right tabular-nums text-sky-900">
                    {fmt(cf.closingCashComputed)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
