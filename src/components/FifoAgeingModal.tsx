import React, { useMemo, useState } from 'react';
import { X, CheckCircle2, AlertTriangle, Calculator } from 'lucide-react';
import { EntityConfig, TrialBalanceRow } from '../types/accounting';
import {
  computeFifoAgeing,
  extractVoucherEntries,
  FifoAgeingMode,
  FifoAgeingReport,
  VoucherColumnMapping,
  VoucherPreviewData,
} from '../utils/fifoAgeing';
import { formatStatementAmount } from '../utils/formatters';

interface FifoAgeingModalProps {
  mode: FifoAgeingMode;
  preview: VoucherPreviewData;
  config: EntityConfig;
  tbRows: TrialBalanceRow[];
  onCancel: () => void;
  onApply: (report: FifoAgeingReport) => Promise<void>;
}

export const FifoAgeingModal: React.FC<FifoAgeingModalProps> = ({
  mode,
  preview,
  config,
  tbRows,
  onCancel,
  onApply,
}) => {
  const [mapping, setMapping] = useState<VoucherColumnMapping>(
    preview.suggestedMapping
  );
  const [msmeOverrides, setMsmeOverrides] = useState<Record<string, boolean>>({});
  const [applying, setApplying] = useState(false);

  const fmt = (n: number) => formatStatementAmount(n, config.roundingUnit, false);

  const report = useMemo(() => {
    try {
      const entries = extractVoucherEntries(preview.rawRows, mapping);
      return computeFifoAgeing(
        entries,
        mode,
        config.currentFy,
        tbRows,
        msmeOverrides
      );
    } catch {
      return null;
    }
  }, [preview.rawRows, mapping, mode, config.currentFy, tbRows, msmeOverrides]);

  const toggleMsme = (partyName: string, current: boolean) => {
    const k = partyName.trim().toLowerCase();
    setMsmeOverrides((prev) => ({ ...prev, [k]: !current }));
  };

  const handleApply = async () => {
    if (!report) return;
    setApplying(true);
    try {
      await onApply(report);
    } finally {
      setApplying(false);
    }
  };

  const renderSelect = (
    label: string,
    val: string,
    onChange: (v: string) => void
  ) => (
    <div>
      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
        {label}
      </label>
      <select
        value={val}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
      >
        <option value="">-- Not Mapped --</option>
        {preview.headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );

  const hasDiff = report ? Math.abs(report.reconciliationDiff) >= 1 : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-[95vw] max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 p-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Calculator className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                FIFO {mode === 'receivables' ? 'Trade Receivables' : 'Trade Payables / MSME'}{' '}
                Ageing Generator — {preview.fileName}
              </h2>
              <p className="text-xs text-slate-500">
                Offsets settlements chronologically against oldest bills without needing Tally Bill-by-Bill
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Column Mapper */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            {renderSelect('Date Column *', mapping.dateCol, (v) =>
              setMapping({ ...mapping, dateCol: v })
            )}
            {renderSelect('Party / Ledger Name *', mapping.partyCol, (v) =>
              setMapping({ ...mapping, partyCol: v })
            )}
            {renderSelect('Voucher Type', mapping.voucherTypeCol, (v) =>
              setMapping({ ...mapping, voucherTypeCol: v })
            )}
            {renderSelect('Debit Column', mapping.debitCol, (v) =>
              setMapping({ ...mapping, debitCol: v })
            )}
            {renderSelect('Credit Column', mapping.creditCol, (v) =>
              setMapping({ ...mapping, creditCol: v })
            )}
          </div>

          {/* Reconciliation Banner */}
          {report ? (
            <>
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                  hasDiff
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  {hasDiff ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  )}
                  <span>
                    <strong>As on {report.asOnDateStr}:</strong> {report.parsedVoucherCount}{' '}
                    vouchers across <strong>{report.parties.length}</strong> parties • FIFO
                    Ageing Total: <strong>{fmt(report.totals.total)}</strong> vs Trial
                    Balance Control: <strong>{fmt(report.tbControlTotal)}</strong>
                  </span>
                </div>
                <span className="font-bold tabular-nums">
                  {hasDiff
                    ? `Variance vs TB: ${fmt(report.reconciliationDiff)}`
                    : '✓ Reconciled with TB'}
                </span>
              </div>

              {mode === 'payables' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 px-3.5 py-2">
                    <span className="font-bold text-indigo-900">MSME Creditors Total: </span>
                    <span className="tabular-nums font-semibold">
                      {fmt(report.msmeTotals.total)}
                    </span>
                    <span className="ml-2 text-slate-600">
                      (&lt;1Y: {fmt(report.msmeTotals.lt6m + report.msmeTotals.m6to1y)})
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
                    <span className="font-bold text-slate-800">Other Creditors Total: </span>
                    <span className="tabular-nums font-semibold">
                      {fmt(report.othersTotals.total)}
                    </span>
                    <span className="ml-2 text-slate-600">
                      (&lt;1Y: {fmt(report.othersTotals.lt6m + report.othersTotals.m6to1y)})
                    </span>
                  </div>
                </div>
              )}

              {/* Party-Wise Breakdown */}
              <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[780px] border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 text-left">Party Name</th>
                      {mode === 'payables' && (
                        <th className="px-2 py-2 text-center w-16">MSME</th>
                      )}
                      {mode === 'receivables' ? (
                        <>
                          <th className="px-2.5 py-2 text-right">&lt; 6M</th>
                          <th className="px-2.5 py-2 text-right">6M–1Y</th>
                        </>
                      ) : (
                        <th className="px-2.5 py-2 text-right">&lt; 1 Yr</th>
                      )}
                      <th className="px-2.5 py-2 text-right">1–2 Yrs</th>
                      <th className="px-2.5 py-2 text-right">2–3 Yrs</th>
                      <th className="px-2.5 py-2 text-right">&gt; 3 Yrs</th>
                      <th className="px-3 py-2 text-right">FIFO Total</th>
                      <th className="px-3 py-2 text-right">TB Match</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.parties.map((p) => (
                      <tr key={p.partyName} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5 font-medium text-slate-900">
                          {p.partyName}
                          <span className="ml-1.5 text-[10px] text-slate-400">
                            ({p.openInvoicesCount} open)
                          </span>
                        </td>
                        {mode === 'payables' && (
                          <td className="px-2 py-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={p.isMsme}
                              onChange={() => toggleMsme(p.partyName, p.isMsme)}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 cursor-pointer"
                            />
                          </td>
                        )}
                        {mode === 'receivables' ? (
                          <>
                            <td className="px-2.5 py-1.5 text-right tabular-nums">
                              {fmt(p.lt6m)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right tabular-nums">
                              {fmt(p.m6to1y)}
                            </td>
                          </>
                        ) : (
                          <td className="px-2.5 py-1.5 text-right tabular-nums">
                            {fmt(p.lt6m + p.m6to1y)}
                          </td>
                        )}
                        <td className="px-2.5 py-1.5 text-right tabular-nums">
                          {fmt(p.y1to2)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums">
                          {fmt(p.y2to3)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums">
                          {fmt(p.gt3y)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums font-bold text-slate-900">
                          {fmt(p.unpaidLotsTotal)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-slate-500">
                          {p.tbMatchedBalance !== null ? fmt(p.tbMatchedBalance) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="sticky bottom-0 bg-slate-900 text-white font-bold">
                    <tr>
                      <td
                        colSpan={mode === 'payables' ? 2 : 1}
                        className="px-3 py-2"
                      >
                        Totals
                      </td>
                      {mode === 'receivables' ? (
                        <>
                          <td className="px-2.5 py-2 text-right tabular-nums">
                            {fmt(report.totals.lt6m)}
                          </td>
                          <td className="px-2.5 py-2 text-right tabular-nums">
                            {fmt(report.totals.m6to1y)}
                          </td>
                        </>
                      ) : (
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          {fmt(report.totals.lt6m + report.totals.m6to1y)}
                        </td>
                      )}
                      <td className="px-2.5 py-2 text-right tabular-nums">
                        {fmt(report.totals.y1to2)}
                      </td>
                      <td className="px-2.5 py-2 text-right tabular-nums">
                        {fmt(report.totals.y2to3)}
                      </td>
                      <td className="px-2.5 py-2 text-right tabular-nums">
                        {fmt(report.totals.gt3y)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {fmt(report.totals.total)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {fmt(report.tbControlTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              Select Date and Party Name columns above to compute FIFO ageing.
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-slate-200 bg-slate-50 p-4 sm:px-6">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!report || applying}
            onClick={handleApply}
            className="min-h-[40px] rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {applying ? 'Saving...' : 'Apply FIFO Ageing & Save Disclosure'}
          </button>
        </div>
      </div>
    </div>
  );
};
