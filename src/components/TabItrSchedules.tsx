import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  FileCode2,
  FileJson,
  Calculator,
  Factory,
  ShoppingBag,
  Landmark,
} from 'lucide-react';
import { EntityConfig } from '../types/accounting';
import { FixedAssetSummary } from '../utils/assetAndTaxEngine';
import { formatStatementAmount, getUnitLabel } from '../utils/formatters';
import { ItrLineItem, ItrScheduleBundle } from '../utils/itrEngine';
import {
  downloadTaxSoftwareExport,
  TAX_SOFTWARE_OPTIONS,
  TaxSoftwareTarget,
} from '../utils/itrExport';

interface TabItrSchedulesProps {
  config: EntityConfig;
  itr: ItrScheduleBundle;
  faSummary: FixedAssetSummary;
}

export const TabItrSchedules: React.FC<TabItrSchedulesProps> = ({
  config,
  itr,
  faSummary,
}) => {
  const [targetSoftware, setTargetSoftware] =
    useState<TaxSoftwareTarget>('Winman');
  const unitLabel = getUnitLabel(config.roundingUnit);
  const fmt = (n: number, dashZero = false) =>
    formatStatementAmount(n, config.roundingUnit, dashZero);

  const renderScheduleTable = (
    title: string,
    subtitle: string,
    items: ItrLineItem[],
    Icon: typeof Factory
  ) => (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-indigo-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="text-[11px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-slate-600">{unitLabel}</span>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[600px] mobile-sticky-table border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <th className="sticky left-0 bg-slate-50 z-10 px-4 py-2 text-left">
                ITR Line Item
              </th>
              <th className="px-3 py-2 text-center w-24">Schema Code</th>
              <th className="px-4 py-2 text-right w-40">{config.currentFy}</th>
              <th className="px-4 py-2 text-right w-40">{config.previousFy}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr
                key={item.code}
                className={
                  item.isTotal
                    ? 'bg-slate-100 font-bold text-slate-900'
                    : 'hover:bg-slate-50/70'
                }
              >
                <td className="px-4 py-2 text-slate-800">{item.label}</td>
                <td className="px-3 py-2 text-center font-mono text-[11px] text-slate-500">
                  {item.code}
                </td>
                <td className="px-4 py-2 text-right tabular-nums font-medium">
                  {fmt(item.cyAmount, !item.isTotal)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-slate-600">
                  {fmt(item.pyAmount, !item.isTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  const btr = itr.bookToTaxReconciliation;

  return (
    <div className="space-y-6">
      {/* ITR Auto-Selection Banner + Tax Software Export Bridge */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-indigo-200 bg-white p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center rounded-lg bg-indigo-600 px-3 py-1 text-sm font-extrabold text-white">
                {itr.formType}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {itr.assessmentYear}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">
              Auto-Selected Return Form: {itr.formType} ({config.entityType})
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              {itr.formDescription}. Automatically maps your Trial Balance, Fixed Asset
              Register (Sec 32 IT Depreciation), and Tax Computation into Income Tax Part
              A-Manufacturing, Part A-Trading, Part A-P&amp;L, and Part A-BS.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500">
                Assessee PAN / CIN
              </div>
              <div className="font-mono font-bold text-slate-900">
                {config.panOrCin || 'Not Set'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500">
                Taxable Business Income
              </div>
              <div className="font-bold tabular-nums text-emerald-700">
                {fmt(btr.taxableBusinessIncome)}
              </div>
            </div>
          </div>
        </div>

        {/* Export for Tax Software */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-emerald-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Export for Tax Software (Winman / CompuTax / Genius / Spectrum)
                </h3>
                <p className="text-xs text-slate-500">
                  Generates schema-tagged `.xml` &amp; `.json` files plus Schedule BP &amp;
                  Sec 32 IT Depreciation block data.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TAX_SOFTWARE_OPTIONS.map((opt) => {
              const selected = targetSoftware === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTargetSoftware(opt.id)}
                  className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">{opt.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {opt.vendorNote}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                downloadTaxSoftwareExport(
                  targetSoftware,
                  'xml',
                  config,
                  itr,
                  faSummary
                )
              }
              className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <FileCode2 className="h-4 w-4 text-amber-400" />
              <span>Download {targetSoftware} Bridge (.XML)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadTaxSoftwareExport(
                  targetSoftware,
                  'json',
                  config,
                  itr,
                  faSummary
                )
              }
              className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <FileJson className="h-4 w-4" />
              <span>Download {targetSoftware} Bridge (.JSON)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Schedule BP Book-to-Tax Reconciliation */}
      <section className="overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-xs">
        <div className="border-b border-emerald-100 bg-emerald-50/60 px-5 py-3.5 flex items-center gap-2">
          <Calculator className="h-4 w-4 text-emerald-700" />
          <div>
            <h3 className="text-sm font-bold text-emerald-950">
              Schedule BP — Profit &amp; Loss Book-to-Tax Adjustments ({itr.formType})
            </h3>
            <p className="text-[11px] text-emerald-800">
              Links Accounting PBT with Schedule II Add-Back &amp; Sec 32 Income Tax Depreciation
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 text-xs">
          <div className="p-3.5">
            <div className="text-slate-500">Accounting PBT</div>
            <div className="mt-1 font-bold tabular-nums text-slate-900">
              {fmt(btr.accountingPbt)}
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-slate-500">+ Book Dep Add-Back</div>
            <div className="mt-1 font-bold tabular-nums text-slate-900">
              {fmt(btr.bookDepAddBack)}
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-slate-500">+ Sec 37 / 43B Disallow.</div>
            <div className="mt-1 font-bold tabular-nums text-slate-900">
              {fmt(btr.disallowancesAddBack)}
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-rose-700">− IT Dep (Sec 32)</div>
            <div className="mt-1 font-bold tabular-nums text-rose-700">
              {fmt(btr.itDepDeduction)}
            </div>
          </div>
          <div className="p-3.5 bg-indigo-50/40">
            <div className="text-indigo-900 font-semibold">Taxable Income</div>
            <div className="mt-1 font-bold tabular-nums text-indigo-900">
              {fmt(btr.taxableBusinessIncome)}
            </div>
          </div>
          <div className="p-3.5 bg-emerald-50/40">
            <div className="text-emerald-900 font-semibold">Current + Def Tax</div>
            <div className="mt-1 font-bold tabular-nums text-emerald-800">
              {fmt(btr.currentTaxProvision + btr.deferredTaxExpense)}
            </div>
          </div>
        </div>
      </section>

      {/* 1. Manufacturing Account */}
      {renderScheduleTable(
        '1. Part A — Manufacturing Account',
        itr.isManufacturingActive
          ? 'Manufacturing ledgers detected (Raw Materials, Wages, Power & Fuel, Factory Overheads)'
          : 'No dedicated Manufacturing ledgers detected — ₹0 values shown cleanly',
        itr.manufacturingAccount,
        Factory
      )}

      {/* 2. Trading Account */}
      {renderScheduleTable(
        '2. Part A — Trading Account',
        'Opening Stock, Net Purchases, Cost of Goods Produced & Sales -> Gross Profit',
        itr.tradingAccount,
        ShoppingBag
      )}

      {/* 3. Part A-P&L */}
      {renderScheduleTable(
        '3. Part A — Profit & Loss Account',
        'Gross Profit + Other Income minus Admin, Finance, Book Dep & Other Expenses',
        itr.partAPnL,
        FileSpreadsheet
      )}

      {/* 4. Part A-BS */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {renderScheduleTable(
          '4A. Part A-BS — Sources of Funds',
          'Capital, Reserves, Loan Funds, Deferred Tax & Current Liabilities',
          itr.partABS_Sources,
          Landmark
        )}
        {renderScheduleTable(
          '4B. Part A-BS — Application of Funds',
          'Fixed Assets (Gross/Dep/Net), Investments & Current Assets',
          itr.partABS_Application,
          Landmark
        )}
      </div>
    </div>
  );
};
