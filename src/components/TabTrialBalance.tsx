import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Search,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
  FileSpreadsheet,
  FileCode2,
  RefreshCw,
  ArrowRight,
  DatabaseZap,
  PlusCircle,
  History,
} from 'lucide-react';
import {
  ALL_HEADS,
  EntityConfig,
  FinancialYearRecord,
  HEAD_SUBHEAD_MAP,
  HeadType,
  SubHeadType,
  TrialBalanceRow,
} from '../types/accounting';
import { FinancialStatementsBundle } from '../utils/financialEngine';
import { formatTBAmount } from '../utils/formatters';

interface TabTrialBalanceProps {
  rows: TrialBalanceRow[];
  config: EntityConfig;
  bundle: FinancialStatementsBundle;
  syncingTally: boolean;
  onSyncTally: () => Promise<void>;
  onSelectSpreadsheetFile: (file: File) => Promise<void>;
  onSelectPySpreadsheetFile: (file: File) => Promise<void>;
  onPullFromPrevFy: (sourceFyId: string) => Promise<void>;
  prevFyWorkspace: FinancialYearRecord | null;
  attachingPy: boolean;
  pyAttachNotice: string | null;
  onSelectXmlFile: (file: File) => Promise<void>;
  onUpdateMapping: (
    id: string,
    head: HeadType | '',
    subHead: SubHeadType | '',
    saveRuleScope: 'client' | 'global' | 'none'
  ) => Promise<void>;
  onOpenAdjustmentModal: () => void;
  hasActiveVersion: boolean;
  onGoToStatements: () => void;
  uploadError: string | null;
}

type FilterMode = 'all' | 'unmapped' | 'auto' | 'user';

