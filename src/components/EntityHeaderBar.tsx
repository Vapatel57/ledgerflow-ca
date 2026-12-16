import React from 'react';
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Scale,
  FolderKanban,
  Layers,
  Trash2,
} from 'lucide-react';
import {
  ConstitutionType,
  EntityConfig,
  RoundingUnit,
  TrialBalanceVersionSummary,
} from '../types/accounting';
import { BalanceSheetData } from '../utils/financialEngine';
import { formatStatementAmount } from '../utils/formatters';

interface EntityHeaderBarProps {
  config: EntityConfig;
  activeVersion: TrialBalanceVersionSummary | null;
  versions: TrialBalanceVersionSummary[];
  onSelectVersion: (versionId: string) => void;
  onDeleteVersion: (versionId: string) => Promise<void>;
  onChangeConfig: (next: Partial<EntityConfig>) => void;
  onOpenClientManager: () => void;
  balanceSheet: BalanceSheetData;
  unmappedCount: number;
  hasRows: boolean;
}

const CONSTITUTIONS: ConstitutionType[] = [
  'Proprietorship',
  'Partnership Firm',
  'LLP',
  'Private Limited Company',
];

const ROUNDING_UNITS: RoundingUnit[] = [
  'Actuals (₹)',
  'Hundreds',
  'Thousands',
  'Lakhs',
  'Crores',
];

export const EntityHeaderBar: React.FC<EntityHeaderBarProps> = ({
  config,
  activeVersion,
  versions,
  onSelectVersion,
  onDeleteVersion,
  onChangeConfig,
  onOpenClientManager,
  balanceSheet,
  unmappedCount,
  hasRows,
}) => {
  return (
    <header className="no-print sm:sticky sm:top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90 shadow-xs">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
              <Scale className="h-5 w-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  LedgerFlow CA
                </h1>
                <span className="hidden sm:inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                  Schedule III &amp; ICAI NCE
                </span>
                {activeVersion && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    <Layers className="h-3 w-3" />
                    v{activeVersion.versionNumber} ({activeVersion.sourceType})
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-500">
                {config.clientName}
                {config.panOrCin ? ` • ${config.panOrCin}` : ''} • {config.currentFy}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end">
            {hasRows && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                  balanceSheet.isTallied && unmappedCount === 0
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-amber-50 text-amber-800 ring-amber-200'
                }`}
              >
                {balanceSheet.isTallied && unmappedCount === 0 ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>BS Tallied (₹0 Diff)</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    <span>
                      {unmappedCount > 0
                        ? `${unmappedCount} Unmapped`
                        : `Diff: ${formatStatementAmount(
                            balanceSheet.differenceCY,
                            config.roundingUnit
                          )}`}
                    </span>
                  </>
                )}
              </div>
            )}

            {versions.length > 1 && activeVersion && (
              <select
                value={activeVersion.id}
                onChange={(e) => onSelectVersion(e.target.value)}
                title="Switch Trial Balance Version"
                className="min-h-[40px] flex-1 sm:flex-initial rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-base sm:text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    TB v{v.versionNumber} ({v.sourceType})
                  </option>
                ))}
              </select>
            )}

            {activeVersion && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete Trial Balance v${activeVersion.versionNumber} (${activeVersion.sourceType})? This cannot be undone.`
                    )
                  ) {
                    onDeleteVersion(activeVersion.id);
                  }
                }}
                title={`Delete TB v${activeVersion.versionNumber}`}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Delete v{activeVersion.versionNumber}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenClientManager}
              className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FolderKanban className="h-3.5 w-3.5 text-emerald-400" />
              <span>Clients &amp; Workspaces</span>
            </button>
          </div>
        </div>

        {/* Entity Control Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 py-3">
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Building2 className="h-3 w-3" />
              Client / Entity Name
            </label>
            <input
              type="text"
              value={config.clientName}
              onChange={(e) => onChangeConfig({ clientName: e.target.value })}
              className="w-full min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              PAN / CIN
            </label>
            <input
              type="text"
              value={config.panOrCin}
              onChange={(e) =>
                onChangeConfig({ panOrCin: e.target.value.toUpperCase() })
              }
              className="w-full min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base sm:text-sm font-mono uppercase text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Constitution
            </label>
            <select
              value={config.entityType}
              onChange={(e) =>
                onChangeConfig({ entityType: e.target.value as ConstitutionType })
              }
              className="w-full min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {CONSTITUTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Current FY
            </label>
            <input
              type="number"
              min={2000}
              max={2099}
              step={1}
              value={config.currentFy.match(/\d{4}/)?.[0] ?? config.currentFy}
              onChange={(e) => {
                const val = e.target.value;
                const num = Number(val);
                if (Number.isInteger(num) && num >= 2000 && num <= 2099) {
                  onChangeConfig({ currentFy: val, previousFy: String(num - 1) });
                } else {
                  onChangeConfig({ currentFy: val });
                }
              }}
              className="w-full min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base sm:text-sm font-medium tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Prev FY
            </label>
            <input
              type="number"
              min={1999}
              max={2099}
              step={1}
              value={config.previousFy.match(/\d{4}/)?.[0] ?? config.previousFy}
              onChange={(e) => onChangeConfig({ previousFy: e.target.value })}
              className="w-full min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base sm:text-sm font-medium tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Rounding Unit
            </label>
            <select
              value={config.roundingUnit}
              onChange={(e) =>
                onChangeConfig({ roundingUnit: e.target.value as RoundingUnit })
              }
              className="w-full min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {ROUNDING_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </header>
  );
};
