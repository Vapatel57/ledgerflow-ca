import React, { useMemo, useState } from 'react';
import { GitCompare, PlusCircle, MinusCircle, Edit3, CheckCircle2, Trash2 } from 'lucide-react';
import { TrialBalanceVersionSummary, VersionDiffRow } from '../types/accounting';
import { formatTBAmount } from '../utils/formatters';

interface TabVersionComparisonProps {
  versions: TrialBalanceVersionSummary[];
  activeVersion: TrialBalanceVersionSummary | null;
  prevVersionNumber: number | null;
  diffRows: VersionDiffRow[];
  onSelectVersion: (versionId: string) => void;
  onDeleteVersion: (versionId: string) => Promise<void>;
}

type DiffFilter = 'all' | 'changed' | 'New' | 'Modified' | 'Removed';

export const TabVersionComparison: React.FC<TabVersionComparisonProps> = ({
  versions,
  activeVersion,
  prevVersionNumber,
  diffRows,
  onSelectVersion,
  onDeleteVersion,
}) => {
  const [filter, setFilter] = useState<DiffFilter>('changed');

  const stats = useMemo(() => {
    let modified = 0;
    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (const d of diffRows) {
      if (d.status === 'Modified') modified++;
      else if (d.status === 'New') added++;
      else if (d.status === 'Removed') removed++;
      else unchanged++;
    }
    return { modified, added, removed, unchanged, total: diffRows.length };
  }, [diffRows]);

  const filtered = useMemo(() => {
    return diffRows.filter((d) => {
      if (filter === 'all') return true;
      if (filter === 'changed') return d.status !== 'Unchanged';
      return d.status === filter;
    });
  }, [diffRows, filter]);

  if (!activeVersion) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        Import a Trial Balance in Tab 1 to start tracking versions.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Version Switcher & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <GitCompare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Trial Balance Version Comparison &amp; Audit Variance
            </h2>
            <p className="text-xs text-slate-500">
              {prevVersionNumber
                ? `Comparing v${prevVersionNumber} vs v${activeVersion.versionNumber} (${activeVersion.sourceType}) — Existing Head/Sub-Head mappings automatically preserved`
                : `Currently viewing v${activeVersion.versionNumber}. Import a revised Trial Balance to compare v1 vs v2.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">
            Inspect Version:
          </label>
          <select
            value={activeVersion.id}
            onChange={(e) => onSelectVersion(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
          >
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                v{v.versionNumber} — {v.sourceType} ({new Date(v.importedAt).toLocaleString('en-IN')})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  `Delete Trial Balance v${activeVersion.versionNumber} (${activeVersion.sourceType})?`
                )
              ) {
                onDeleteVersion(activeVersion.id);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete v{activeVersion.versionNumber}</span>
          </button>
        </div>
      </div>

      {!prevVersionNumber ? (
        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-10 text-center">
          <GitCompare className="mx-auto h-9 w-9 text-slate-400" />
          <h3 className="mt-2 text-sm font-bold text-slate-900">
            Only Version v{activeVersion.versionNumber} Imported So Far
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            When you import a second Trial Balance (e.g. post-audit entries via Tally Sync,
            XML, or Excel/CSV), LedgerFlow CA preserves all existing Head/Sub-Head mappings,
            flags newly added ledgers as Unmapped, and computes ledger-by-ledger variances here.
          </p>
        </div>
      ) : (
        <>
          {/* Diff KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setFilter('Modified')}
              className={`rounded-xl border p-3.5 text-left cursor-pointer ${
                filter === 'Modified'
                  ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                <Edit3 className="h-3.5 w-3.5" />
                <span>Modified Balances</span>
              </div>
              <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {stats.modified}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFilter('New')}
              className={`rounded-xl border p-3.5 text-left cursor-pointer ${
                filter === 'New'
                  ? 'border-amber-500 bg-amber-50/50 ring-1 ring-amber-500'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <PlusCircle className="h-3.5 w-3.5" />
                <span>New Ledgers</span>
              </div>
              <div className="mt-1 text-xl font-bold text-amber-700 tabular-nums">
                {stats.added}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFilter('Removed')}
              className={`rounded-xl border p-3.5 text-left cursor-pointer ${
                filter === 'Removed'
                  ? 'border-rose-500 bg-rose-50/50 ring-1 ring-rose-500'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                <MinusCircle className="h-3.5 w-3.5" />
                <span>Removed Ledgers</span>
              </div>
              <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                {stats.removed}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-xl border p-3.5 text-left cursor-pointer ${
                filter === 'all'
                  ? 'border-slate-900 bg-slate-100/70 ring-1 ring-slate-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Unchanged</span>
              </div>
              <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {stats.unchanged}
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                ['changed', `All Changes (${stats.modified + stats.added + stats.removed})`],
                ['all', `All Ledgers (${stats.total})`],
                ['Modified', 'Modified'],
                ['New', 'New'],
                ['Removed', 'Removed'],
              ] as [DiffFilter, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  filter === k
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="w-full max-h-[550px] overflow-auto -mx-2 px-2">
              <table className="w-full min-w-[600px] mobile-sticky-table border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200 z-20">
                  <tr>
                    <th className="sticky left-0 bg-slate-100 z-30 px-4 py-2.5">Ledger Name</th>
                    <th className="px-4 py-2.5">Tally Group</th>
                    <th className="px-4 py-2.5 text-right">
                      Previous (v{prevVersionNumber})
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      Latest (v{activeVersion.versionNumber})
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      Net Audit Variance
                    </th>
                    <th className="px-4 py-2.5">Diff Status</th>
                    <th className="px-4 py-2.5">Mapped Classification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No ledgers match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((row) => {
                      const prevFmt = formatTBAmount(row.prevClosingSigned);
                      const latestFmt = formatTBAmount(row.latestClosingSigned);
                      const varFmt = formatTBAmount(row.varianceSigned);

                      return (
                        <tr key={row.ledgerName} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2 font-medium text-slate-900">
                            {row.ledgerName}
                          </td>
                          <td className="px-4 py-2 text-slate-500">
                            {row.tallyGroup || '—'}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-slate-600">
                            {prevFmt.text}{' '}
                            <span className="text-[10px] text-slate-400">
                              {prevFmt.side}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums font-semibold text-slate-900">
                            {latestFmt.text}{' '}
                            <span className="text-[10px] text-slate-400">
                              {latestFmt.side}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-2 text-right tabular-nums font-bold ${
                              Math.abs(row.varianceSigned) < 0.01
                                ? 'text-slate-400'
                                : row.varianceSigned > 0
                                ? 'text-indigo-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {Math.abs(row.varianceSigned) < 0.01
                              ? '—'
                              : `${varFmt.text} ${varFmt.side}`}
                          </td>
                          <td className="px-4 py-2">
                            {row.status === 'New' && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                New Ledger
                              </span>
                            )}
                            {row.status === 'Modified' && (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                                Modified
                              </span>
                            )}
                            {row.status === 'Removed' && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                Removed
                              </span>
                            )}
                            {row.status === 'Unchanged' && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                Unchanged
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-slate-700">
                            {row.mappedSubHead ? (
                              <span>
                                {row.mappedHead} → <strong>{row.mappedSubHead}</strong>
                              </span>
                            ) : (
                              <span className="font-semibold text-amber-700">
                                Unmapped
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
