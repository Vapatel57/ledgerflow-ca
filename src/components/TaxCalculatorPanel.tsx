import React from 'react';
import {
  Calculator,
  Save,
  ToggleLeft,
  ToggleRight,
  CheckCircle2,
} from 'lucide-react';
import { EntityConfig } from '../types/accounting';
import {
  TAX_PRESET_RATES,
  TaxComputationData,
  TaxComputationResult,
  TaxRatePreset,
} from '../utils/assetAndTaxEngine';
import { formatStatementAmount } from '../utils/formatters';

interface TaxCalculatorPanelProps {
  config: EntityConfig;
  data: TaxComputationData;
  result: TaxComputationResult;
  onChange: (next: TaxComputationData) => void;
  onSave: (next: TaxComputationData) => Promise<void>;
}

export const TaxCalculatorPanel: React.FC<TaxCalculatorPanelProps> = ({
  config,
  data,
  result,
  onChange,
  onSave,
}) => {
  const fmt = (n: number) => formatStatementAmount(n, config.roundingUnit, false);

  const handlePresetChange = (preset: TaxRatePreset) => {
    onChange({
      ...data,
      preset,
      taxRatePercent: TAX_PRESET_RATES[preset].rate,
    });
  };

  const handleTogglePost = async () => {
    const next = { ...data, postToStatements: !data.postToStatements };
    onChange(next);
    await onSave(next);
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-200 bg-slate-50 p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Calculator className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Current Tax &amp; Deferred Tax (AS 22 / Ind AS 12) Calculator
            </h3>
            <p className="text-xs text-slate-500">
              Reconciles Accounting PBT to Taxable Income using Companies Act vs Income Tax
              Depreciation timing differences.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePost}
            className={`min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              data.postToStatements
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {data.postToStatements ? (
              <ToggleRight className="h-4 w-4 text-emerald-600" />
            ) : (
              <ToggleLeft className="h-4 w-4 text-slate-400" />
            )}
            <span>Post Current &amp; Deferred Tax to Statements</span>
          </button>

          <button
            type="button"
            onClick={() => onSave(data)}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Tax Config</span>
          </button>
        </div>
      </div>

      {data.postToStatements && (
        <div className="flex flex-wrap items-center gap-2 border-b border-emerald-200 bg-emerald-50/70 px-4 sm:px-6 py-2 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            <strong>Posted to Statements:</strong> Current Tax{' '}
            <strong>{fmt(result.currentTaxProvision)}</strong> (P&amp;L + Short-Term
            Provisions) • Deferred Tax{' '}
            <strong>{fmt(result.deferredTaxExpense)}</strong> (P&amp;L + Deferred Tax
            Liability)
          </span>
        </div>
      )}

      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inputs */}
        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Income Tax Regime / Rate Preset
              </label>
              <select
                value={data.preset}
                onChange={(e) =>
                  handlePresetChange(e.target.value as TaxRatePreset)
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-base sm:text-sm font-medium text-slate-900"
              >
                {(Object.keys(TAX_PRESET_RATES) as TaxRatePreset[]).map((k) => (
                  <option key={k} value={k}>
                    {TAX_PRESET_RATES[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Effective Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.01"
                value={data.taxRatePercent}
                onChange={(e) =>
                  onChange({
                    ...data,
                    preset: 'Custom',
                    taxRatePercent: Number(e.target.value) || 0,
                  })
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-base sm:text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Disallowances (u/s 37 / 43B) (₹)
              </label>
              <input
                type="number"
                min={0}
                value={data.disallowances}
                onChange={(e) =>
                  onChange({
                    ...data,
                    disallowances: Number(e.target.value) || 0,
                  })
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-base sm:text-sm tabular-nums"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={data.useRegisterDep}
              onChange={(e) =>
                onChange({ ...data, useRegisterDep: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>Auto-pull Book &amp; Income Tax Depreciation from FA Register</span>
          </label>

          {!data.useRegisterDep && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Book Depreciation (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={data.manualBookDep}
                  onChange={(e) =>
                    onChange({
                      ...data,
                      manualBookDep: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Income Tax Depreciation (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={data.manualItDep}
                  onChange={(e) =>
                    onChange({
                      ...data,
                      manualItDep: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                />
              </div>
            </div>
          )}
        </div>

        {/* Computation Breakdown */}
        <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Tax Computation Particulars</th>
                <th className="px-4 py-2.5 text-right">{config.currentFy}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2 text-slate-700">
                  Accounting Profit Before Tax (PBT)
                </td>
                <td className="px-4 py-2 text-right tabular-nums font-medium">
                  {fmt(result.accountingPbt)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-slate-700">
                  Add: Companies Act (Book) Depreciation
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {fmt(result.bookDepAddedBack)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-slate-700">
                  Add: Disallowances (Sec 37 / 40(a) / 43B)
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {fmt(result.disallowancesAddedBack)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-rose-700">
                  Less: Income Tax Depreciation (Sec 32)
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-rose-700">
                  {fmt(-result.itDepDeducted)}
                </td>
              </tr>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="px-4 py-2.5">Computed Taxable Income</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {fmt(result.taxableIncome)}
                </td>
              </tr>
              <tr className="bg-indigo-50/40 font-bold text-indigo-950">
                <td className="px-4 py-2.5">
                  Current Tax Provision ({result.taxRatePercent.toFixed(2)}%)
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {fmt(result.currentTaxProvision)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-slate-600">
                  Depreciation Timing Difference (Book Dep − IT Dep)
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {fmt(result.timingDifference)}
                </td>
              </tr>
              <tr className="bg-amber-50/40 font-semibold text-amber-950">
                <td className="px-4 py-2.5">
                  Deferred Tax Expense / (Benefit) — DTL Movement
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {fmt(result.deferredTaxExpense)}
                </td>
              </tr>
              <tr className="border-t-2 border-slate-800 bg-slate-100 font-bold text-slate-900">
                <td className="px-4 py-2.5">Total Tax Expense (Current + Deferred)</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {fmt(result.totalTaxExpense)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