export const TabTrialBalance: React.FC<TabTrialBalanceProps> = ({
  rows,
  config,
  bundle,
  syncingTally,
  onSyncTally,
  onSelectSpreadsheetFile,
  onSelectPySpreadsheetFile,
  onPullFromPrevFy,
  prevFyWorkspace,
  attachingPy,
  pyAttachNotice,
  onSelectXmlFile,
  onUpdateMapping,
  onOpenAdjustmentModal,
  hasActiveVersion,
  onGoToStatements,
  uploadError,
}) => {
  const excelInputRef = useRef<HTMLInputElement>(null);
  const pyExcelInputRef = useRef<HTMLInputElement>(null);
  const xmlInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [saveScope, setSaveScope] = useState<'client' | 'global'>('client');
  const [isDragging, setIsDragging] = useState(false);

  const counts = useMemo(() => {
    let auto = 0;
    let user = 0;
    let unmapped = 0;
    for (const r of rows) {
      if (r.mappingStatus === 'Auto-Mapped') auto++;
      else if (r.mappingStatus === 'User-Mapped') user++;
      else unmapped++;
    }
    return { auto, user, unmapped, total: rows.length };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterMode === 'unmapped' && r.mappingStatus !== 'Unmapped') {
        return false;
      }
      if (filterMode === 'auto' && r.mappingStatus !== 'Auto-Mapped') {
        return false;
      }
      if (filterMode === 'user' && r.mappingStatus !== 'User-Mapped') {
        return false;
      }
      if (!q) return true;
      return (
        r.ledgerName.toLowerCase().includes(q) ||
        r.tallyGroup.toLowerCase().includes(q) ||
        r.head.toLowerCase().includes(q) ||
        r.subHead.toLowerCase().includes(q)
      );
    });
  }, [rows, search, filterMode]);

  const handleDispatchFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'xml') {
      await onSelectXmlFile(file);
    } else {
      await onSelectSpreadsheetFile(file);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleDispatchFile(file);
    }
  };

  const handleHeadSelect = async (row: TrialBalanceRow, newHead: HeadType | '') => {
    if (!newHead) {
      await onUpdateMapping(row.id, '', '', 'none');
      return;
    }
    const validSubs = HEAD_SUBHEAD_MAP[newHead];
    const nextSub = validSubs.includes(row.subHead as SubHeadType)
      ? (row.subHead as SubHeadType)
      : validSubs[0];
    await onUpdateMapping(row.id, newHead, nextSub, saveScope);
  };

  const { tbTotals } = bundle;

  return (
    <div className="space-y-4">
      {/* Three Real Ingestion Pipelines */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-4 sm:p-5 transition-colors ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-300 bg-white'
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Import Trial Balance ({config.currentFy})
              </h2>
              <p className="text-xs text-slate-500">
                Each import creates a new version (v1, v2, v3...) in SQLite, preserves
                prior mappings, and auto-classifies new ledgers via saved{' '}
                <code>MappingRule</code>s.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              disabled={syncingTally}
              onClick={onSyncTally}
              className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingTally ? 'animate-spin' : ''}`} />
              <span>{syncingTally ? 'Syncing TallyPrime...' : 'Sync from TallyPrime'}</span>
            </button>

            <input
              ref={xmlInputRef}
              type="file"
              accept=".xml"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await onSelectXmlFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => xmlInputRef.current?.click()}
              className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5 text-amber-600" />
              <span>Upload Tally XML</span>
            </button>

            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await onSelectSpreadsheetFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => excelInputRef.current?.click()}
              className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
              <span>Upload Excel / CSV (Column Mapper)</span>
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 border border-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <DatabaseZap className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No Trial Balance Imported for {config.clientName} ({config.currentFy})
          </h3>
          <p className="mx-auto mt-1 max-w-lg text-xs text-slate-500 leading-relaxed">
            Use <strong>Sync from TallyPrime</strong> (via local bridge on port 9001),{' '}
            <strong>Upload Tally XML</strong> (exported from TallyPrime Trial Balance / Master),
            or <strong>Upload Excel / CSV</strong> with the interactive Column Mapper modal.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded-xl border p-3 sm:p-4 text-left transition-all cursor-pointer ${
                filterMode === 'all'
                  ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-medium text-slate-500">Total Ledgers</div>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                <span className="text-lg sm:text-2xl font-bold text-slate-900 tabular-nums">
                  {counts.total}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {Math.round(((counts.auto + counts.user) / counts.total) * 100)}% mapped
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('auto')}
              className={`rounded-xl border p-3 sm:p-4 text-left transition-all cursor-pointer ${
                filterMode === 'auto'
                  ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Auto-Mapped</span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                <span className="text-lg sm:text-2xl font-bold text-emerald-700 tabular-nums">
                  {counts.auto}
                </span>
                <span className="text-[11px] text-indigo-600 font-medium">
                  {counts.user} user-mapped
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('unmapped')}
              className={`rounded-xl border p-3 sm:p-4 text-left transition-all cursor-pointer ${
                filterMode === 'unmapped'
                  ? 'border-amber-500 bg-amber-50/60 ring-1 ring-amber-500'
                  : counts.unmapped > 0
                  ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>Unmapped</span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                <span
                  className={`text-lg sm:text-2xl font-bold tabular-nums ${
                    counts.unmapped > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {counts.unmapped}
                </span>
                <span className="text-[11px] text-slate-600">
                  {counts.unmapped > 0 ? 'Tap to filter' : 'All mapped'}
                </span>
              </div>
            </button>

            <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">
                TB Closing ({config.currentFy})
              </div>
              <div className="mt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                <span
                  className={`text-sm sm:text-base font-bold tabular-nums truncate ${
                    Math.abs(tbTotals.cyClosingNetDiff) < 0.5
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {Math.abs(tbTotals.cyClosingNetDiff) < 0.5
                    ? `₹${new Intl.NumberFormat('en-IN').format(
                        Math.round(tbTotals.cyClosingDr)
                      )}`
                    : `Diff: ₹${new Intl.NumberFormat('en-IN').format(
                        Math.round(Math.abs(tbTotals.cyClosingNetDiff))
                      )}`}
                </span>
                <button
                  type="button"
                  onClick={onGoToStatements}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  <span>Statements</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Previous Year Comparative Link / Upload Bar */}
          {hasActiveVersion && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 px-4 py-3">
              <div className="flex items-start gap-2.5 text-xs">
                <History className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">
                    Previous Year ({config.previousFy}) Comparative Figures
                    {tbTotals.pyClosingDr > 0 || tbTotals.pyClosingCr > 0 ? (
                      <span className="ml-2 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        Loaded: Dr ₹{new Intl.NumberFormat('en-IN').format(Math.round(tbTotals.pyClosingDr))}
                      </span>
                    ) : (
                      <span className="ml-2 inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Not Loaded Yet
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {pyAttachNotice
                      ? pyAttachNotice
                      : `Link balances from your ${config.previousFy} workspace or upload a standalone Previous Year Trial Balance Excel/CSV to populate the ${config.previousFy} comparative column, Cash Flow & YoY Ratios.`}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                {prevFyWorkspace && (
                  <button
                    type="button"
                    disabled={attachingPy}
                    onClick={() => onPullFromPrevFy(prevFyWorkspace.id)}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>
                      {attachingPy
                        ? 'Linking PY...'
                        : `Pull PY from FY ${prevFyWorkspace.currentFyLabel}`}
                    </span>
                  </button>
                )}

                <input
                  ref={pyExcelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) await onSelectPySpreadsheetFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={attachingPy}
                  onClick={() => pyExcelInputRef.current?.click()}
                  className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Upload PY Excel ({config.previousFy})</span>
                </button>
              </div>
            </div>
          )}

          {/* Search, Filter & Rule Learning Scope */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:px-4 sm:py-2.5">
            <div className="relative flex-1 min-w-0 sm:min-w-[220px] sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ledger, Tally group, Head..."
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 hidden sm:inline" />
              {(
                [
                  ['all', 'All'],
                  ['unmapped', `Unmapped (${counts.unmapped})`],
                  ['auto', 'Auto-Mapped'],
                  ['user', `User-Mapped (${counts.user})`],
                ] as [FilterMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    filterMode === mode
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}

              <div className="flex items-center gap-1.5 sm:border-l sm:border-slate-200 sm:pl-2">
                <span className="text-[11px] font-medium text-slate-500">
                  Learn Rule:
                </span>
                <select
                  value={saveScope}
                  onChange={(e) =>
                    setSaveScope(e.target.value as 'client' | 'global')
                  }
                  className="min-h-[36px] rounded border border-slate-200 bg-slate-50 px-2 py-1 text-base sm:text-xs font-semibold text-slate-700"
                >
                  <option value="client">Client Rule</option>
                  <option value="global">Global Firm Rule</option>
                </select>
              </div>

              {hasActiveVersion && (
                <button
                  type="button"
                  onClick={onOpenAdjustmentModal}
                  className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>+ Add Manual Adjustment / Closing Stock</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Ledger Card List (< md) */}
          <div className="block md:hidden space-y-3">
            {filteredRows.map((row) => {
              const closeFmt = formatTBAmount(row.closingBalance);
              const prevFmt = formatTBAmount(row.prevYearClosing);
              const subHeads = row.head ? HEAD_SUBHEAD_MAP[row.head] : [];
              const isUnmapped = row.mappingStatus === 'Unmapped';

              return (
                <div
                  key={row.id}
                  className={`rounded-xl border p-3.5 shadow-xs space-y-3 ${
                    isUnmapped
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900 break-words">
                        {row.ledgerName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.tallyGroup || 'No Tally Group'}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {row.mappingStatus === 'Auto-Mapped' && (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          Auto-Mapped
                        </span>
                      )}
                      {row.mappingStatus === 'User-Mapped' && (
                        <span className="inline-flex rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                          User-Mapped
                        </span>
                      )}
                      {row.mappingStatus === 'Unmapped' && (
                        <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-300">
                          Unmapped
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-slate-500">
                        Closing ({config.currentFy})
                      </div>
                      <div className="font-bold tabular-nums text-slate-900">
                        {closeFmt.text}{' '}
                        {closeFmt.side && (
                          <span
                            className={
                              closeFmt.side === 'Dr'
                                ? 'text-indigo-600'
                                : 'text-emerald-600'
                            }
                          >
                            {closeFmt.side}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase font-semibold text-slate-500">
                        Prev Yr ({config.previousFy})
                      </div>
                      <div className="font-medium tabular-nums text-slate-700">
                        {prevFmt.text} {prevFmt.side}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Schedule III Head
                      </label>
                      <select
                        value={row.head}
                        onChange={(e) =>
                          handleHeadSelect(row, e.target.value as HeadType | '')
                        }
                        className={`w-full min-h-[40px] rounded-lg border px-2.5 py-1.5 text-base font-medium ${
                          isUnmapped
                            ? 'border-amber-400 bg-white text-slate-900'
                            : 'border-slate-200 bg-white text-slate-800'
                        }`}
                      >
                        <option value="">-- Select Head --</option>
                        {ALL_HEADS.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Sub-Head
                      </label>
                      <select
                        value={row.subHead}
                        disabled={!row.head}
                        onChange={(e) =>
                          onUpdateMapping(
                            row.id,
                            row.head,
                            e.target.value as SubHeadType | '',
                            saveScope
                          )
                        }
                        className={`w-full min-h-[40px] rounded-lg border px-2.5 py-1.5 text-base font-medium disabled:bg-slate-100 disabled:text-slate-400 ${
                          isUnmapped
                            ? 'border-amber-400 bg-white text-slate-900'
                            : 'border-slate-200 bg-white text-slate-800'
                        }`}
                      >
                        <option value="">-- Select Sub-Head --</option>
                        {subHeads.map((sh) => (
                          <option key={sh} value={sh}>
                            {sh}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Spreadsheet Mapping Table (>= md) */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="max-h-[580px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-2.5 py-2.5 min-w-[155px]">Ledger Name</th>
                    <th className="px-2 py-2.5 min-w-[115px]">Tally Group</th>
                    <th className="px-2 py-2.5 text-right min-w-[72px]">Opening</th>
                    <th className="px-2 py-2.5 text-right min-w-[78px]">Debit</th>
                    <th className="px-2 py-2.5 text-right min-w-[78px]">Credit</th>
                    <th className="px-2 py-2.5 text-right min-w-[98px]">
                      Closing ({config.currentFy})
                    </th>
                    <th className="px-2 py-2.5 text-right min-w-[78px]">
                      Prev ({config.previousFy})
                    </th>
                    <th className="px-2 py-2.5 min-w-[95px]">Status</th>
                    <th className="px-2 py-2.5 min-w-[160px]">Schedule III Head</th>
                    <th className="px-2 py-2.5 min-w-[175px]">Sub-Head</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((row) => {
                    const openFmt = formatTBAmount(row.openingBalance);
                    const closeFmt = formatTBAmount(row.closingBalance);
                    const prevFmt = formatTBAmount(row.prevYearClosing);
                    const subHeads = row.head ? HEAD_SUBHEAD_MAP[row.head] : [];
                    const isUnmapped = row.mappingStatus === 'Unmapped';

                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isUnmapped
                            ? 'bg-amber-50/50 hover:bg-amber-50'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {row.ledgerName}
                        </td>
                        <td className="px-3 py-2 text-slate-500">
                          {row.tallyGroup || '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {openFmt.text}{' '}
                          {openFmt.side && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              {openFmt.side}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                          {row.debit > 0
                            ? new Intl.NumberFormat('en-IN').format(row.debit)
                            : '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                          {row.credit > 0
                            ? new Intl.NumberFormat('en-IN').format(row.credit)
                            : '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-900">
                          {closeFmt.text}{' '}
                          {closeFmt.side && (
                            <span
                              className={`text-[10px] font-bold ${
                                closeFmt.side === 'Dr'
                                  ? 'text-indigo-600'
                                  : 'text-emerald-600'
                              }`}
                            >
                              {closeFmt.side}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {prevFmt.text}{' '}
                          {prevFmt.side && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              {prevFmt.side}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {row.mappingStatus === 'Auto-Mapped' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                              Auto-Mapped
                            </span>
                          )}
                          {row.mappingStatus === 'User-Mapped' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                              User-Mapped
                            </span>
                          )}
                          {row.mappingStatus === 'Unmapped' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-300">
                              Unmapped
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={row.head}
                            onChange={(e) =>
                              handleHeadSelect(row, e.target.value as HeadType | '')
                            }
                            className={`w-full rounded border px-2 py-1 text-xs font-medium focus:outline-none ${
                              isUnmapped
                                ? 'border-amber-400 bg-white text-slate-900'
                                : 'border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            <option value="">-- Select Head --</option>
                            {ALL_HEADS.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={row.subHead}
                            disabled={!row.head}
                            onChange={(e) =>
                              onUpdateMapping(
                                row.id,
                                row.head,
                                e.target.value as SubHeadType | '',
                                saveScope
                              )
                            }
                            className={`w-full rounded border px-2 py-1 text-xs font-medium focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 ${
                              isUnmapped
                                ? 'border-amber-400 bg-white text-slate-900'
                                : 'border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            <option value="">-- Select Sub-Head --</option>
                            {subHeads.map((sh) => (
                              <option key={sh} value={sh}>
                                {sh}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="sticky bottom-0 bg-slate-900 text-white text-xs font-semibold">
                  <tr>
                    <td colSpan={2} className="px-3 py-2.5">
                      Control Totals ({rows.length} Ledgers)
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      Dr {new Intl.NumberFormat('en-IN').format(Math.round(tbTotals.cyOpeningDr))}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {new Intl.NumberFormat('en-IN').format(Math.round(tbTotals.cyDebitTotal))}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {new Intl.NumberFormat('en-IN').format(Math.round(tbTotals.cyCreditTotal))}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      Dr {new Intl.NumberFormat('en-IN').format(Math.round(tbTotals.cyClosingDr))} / Cr{' '}
                      {new Intl.NumberFormat('en-IN').format(Math.round(tbTotals.cyClosingCr))}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      Dr {new Intl.NumberFormat('en-IN').format(Math.round(tbTotals.pyClosingDr))}
                    </td>
                    <td colSpan={3} className="px-3 py-2.5 text-right">
                      {Math.abs(tbTotals.cyClosingNetDiff) < 0.5 ? (
                        <span className="text-emerald-400">
                          ✓ Debit = Credit (Diff: ₹0)
                        </span>
                      ) : (
                        <span className="text-rose-300">
                          Imbalance: ₹{Math.round(tbTotals.cyClosingNetDiff)}
                        </span>
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
