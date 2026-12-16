import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  GitMerge,
  Plus,
  Trash2,
  Upload,
  FileCode2,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Table2,
  ScrollText,
  ToggleLeft,
  ToggleRight,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import {
  ALL_HEADS,
  ConsolidationEliminationRecord,
  ConsolidationUnitRecord,
  ConsolidationUnitType,
  EliminationType,
  EntityConfig,
  HEAD_SUBHEAD_MAP,
  HeadType,
  SubHeadType,
} from '../types/accounting';
import { ConsolidationSummary } from '../utils/consolidationEngine';
import { formatStatementAmount, getUnitLabel } from '../utils/formatters';
import { IncomingLedgerPayload } from '../utils/api';
import {
  parseTallyXml,
  readSpreadsheetForMapping,
  SpreadsheetPreviewData,
} from '../utils/fileParsers';
import { ColumnMapperModal } from './ColumnMapperModal';

interface TabConsolidationProps {
  config: EntityConfig;
  units: ConsolidationUnitRecord[];
  eliminations: ConsolidationEliminationRecord[];
  summary: ConsolidationSummary;
  consolidationMode: boolean;
  onToggleConsolidationMode: (next: boolean) => void;
  onSaveUnit: (payload: {
    unitName: string;
    unitCodeOrGstin: string;
    unitType: ConsolidationUnitType;
    rows: IncomingLedgerPayload[];
  }) => Promise<void>;
  onDeleteUnit: (unitId: string) => Promise<void>;
  onMapUnitLedger: (
    unitId: string,
    ledgerId: string,
    head: HeadType | '',
    subHead: SubHeadType | ''
  ) => Promise<void>;
  onCreateElimination: (payload: {
    description: string;
    debitUnitId: string;
    debitLedgerName: string;
    creditUnitId: string;
    creditLedgerName: string;
    amount: number;
    eliminationType: EliminationType;
  }) => Promise<void>;
  onDeleteElimination: (id: string) => Promise<void>;
}

type SubView = 'workbench' | 'columnar' | 'eliminations';

const ELIMINATION_TYPES: EliminationType[] = [
  'Inter-Branch Control',
  'Inter-Company Loan',
  'Inter-Unit Sales/Purchases',
  'Other',
];

