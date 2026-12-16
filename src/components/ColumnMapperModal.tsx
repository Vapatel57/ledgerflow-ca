import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  TableProperties,
  ArrowRight,
  AlertCircle,
  Filter,
  CheckCircle2,
} from 'lucide-react';
import {
  applySpreadsheetColumnMappingWithMeta,
  ColumnMappingConfig,
  detectTallyGroupSubtotalIndices,
  SpreadsheetPreviewData,
} from '../utils/fileParsers';
import { IncomingLedgerPayload } from '../utils/api';

interface ColumnMapperModalProps {
  preview: SpreadsheetPreviewData;
  onCancel: () => void;
  onConfirm: (rows: IncomingLedgerPayload[]) => Promise<void>;
}

export const ColumnMapperModal: React.FC<ColumnMapperModalProps> = ({
  preview,
  onCancel,
  onConfirm,
}) => {
  const [cfg, setCfg] = useState<ColumnMappingConfig>(preview.suggestedMapping);
  const [excludeSubtotals, setExcludeSubtotals] = useState(true);
  const [manualExcluded, setManualExcluded] = useState<Set<number>>(new Set());
  const [manualIncluded, setManualIncluded] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedBundle = useMemo(() => {
    try {
      return applySpreadsheetColumnMappingWithMeta(
        preview.rawRows,
        preview.boldRows,
        cfg
      );
    } catch {
      return { rows: [], meta: [] };
    }
  }, [preview.rawRows, preview.boldRows, cfg]);

  const parsedAllRows = parsedBundle.rows;

  const detectedSubtotalIndices = useMemo(
    () => detectTallyGroupSubtotalIndices(parsedBundle.rows, parsedBundle.meta),
    [parsedBundle]
  );

  // Reset manual row overrides when column mapping changes
  useEffect(() => {
    setManualExcluded(new Set());
    setManualIncluded(new Set());
  }, [cfg]);

  const isRowIncluded = (idx: number): boolean => {
    if (manualIncluded.has(idx)) return true;
    if (manualExcluded.has(idx)) return false;
    if (excludeSubtotals && detectedSubtotalIndices.has(idx)) return false;
    return true;
  };

  const toggleRowIncluded = (idx: number) => {
    const currentlyIncluded = isRowIncluded(idx);
    const nextExc = new Set(manualExcluded);
    const nextInc = new Set(manualIncluded);
    if (currentlyIncluded) {
      nextInc.delete(idx);
      nextExc.add(idx);
    } else {
      nextExc.delete(idx);
      nextInc.add(idx);
    }
    setManualExcluded(nextExc);
    setManualIncluded(nextInc);
  };

  const handleToggleAutoExclude = (checked: boolean) => {
    setExcludeSubtotals(checked);
    setManualExcluded(new Set());
    setManualIncluded(new Set());
  };

  const selectionSummary = useMemo(() => {
    let includedCount = 0;
    let excludedCount = 0;
    let totalDr = 0;
    let totalCr = 0;
    let allDr = 0;
    let allCr = 0;

    parsedAllRows.forEach((r, idx) => {
      if (r.closingType === 'Dr') allDr += r.closingBalance;
      else allCr += r.closingBalance;

      if (isRowIncluded(idx)) {
        includedCount++;
        if (r.closingType === 'Dr') totalDr += r.closingBalance;
        else totalCr += r.closingBalance;
      } else {
        excludedCount++;
      }
    });

    return {
      totalCount: parsedAllRows.length,
      includedCount,
      excludedCount,
      totalDr,
      totalCr,
      diff: totalDr - totalCr,
      allDr,
      allCr,
      allDiff: allDr - allCr,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedAllRows, excludeSubtotals, detectedSubtotalIndices, manualExcluded, manualIncluded]);

  const handleConfirm = async () => {
    try {
      setError(null);
      setImporting(true);
      const { rows: allRows } = applySpreadsheetColumnMappingWithMeta(
        preview.rawRows,
        preview.boldRows,
        cfg
      );
      const selectedRows = allRows.filter((_, idx) => isRowIncluded(idx));
      if (!selectedRows.length) {
        throw new Error('At least one ledger row must be checked for import.');
      }
      await onConfirm(selectedRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to map columns.');
      setImporting(false);
    }
  };

  const renderSelect = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    required = false
  ) => (
    <div>
      <label className="mb-1 block text-xs font-semibold text-slate-700">
        {label} {required && <span className="text-rose-600">*</span>}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
      >
        <option value="">-- Not Mapped / Omit --</option>
        {preview.headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-xs">
      <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <TableProperties className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Map Spreadsheet Columns &amp; Exclude Group Sub-Totals
              </h2>
              <p className="text-xs text-slate-500">
                File: <span className="font-semibold text-slate-700">{preview.fileName}</span> •
                Sheet: <span className="font-semibold text-slate-700">{preview.sheetName}</span> •{' '}
                {preview.rawRows.length} rows detected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Primary Column Mapping Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {renderSelect(
              'Ledger Name / Particulars',
              cfg.ledgerNameCol,
              (v) => setCfg({ ...cfg, ledgerNameCol: v }),
              true
            )}
            {renderSelect(
              'Tally / Parent Group',
              cfg.tallyGroupCol,
              (v) => setCfg({ ...cfg, tallyGroupCol: v })
            )}
            {renderSelect(
              'Opening Balance',
              cfg.openingCol,
              (v) => setCfg({ ...cfg, openingCol: v })
            )}
            {renderSelect(
              'Period Debit Turnover',
              cfg.debitCol,
              (v) => setCfg({ ...cfg, debitCol: v })
            )}
            {renderSelect(
              'Period Credit Turnover',
              cfg.creditCol,
              (v) => setCfg({ ...cfg, creditCol: v })
            )}
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.reverseSign}
                  onChange={(e) =>
                    setCfg({ ...cfg, reverseSign: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Flip sign (Negative = Dr, Positive = Cr)</span>
              </label>
            </div>
          </div>

          {/* Closing & Previous Year Modes */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Current Year Closing Balance
                </span>
                <div className="flex rounded-md border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setCfg({ ...cfg, closingMode: 'single' })}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      cfg.closingMode === 'single'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    Single Column
                  </button>
                  <button
                    type="button"
                    onClick={() => setCfg({ ...cfg, closingMode: 'split' })}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      cfg.closingMode === 'split'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    Split Dr / Cr
                  </button>
                </div>
              </div>

              {cfg.closingMode === 'single' ? (
                renderSelect(
                  'Closing Balance (blank = Opening + Dr - Cr)',
                  cfg.closingCol,
                  (v) => setCfg({ ...cfg, closingCol: v })
                )
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {renderSelect('Closing Debit', cfg.closingDrCol, (v) =>
                    setCfg({ ...cfg, closingDrCol: v })
                  )}
                  {renderSelect('Closing Credit', cfg.closingCrCol, (v) =>
                    setCfg({ ...cfg, closingCrCol: v })
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Previous Year Closing (Optional)
                </span>
                <div className="flex rounded-md border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setCfg({ ...cfg, prevYearMode: 'single' })}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      cfg.prevYearMode === 'single'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    Single Column
                  </button>
                  <button
                    type="button"
                    onClick={() => setCfg({ ...cfg, prevYearMode: 'split' })}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      cfg.prevYearMode === 'split'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    Split Dr / Cr
                  </button>
                </div>
              </div>

              {cfg.prevYearMode === 'single' ? (
                renderSelect(
                  'Previous Year Closing',
                  cfg.prevYearCol,
                  (v) => setCfg({ ...cfg, prevYearCol: v })
                )
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {renderSelect('Prev Yr Debit', cfg.prevYearDrCol, (v) =>
                    setCfg({ ...cfg, prevYearDrCol: v })
                  )}
                  {renderSelect('Prev Yr Credit', cfg.prevYearCrCol, (v) =>
                    setCfg({ ...cfg, prevYearCrCol: v })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Tally Group Sub-Total Auto-Detect Toggle & All vs Selected Summary */}
          <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-indigo-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeSubtotals}
                  onChange={(e) => handleToggleAutoExclude(e.target.checked)}
                  className="h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                />
                <Filter className="h-3.5 w-3.5 text-indigo-600" />
                <span>Exclude Tally Group Sub-Total Rows</span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                  {detectedSubtotalIndices.size} parent summary row(s) detected
                </span>
              </label>

              <span className="text-xs font-medium text-slate-700">
                Selected: <strong>{selectionSummary.includedCount}</strong> /{' '}
                {selectionSummary.totalCount} ledgers
                {selectionSummary.excludedCount > 0 && (
                  <span className="text-amber-700">
                    {' '}
                    ({selectionSummary.excludedCount} excluded)
                  </span>
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px]">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                <span className="font-semibold text-slate-600">
                  All Rows Total ({selectionSummary.totalCount})
                </span>
                <span
                  className={`font-bold tabular-nums ${
                    Math.abs(selectionSummary.allDiff) < 0.5
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  Dr ₹{new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.allDr))} | Cr ₹
                  {new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.allCr))}{' '}
                  {Math.abs(selectionSummary.allDiff) < 0.5
                    ? '(Tallied)'
                    : `(Diff ₹${new Intl.NumberFormat('en-IN').format(
                        Math.round(Math.abs(selectionSummary.allDiff))
                      )})`}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                <span className="font-semibold text-slate-800">
                  Selected Rows Total ({selectionSummary.includedCount})
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                    Math.abs(selectionSummary.diff) < 0.5
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Dr ₹{new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.totalDr))} | Cr ₹
                  {new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.totalCr))}{' '}
                  {Math.abs(selectionSummary.diff) < 0.5
                    ? '(Tallied)'
                    : `(Diff ₹${new Intl.NumberFormat('en-IN').format(
                        Math.round(Math.abs(selectionSummary.diff))
                      )})`}
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Row Preview Table with Checkboxes */}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Parsed Ledgers Preview ({parsedAllRows.length} rows — uncheck any parent
              summary rows before import)
            </h3>
            <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[540px] border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 text-center w-16">Include</th>
                    <th className="px-3 py-2 text-left">Ledger Name</th>
                    <th className="px-3 py-2 text-left">Parent Group</th>
                    <th className="px-3 py-2 text-right">Closing</th>
                    <th className="px-3 py-2 text-right">Prev Year</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedAllRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                        Select Ledger Name column to preview rows.
                      </td>
                    </tr>
                  ) : (
                    parsedAllRows.map((r, i) => {
                      const included = isRowIncluded(i);
                      const isDetectedSubtotal = detectedSubtotalIndices.has(i);
                      return (
                        <tr
                          key={i}
                          className={
                            !included
                              ? 'bg-amber-50/50 text-slate-400 line-through'
                              : 'hover:bg-slate-50'
                          }
                        >
                          <td className="px-3 py-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={included}
                              onChange={() => toggleRowIncluded(i)}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-1.5 font-medium">
                            <span className={included ? 'text-slate-900' : 'text-slate-500'}>
                              {r.ledgerName}
                            </span>
                            {isDetectedSubtotal && (
                              <span className="ml-2 inline-block no-underline rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Group Sub-Total
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-1.5 text-slate-500">
                            {r.tallyGroup || '—'}
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums font-semibold">
                            {new Intl.NumberFormat('en-IN').format(r.closingBalance)}{' '}
                            <span className="text-[10px] text-slate-500">
                              {r.closingType}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums text-slate-600">
                            {r.prevYearClosing
                              ? `${new Intl.NumberFormat('en-IN').format(
                                  r.prevYearClosing
                                )} ${r.prevYearType}`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {parsedAllRows.length > 0 && (
                  <tfoot className="sticky bottom-0 bg-slate-900 text-white text-[11px] font-semibold">
                    <tr>
                      <td colSpan={3} className="px-3 py-2">
                        All Rows Total ({selectionSummary.totalCount}) vs Selected Rows Total (
                        {selectionSummary.includedCount})
                      </td>
                      <td colSpan={2} className="px-3 py-2 text-right tabular-nums">
                        <span className="text-slate-300 mr-3">
                          All: Dr ₹{new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.allDr))} / Cr ₹
                          {new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.allCr))}
                        </span>
                        <span
                          className={
                            Math.abs(selectionSummary.diff) < 0.5
                              ? 'text-emerald-400'
                              : 'text-rose-300'
                          }
                        >
                          Selected: Dr ₹{new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.totalDr))} / Cr ₹
                          {new Intl.NumberFormat('en-IN').format(Math.round(selectionSummary.totalCr))}
                          {Math.abs(selectionSummary.diff) >= 0.5 &&
                            ` (Diff ₹${new Intl.NumberFormat('en-IN').format(
                              Math.round(Math.abs(selectionSummary.diff))
                            )})`}
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-slate-200 bg-slate-50 p-4 sm:px-6 sm:py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing || !cfg.ledgerNameCol || selectionSummary.includedCount === 0}
            onClick={handleConfirm}
            className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <span>
              {importing
                ? 'Importing...'
                : `Import ${selectionSummary.includedCount} Ledgers & Run Auto-Mapper`}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
