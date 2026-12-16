import React from 'react';
import {
  Plus,
  Trash2,
  Save,
  Building,
  CheckCircle2,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { EntityConfig } from '../types/accounting';
import {
  BLOCK_RATE_PRESETS,
  DepMethod,
  FixedAssetRegisterData,
  FixedAssetRow,
  FixedAssetSummary,
} from '../utils/assetAndTaxEngine';
import { formatStatementAmount } from '../utils/formatters';

interface FixedAssetRegisterPanelProps {
  config: EntityConfig;
  data: FixedAssetRegisterData;
  summary: FixedAssetSummary;
  onChange: (next: FixedAssetRegisterData) => void;
  onSave: (next: FixedAssetRegisterData) => Promise<void>;
}

export const FixedAssetRegisterPanel: React.FC<FixedAssetRegisterPanelProps> = ({
  config,
  data,
  summary,
  onChange,
  onSave,
}) => {
  const fmt = (n: number) => formatStatementAmount(n, config.roundingUnit, false);

  const handleAddRow = () => {
    const preset = BLOCK_RATE_PRESETS[0];
    const newRow: FixedAssetRow = {
      id: `fa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      assetName: '',
      blockCategory: preset.category,
      method: 'WDV',
      ratePercent: preset.wdvRate,
      itRatePercent: preset.itRate,
      openingGrossBlock: 0,
      additionsGt180: 0,
      additionsLt180: 0,
      disposalCost: 0,
      saleProceeds: 0,
      openingAccumDep: 0,
    };
    onChange({ ...data, assets: [...data.assets, newRow] });
  };

  const updateRow = (id: string, patch: Partial<FixedAssetRow>) => {
    onChange({
      ...data,
      assets: data.assets.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        // Auto-update rates when category or method changes
        if (patch.blockCategory !== undefined || patch.method !== undefined) {
          const preset = BLOCK_RATE_PRESETS.find(
            (p) => p.category === next.blockCategory
          );
          if (preset) {
            if (patch.blockCategory !== undefined) {
              next.itRatePercent = preset.itRate;
            }
            next.ratePercent =
              next.method === 'SLM' ? preset.slmRate : preset.wdvRate;
          }
        }
        return next;
      }),
    });
  };

  const removeRow = (id: string) => {
    onChange({
      ...data,
      assets: data.assets.filter((r) => r.id !== id),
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
          <Building className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Schedule II &amp; Income Tax Act — Fixed Asset Register &amp; Depreciation Engine
            </h3>
            <p className="text-xs text-slate-500">
              Computes Companies Act (SLM/WDV), Income Tax Act Sec 32 (50% rate on additions
              &lt;180 days), Disposal Gain/(Loss), and Net Block.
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
            <span>Post Depreciation &amp; Asset Sale to Statements</span>
          </button>

          <button
            type="button"
            onClick={handleAddRow}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Asset</span>
          </button>

          <button
            type="button"
            onClick={() => onSave(data)}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Register</span>
          </button>
        </div>
      </div>

      {data.postToStatements && summary.rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-emerald-200 bg-emerald-50/70 px-4 sm:px-6 py-2 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            <strong>Posted to Financial Statements:</strong> Book Dep{' '}
            <strong>{fmt(summary.totalBookDep)}</strong> (P&amp;L &amp; Accum. Dep) •
            Income Tax Dep <strong>{fmt(summary.totalItDep)}</strong> • Disposal
            Gain/(Loss) <strong>{fmt(summary.totalDisposalGainLoss)}</strong>
          </span>
        </div>
      )}

      {data.assets.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No assets added to the Fixed Asset Register yet. Click <strong>Add Asset</strong> to
          compute Companies Act vs Income Tax Act depreciation.
        </div>
      ) : (
        <div className="w-full overflow-x-auto -mx-2 px-2">
          <table className="w-full min-w-[1150px] mobile-sticky-table border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="sticky left-0 bg-slate-50 z-10 px-3 py-2.5 text-left min-w-[160px]">
                  Asset Name
                </th>
                <th className="px-2 py-2.5 text-left min-w-[140px]">Block / Category</th>
                <th className="px-2 py-2.5 text-left w-20">Method</th>
                <th className="px-2 py-2.5 text-right w-20">Book %</th>
                <th className="px-2 py-2.5 text-right w-20">IT %</th>
                <th className="px-2 py-2.5 text-right w-28">Op. Gross</th>
                <th className="px-2 py-2.5 text-right w-28">Add (&gt;180d)</th>
                <th className="px-2 py-2.5 text-right w-28">Add (&lt;180d)</th>
                <th className="px-2 py-2.5 text-right w-24">Cost Sold</th>
                <th className="px-2 py-2.5 text-right w-28">Sale Proceeds</th>
                <th className="px-2 py-2.5 text-right w-28">Op. Acc. Dep</th>
                <th className="px-2 py-2.5 text-right w-28 bg-indigo-50/50 text-indigo-900">
                  Book Dep
                </th>
                <th className="px-2 py-2.5 text-right w-28 bg-amber-50/50 text-amber-900">
                  IT Dep
                </th>
                <th className="px-2 py-2.5 text-right w-28">Gain/(Loss)</th>
                <th className="px-2 py-2.5 text-right w-28 bg-emerald-50/50 text-emerald-900">
                  Net Block (CY)
                </th>
                <th className="px-2 py-2.5 text-right w-24">Net (PY)</th>
                <th className="px-2 py-2.5 w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={row.assetName}
                      onChange={(e) =>
                        updateRow(row.id, { assetName: e.target.value })
                      }
                      placeholder="e.g. CNC Lathe"
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <select
                      value={row.blockCategory}
                      onChange={(e) =>
                        updateRow(row.id, { blockCategory: e.target.value })
                      }
                      className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs"
                    >
                      {BLOCK_RATE_PRESETS.map((p) => (
                        <option key={p.category} value={p.category}>
                          {p.category}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5">
                    <select
                      value={row.method}
                      onChange={(e) =>
                        updateRow(row.id, {
                          method: e.target.value as DepMethod,
                        })
                      }
                      className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs font-semibold"
                    >
                      <option value="WDV">WDV</option>
                      <option value="SLM">SLM</option>
                    </select>
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={row.ratePercent}
                      onChange={(e) =>
                        updateRow(row.id, {
                          ratePercent: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums text-xs"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={row.itRatePercent}
                      onChange={(e) =>
                        updateRow(row.id, {
                          itRatePercent: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums text-xs"
                    />
                  </td>
                  {(
                    [
                      'openingGrossBlock',
                      'additionsGt180',
                      'additionsLt180',
                      'disposalCost',
                      'saleProceeds',
                      'openingAccumDep',
                    ] as const
                  ).map((field) => (
                    <td key={field} className="px-1.5 py-1.5">
                      <input
                        type="number"
                        min={0}
                        value={row[field]}
                        onChange={(e) =>
                          updateRow(row.id, {
                            [field]: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums text-xs"
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right tabular-nums font-semibold text-indigo-900 bg-indigo-50/30">
                    {fmt(row.bookDepreciation)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums font-semibold text-amber-900 bg-amber-50/30">
                    {fmt(row.itDepreciation)}
                  </td>
                  <td
                    className={`px-2 py-1.5 text-right tabular-nums font-semibold ${
                      row.disposalGainLoss > 0
                        ? 'text-emerald-700'
                        : row.disposalGainLoss < 0
                        ? 'text-rose-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {fmt(row.disposalGainLoss)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums font-bold text-emerald-900 bg-emerald-50/30">
                    {fmt(row.closingNetBlockCY)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">
                    {fmt(row.closingNetBlockPY)}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Delete Asset Row"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-800 bg-slate-50 font-bold text-slate-900">
                <td colSpan={5} className="px-3 py-2.5">
                  Totals ({summary.rows.length} Assets)
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">
                  {fmt(summary.totalOpeningGross)}
                </td>
                <td colSpan={2} className="px-2 py-2.5 text-right tabular-nums">
                  Add: {fmt(summary.totalAdditions)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">
                  {fmt(summary.totalDisposalCost)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">
                  {fmt(summary.totalSaleProceeds)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">
                  {fmt(summary.totalClosingAccumDep - summary.totalBookDep)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums text-indigo-800">
                  {fmt(summary.totalBookDep)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums text-amber-800">
                  {fmt(summary.totalItDep)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">
                  {fmt(summary.totalDisposalGainLoss)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums text-emerald-800">
                  {fmt(summary.totalNetBlockCY)}
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums text-slate-600">
                  {fmt(summary.totalNetBlockPY)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
};