export const TabConsolidation: React.FC<TabConsolidationProps> = ({
  config,
  units,
  eliminations,
  summary,
  consolidationMode,
  onToggleConsolidationMode,
  onSaveUnit,
  onDeleteUnit,
  onMapUnitLedger,
  onCreateElimination,
  onDeleteElimination,
}) => {
  const [subView, setSubView] = useState<SubView>('workbench');
  const [unitName, setUnitName] = useState('');
  const [unitCode, setUnitCode] = useState('');
  const [unitType, setUnitType] = useState<ConsolidationUnitType>('Branch');
  const [pendingPreview, setPendingPreview] =
    useState<SpreadsheetPreviewData | null>(null);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);
  const [columnarFy, setColumnarFy] = useState<'cy' | 'py'>('cy');

  // Manual elimination form state
  const [elimDesc, setElimDesc] = useState('');
  const [elimType, setElimType] =
    useState<EliminationType>('Inter-Branch Control');
  const [debitUnitId, setDebitUnitId] = useState('');
  const [debitLedgerName, setDebitLedgerName] = useState('');
  const [creditUnitId, setCreditUnitId] = useState('');
  const [creditLedgerName, setCreditLedgerName] = useState('');
  const [elimAmount, setElimAmount] = useState('');
  const [elimError, setElimError] = useState<string | null>(null);

  const excelRef = useRef<HTMLInputElement>(null);
  const xmlRef = useRef<HTMLInputElement>(null);

  const fmt = (val: number, dashZero = false) =>
    formatStatementAmount(val, config.roundingUnit, dashZero);
  const unitLabel = getUnitLabel(config.roundingUnit);

  const debitUnitLedgers = useMemo(() => {
    const u = summary.parsedUnits.find((p) => p.unit.id === debitUnitId);
    return u?.rows ?? [];
  }, [summary.parsedUnits, debitUnitId]);

  const creditUnitLedgers = useMemo(() => {
    const u = summary.parsedUnits.find((p) => p.unit.id === creditUnitId);
    return u?.rows ?? [];
  }, [summary.parsedUnits, creditUnitId]);

  const unitNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of units) m.set(u.id, u.unitName);
    return m;
  }, [units]);

  const handleSelectExcelForUnit = async (file: File) => {
    try {
      setUnitError(null);
      if (!unitName.trim()) {
        setUnitName(file.name.replace(/\.[^.]+$/, ''));
      }
      const preview = await readSpreadsheetForMapping(file);
      setPendingPreview(preview);
    } catch (err) {
      setUnitError(
        err instanceof Error ? err.message : 'Failed to read unit spreadsheet.'
      );
    }
  };

  const handleSelectXmlForUnit = async (file: File) => {
    try {
      setUnitError(null);
      const effectiveName = unitName.trim() || file.name.replace(/\.[^.]+$/, '');
      const text = await file.text();
      const rows = parseTallyXml(text, true);
      await onSaveUnit({
        unitName: effectiveName,
        unitCodeOrGstin: unitCode.trim(),
        unitType,
        rows,
      });
      setUnitName('');
      setUnitCode('');
    } catch (err) {
      setUnitError(
        err instanceof Error ? err.message : 'Failed to import Tally XML unit.'
      );
    }
  };

  const handleManualElimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setElimError(null);
      const amt = Math.abs(Number(elimAmount) || 0);
      await onCreateElimination({
        description:
          elimDesc.trim() ||
          `Eliminate ${creditLedgerName} vs ${debitLedgerName}`,
        debitUnitId,
        debitLedgerName,
        creditUnitId,
        creditLedgerName,
        amount: amt,
        eliminationType: elimType,
      });
      setElimDesc('');
      setElimAmount('');
    } catch (err) {
      setElimError(
        err instanceof Error ? err.message : 'Failed to create elimination.'
      );
    }
  };

  const bsRows = summary.columnarRows.filter((r) => r.section === 'BS');
  const pnlRows = summary.columnarRows.filter((r) => r.section === 'PnL');

  const isInterUnitImbalanced = Math.abs(summary.interUnitNetImbalance) >= 1;

  return (
    <div className="space-y-5">
      {/* Header & Consolidation Mode Flow Toggle */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <GitMerge className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Multi-Branch &amp; Multi-Entity Consolidation ({units.length} / 25 Units)
            </h2>
            <p className="text-xs text-slate-500">
              Import up to 25 branch / subsidiary Trial Balances, auto-detect &amp; eliminate
              inter-unit balances, and flow consolidated totals into Schedule III statements.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleConsolidationMode(!consolidationMode)}
          disabled={units.length === 0 && !consolidationMode}
          className={`min-h-[42px] inline-flex items-center justify-center gap-2.5 rounded-lg border px-4 py-2 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
            consolidationMode
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
              : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          {consolidationMode ? (
            <ToggleRight className="h-5 w-5 text-emerald-600" />
          ) : (
            <ToggleLeft className="h-5 w-5 text-slate-400" />
          )}
          <span>
            {consolidationMode
              ? 'Consolidation Flow: ACTIVE (Statements use Consolidated TB)'
              : 'Feed Consolidated TB into Main Statements'}
          </span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Consolidation Units</div>
          <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
            {units.length} <span className="text-xs font-normal text-slate-500">/ 25 max</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Consolidated Assets ({config.currentFy})</div>
          <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
            {fmt(summary.consolidatedBundle.balanceSheet.totalAssetsCY)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Eliminations Posted</div>
          <div className="mt-1 text-lg sm:text-xl font-bold text-indigo-700 tabular-nums">
            {eliminations.length} ({fmt(summary.totalEliminationAmount)})
          </div>
        </div>
        <div
          className={`rounded-xl border p-3.5 shadow-xs ${
            isInterUnitImbalanced
              ? 'border-amber-300 bg-amber-50/50'
              : 'border-emerald-200 bg-emerald-50/30'
          }`}
        >
          <div className="text-xs font-medium text-slate-600">Inter-Unit Net Variance</div>
          <div
            className={`mt-1 text-lg sm:text-xl font-bold tabular-nums ${
              isInterUnitImbalanced ? 'text-amber-800' : 'text-emerald-700'
            }`}
          >
            {fmt(summary.interUnitNetImbalance)}
          </div>
        </div>
      </div>

      {/* Sub-view switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['workbench', '1. Units & Reciprocal Eliminations', Building2],
              ['columnar', '2. Columnar BS & P&L', Table2],
              ['eliminations', '3. Elimination Audit Report', ScrollText],
            ] as [SubView, string, typeof Building2][]
          ).map(([id, lbl, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubView(id)}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                subView === id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{lbl}</span>
            </button>
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-500">{unitLabel}</span>
      </div>

      {/* SUB-VIEW 1: UNITS & ELIMINATIONS WORKBENCH */}
      {subView === 'workbench' && (
        <div className="space-y-5">
          {/* Import Unit Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                Add / Update Branch or Subsidiary Trial Balance
              </h3>
              <span className="text-xs font-medium text-slate-500">
                Remaining slots: {Math.max(0, 25 - units.length)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Unit / Branch Name *
                </label>
                <input
                  type="text"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder="e.g. Mumbai Head Office / Pune Branch"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Branch Code / GSTIN (Optional)
                </label>
                <input
                  type="text"
                  value={unitCode}
                  onChange={(e) => setUnitCode(e.target.value.toUpperCase())}
                  placeholder="e.g. 27AABCU9603R1ZM"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-1.5 text-base sm:text-sm uppercase font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Unit Type
                </label>
                <select
                  value={unitType}
                  onChange={(e) =>
                    setUnitType(e.target.value as ConsolidationUnitType)
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-base sm:text-sm"
                >
                  <option value="Head Office">Head Office</option>
                  <option value="Branch">Branch</option>
                  <option value="Subsidiary">Subsidiary</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
              <input
                ref={excelRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) await handleSelectExcelForUnit(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={units.length >= 25 && !units.some((u) => u.unitName.toLowerCase() === unitName.trim().toLowerCase())}
                onClick={() => excelRef.current?.click()}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-emerald-400" />
                <span>Import Unit Excel / CSV (Column Mapper)</span>
              </button>

              <input
                ref={xmlRef}
                type="file"
                accept=".xml"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) await handleSelectXmlForUnit(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={units.length >= 25 && !units.some((u) => u.unitName.toLowerCase() === unitName.trim().toLowerCase())}
                onClick={() => xmlRef.current?.click()}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <FileCode2 className="h-3.5 w-3.5 text-amber-600" />
                <span>Import Unit Tally XML</span>
              </button>
            </div>

            {unitError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {unitError}
              </div>
            )}
          </section>

          {/* Imported Units Accordion */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Loaded Consolidation Units ({units.length})
              </h3>
              <span className="text-xs text-slate-500">
                Click a unit row to inspect or adjust ledger mappings
              </span>
            </div>

            {units.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No branch or entity Trial Balances added yet. Upload 2 or more units above to begin consolidation.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.parsedUnits.map((pu) => {
                  const isExpanded = expandedUnitId === pu.unit.id;
                  return (
                    <div key={pu.unit.id}>
                      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-slate-50/70">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedUnitId(isExpanded ? null : pu.unit.id)
                          }
                          className="flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-slate-400" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-400" />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {pu.unit.unitName}
                              </span>
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                {pu.unit.unitType}
                              </span>
                              {pu.unit.unitCodeOrGstin && (
                                <span className="font-mono text-[11px] text-slate-500">
                                  {pu.unit.unitCodeOrGstin}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {pu.rows.length} ledgers • Dr {fmt(pu.unit.totalDebit)} | Cr{' '}
                              {fmt(pu.unit.totalCredit)}
                              {pu.unmappedCount > 0 && (
                                <span className="ml-2 font-semibold text-amber-700">
                                  • {pu.unmappedCount} unmapped
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteUnit(pu.unit.id)}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Delete Unit"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-slate-100 bg-slate-50/50 p-4 overflow-x-auto">
                          <table className="w-full min-w-[650px] border-collapse text-xs bg-white rounded-lg border border-slate-200">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-600">
                                <th className="px-3 py-2 text-left">Ledger Name</th>
                                <th className="px-3 py-2 text-left">Tally Group</th>
                                <th className="px-3 py-2 text-right">Closing</th>
                                <th className="px-3 py-2 text-left">Schedule III Head</th>
                                <th className="px-3 py-2 text-left">Sub-Head</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {pu.rows.map((r) => {
                                const rawId = r.id.replace(`${pu.unit.id}-`, '');
                                const subs = r.head ? HEAD_SUBHEAD_MAP[r.head] : [];
                                return (
                                  <tr key={r.id}>
                                    <td className="px-3 py-1.5 font-medium text-slate-900">
                                      {r.ledgerName}
                                    </td>
                                    <td className="px-3 py-1.5 text-slate-500">
                                      {r.tallyGroup || '—'}
                                    </td>
                                    <td className="px-3 py-1.5 text-right tabular-nums">
                                      {fmt(Math.abs(r.closingBalance))}{' '}
                                      {r.closingBalance < 0 ? 'Cr' : 'Dr'}
                                    </td>
                                    <td className="px-3 py-1.5">
                                      <select
                                        value={r.head}
                                        onChange={(e) => {
                                          const h = e.target.value as HeadType | '';
                                          const sh = h ? HEAD_SUBHEAD_MAP[h][0] : '';
                                          onMapUnitLedger(pu.unit.id, rawId, h, sh);
                                        }}
                                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                                      >
                                        <option value="">-- Unmapped --</option>
                                        {ALL_HEADS.map((h) => (
                                          <option key={h} value={h}>
                                            {h}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="px-3 py-1.5">
                                      <select
                                        value={r.subHead}
                                        disabled={!r.head}
                                        onChange={(e) =>
                                          onMapUnitLedger(
                                            pu.unit.id,
                                            rawId,
                                            r.head,
                                            e.target.value as SubHeadType | ''
                                          )
                                        }
                                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                                      >
                                        <option value="">-- Sub-Head --</option>
                                        {subs.map((sh) => (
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
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Auto-Detected Reciprocal Pairs & Manual Elimination Entry */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Auto-Detect Reciprocal Pairs */}
            <section className="lg:col-span-6 rounded-xl border border-indigo-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-indigo-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Auto-Detected Reciprocal Inter-Unit Ledgers ({summary.candidates.length})
                  </h3>
                </div>
              </div>

              {summary.candidates.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No pending un-eliminated reciprocal Branch/HO or inter-company ledger pairs detected across units.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {summary.candidates.map((cand) => (
                    <div
                      key={cand.key}
                      className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-3 text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">
                            {cand.description}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            Dr Elimination ({cand.debitUnitName}):{' '}
                            <strong>{cand.debitLedgerName}</strong> (Cr{' '}
                            {fmt(cand.debitLedgerCrBalance)}) • Cr Elimination (
                            {cand.creditUnitName}): <strong>{cand.creditLedgerName}</strong>{' '}
                            (Dr {fmt(cand.creditLedgerDrBalance)})
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                          {cand.eliminationType}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-semibold text-slate-700">
                          Suggested Amount: <strong>{fmt(cand.suggestedAmount)}</strong>
                          {cand.variance > 0.5 && (
                            <span className="ml-2 text-amber-700">
                              (Unreconciled diff: {fmt(cand.variance)})
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateElimination({
                              description: cand.description,
                              debitUnitId: cand.debitUnitId,
                              debitLedgerName: cand.debitLedgerName,
                              creditUnitId: cand.creditUnitId,
                              creditLedgerName: cand.creditLedgerName,
                              amount: cand.suggestedAmount,
                              eliminationType: cand.eliminationType,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Eliminate Pair</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Manual Elimination Journal Form */}
            <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Post Manual Inter-Unit Elimination Journal
                </h3>
                <p className="text-[11px] text-slate-500">
                  Debits the Cr-balance ledger (+Dr) and Credits the Dr-balance ledger (−Cr) so BS remains tallied.
                </p>
              </div>

              <form onSubmit={handleManualElimSubmit} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Elimination Category
                    </label>
                    <select
                      value={elimType}
                      onChange={(e) =>
                        setElimType(e.target.value as EliminationType)
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      {ELIMINATION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Amount (₹) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      value={elimAmount}
                      onChange={(e) => setElimAmount(e.target.value)}
                      placeholder="e.g. 500000"
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Narration / Description
                  </label>
                  <input
                    type="text"
                    value={elimDesc}
                    onChange={(e) => setElimDesc(e.target.value)}
                    placeholder="e.g. Eliminate HO vs Pune Branch current account"
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-indigo-800">
                      Dr Leg Unit (Cancels Cr / Liab / Sales)
                    </label>
                    <select
                      value={debitUnitId}
                      onChange={(e) => {
                        setDebitUnitId(e.target.value);
                        setDebitLedgerName('');
                      }}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                    >
                      <option value="">-- Select Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitName}
                        </option>
                      ))}
                    </select>
                    <select
                      value={debitLedgerName}
                      disabled={!debitUnitId}
                      onChange={(e) => setDebitLedgerName(e.target.value)}
                      className="mt-1.5 w-full rounded border border-slate-300 bg-white px-2 py-1.5 disabled:bg-slate-100"
                    >
                      <option value="">-- Select Ledger --</option>
                      {debitUnitLedgers.map((l) => (
                        <option key={l.id} value={l.ledgerName}>
                          {l.ledgerName} ({fmt(Math.abs(l.closingBalance))}{' '}
                          {l.closingBalance < 0 ? 'Cr' : 'Dr'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-emerald-800">
                      Cr Leg Unit (Cancels Dr / Asset / Purch)
                    </label>
                    <select
                      value={creditUnitId}
                      onChange={(e) => {
                        setCreditUnitId(e.target.value);
                        setCreditLedgerName('');
                      }}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                    >
                      <option value="">-- Select Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitName}
                        </option>
                      ))}
                    </select>
                    <select
                      value={creditLedgerName}
                      disabled={!creditUnitId}
                      onChange={(e) => setCreditLedgerName(e.target.value)}
                      className="mt-1.5 w-full rounded border border-slate-300 bg-white px-2 py-1.5 disabled:bg-slate-100"
                    >
                      <option value="">-- Select Ledger --</option>
                      {creditUnitLedgers.map((l) => (
                        <option key={l.id} value={l.ledgerName}>
                          {l.ledgerName} ({fmt(Math.abs(l.closingBalance))}{' '}
                          {l.closingBalance < 0 ? 'Cr' : 'Dr'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {elimError && (
                  <div className="text-rose-700 font-medium">{elimError}</div>
                )}

                <button
                  type="submit"
                  className="min-h-[40px] w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Post Consolidation Elimination</span>
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: COLUMNAR BALANCE SHEET & P&L */}
      {subView === 'columnar' && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Columnar Balance Sheet &amp; Statement of Profit &amp; Loss
              </h3>
              <p className="text-xs text-slate-500">
                Unit-wise columns ({units.length} units) + Gross Total + Eliminations = Consolidated Net Total
              </p>
            </div>
            <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setColumnarFy('cy')}
                className={`rounded-md px-3 py-1 cursor-pointer ${
                  columnarFy === 'cy'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600'
                }`}
              >
                Current Year ({config.currentFy})
              </button>
              <button
                type="button"
                onClick={() => setColumnarFy('py')}
                className={`rounded-md px-3 py-1 cursor-pointer ${
                  columnarFy === 'py'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600'
                }`}
              >
                Previous Year ({config.previousFy})
              </button>
            </div>
          </div>

          {units.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Import at least 1 consolidation unit to view the columnar comparison table.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[780px] mobile-sticky-table border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    <th className="sticky left-0 bg-slate-100 z-20 px-4 py-2.5 text-left min-w-[240px]">
                      Particulars
                    </th>
                    {summary.parsedUnits.map((pu) => (
                      <th
                        key={pu.unit.id}
                        className="px-3 py-2.5 text-right min-w-[120px]"
                      >
                        {pu.unit.unitName}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right min-w-[125px] bg-slate-200/60">
                      Gross Total
                    </th>
                    <th className="px-3 py-2.5 text-right min-w-[125px] bg-amber-50 text-amber-900">
                      Eliminations
                    </th>
                    <th className="px-4 py-2.5 text-right min-w-[140px] bg-emerald-50 text-emerald-900">
                      Consolidated Net
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-900/5 font-bold text-slate-800">
                    <td
                      colSpan={summary.parsedUnits.length + 4}
                      className="px-4 py-2 uppercase tracking-wider"
                    >
                      Part A — Balance Sheet
                    </td>
                  </tr>
                  {bsRows.map((row) => {
                    const vals =
                      columnarFy === 'cy' ? row.unitValuesCY : row.unitValuesPY;
                    const gross = columnarFy === 'cy' ? row.grossCY : row.grossPY;
                    const elim = columnarFy === 'cy' ? row.elimCY : row.elimPY;
                    const net = columnarFy === 'cy' ? row.netCY : row.netPY;
                    return (
                      <tr
                        key={row.key}
                        className={
                          row.isTotal
                            ? 'bg-slate-100 font-bold text-slate-900'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-4 py-2 text-slate-800">{row.label}</td>
                        {vals.map((v, idx) => (
                          <td
                            key={idx}
                            className="px-3 py-2 text-right tabular-nums text-slate-700"
                          >
                            {fmt(v, true)}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right tabular-nums bg-slate-50 font-semibold">
                          {fmt(gross, true)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums bg-amber-50/40 text-amber-900">
                          {fmt(elim, true)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums bg-emerald-50/40 font-bold text-emerald-950">
                          {fmt(net, true)}
                        </td>
                      </tr>
                    );
                  })}

                  <tr className="bg-slate-900/5 font-bold text-slate-800">
                    <td
                      colSpan={summary.parsedUnits.length + 4}
                      className="px-4 py-2 uppercase tracking-wider"
                    >
                      Part B — Statement of Profit &amp; Loss
                    </td>
                  </tr>
                  {pnlRows.map((row) => {
                    const vals =
                      columnarFy === 'cy' ? row.unitValuesCY : row.unitValuesPY;
                    const gross = columnarFy === 'cy' ? row.grossCY : row.grossPY;
                    const elim = columnarFy === 'cy' ? row.elimCY : row.elimPY;
                    const net = columnarFy === 'cy' ? row.netCY : row.netPY;
                    return (
                      <tr
                        key={row.key}
                        className={
                          row.isTotal
                            ? 'bg-slate-100 font-bold text-slate-900'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-4 py-2 text-slate-800">{row.label}</td>
                        {vals.map((v, idx) => (
                          <td
                            key={idx}
                            className="px-3 py-2 text-right tabular-nums text-slate-700"
                          >
                            {fmt(v, true)}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right tabular-nums bg-slate-50 font-semibold">
                          {fmt(gross, true)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums bg-amber-50/40 text-amber-900">
                          {fmt(elim, true)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums bg-emerald-50/40 font-bold text-emerald-950">
                          {fmt(net, true)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SUB-VIEW 3: ELIMINATION AUDIT REPORT */}
      {subView === 'eliminations' && (
        <div className="space-y-4">
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 text-xs ${
              isInterUnitImbalanced
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {isInterUnitImbalanced ? (
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            )}
            <div>
              <div className="font-bold">
                {isInterUnitImbalanced
                  ? `Inter-Unit Reconciliation Alert: Remaining Imbalance of ${fmt(
                      Math.abs(summary.interUnitNetImbalance)
                    )}`
                  : 'Inter-Unit Debits & Credits Fully Reconciled (₹0 Net Residual Variance)'}
              </div>
              <p className="mt-0.5 opacity-90">
                Residual Inter-Unit Debit Balances: {fmt(summary.interUnitDrTotalPostElim)} •
                Residual Inter-Unit Credit Balances: {fmt(summary.interUnitCrTotalPostElim)} •
                Consolidated BS Difference:{' '}
                {fmt(summary.consolidatedBundle.balanceSheet.differenceCY)}
              </p>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                Elimination Audit Trail ({eliminations.length} Entries)
              </h3>
            </div>
            {eliminations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No elimination journal entries posted yet.
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-600">
                      <th className="px-4 py-2.5 text-left">Type</th>
                      <th className="px-4 py-2.5 text-left">Description</th>
                      <th className="px-4 py-2.5 text-left">Dr Leg (+Dr)</th>
                      <th className="px-4 py-2.5 text-left">Cr Leg (−Cr)</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5 text-center w-14">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {eliminations.map((el) => (
                      <tr key={el.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2">
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {el.eliminationType}
                          </span>
                        </td>
                        <td className="px-4 py-2 font-medium text-slate-900">
                          {el.description}
                        </td>
                        <td className="px-4 py-2 text-slate-700">
                          <strong>{unitNameById.get(el.debitUnitId) ?? 'Unit'}</strong>:{' '}
                          {el.debitLedgerName}
                        </td>
                        <td className="px-4 py-2 text-slate-700">
                          <strong>{unitNameById.get(el.creditUnitId) ?? 'Unit'}</strong>:{' '}
                          {el.creditLedgerName}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums font-bold text-slate-900">
                          {fmt(el.amount)}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteElimination(el.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {pendingPreview && (
        <ColumnMapperModal
          preview={pendingPreview}
          onCancel={() => setPendingPreview(null)}
          onConfirm={async (mappedRows) => {
            await onSaveUnit({
              unitName: unitName.trim() || pendingPreview.fileName.replace(/\.[^.]+$/, ''),
              unitCodeOrGstin: unitCode.trim(),
              unitType,
              rows: mappedRows,
            });
            setPendingPreview(null);
            setUnitName('');
            setUnitCode('');
          }}
        />
      )}
    </div>
  );
};
