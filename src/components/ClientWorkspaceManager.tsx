import React, { useState } from 'react';
import {
  Building2,
  Plus,
  FolderOpen,
  Trash2,
  Scale,
  Calendar,
  FileSpreadsheet,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import {
  ClientRecord,
  ConstitutionType,
  FinancialYearRecord,
  RoundingUnit,
} from '../types/accounting';

interface ClientWorkspaceManagerProps {
  clients: ClientRecord[];
  activeClientId: string | null;
  activeFyId: string | null;
  loading: boolean;
  onSelectWorkspace: (clientId: string, fyId: string) => void;
  onCreateClient: (payload: {
    name: string;
    constitution: ConstitutionType;
    panOrCin: string;
    roundingUnit: RoundingUnit;
    currentFyLabel: string;
    prevFyLabel: string;
  }) => Promise<void>;
  onAddFinancialYear: (
    clientId: string,
    currentFyLabel: string,
    prevFyLabel: string
  ) => Promise<void>;
  onDeleteClient: (clientId: string) => Promise<void>;
  onClose?: () => void;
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

export const ClientWorkspaceManager: React.FC<ClientWorkspaceManagerProps> = ({
  clients,
  activeClientId,
  activeFyId,
  loading,
  onSelectWorkspace,
  onCreateClient,
  onAddFinancialYear,
  onDeleteClient,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [panOrCin, setPanOrCin] = useState('');
  const [constitution, setConstitution] =
    useState<ConstitutionType>('Private Limited Company');
  const [currentFyLabel, setCurrentFyLabel] = useState('2026');
  const [prevFyLabel, setPrevFyLabel] = useState('2025');
  const [roundingUnit, setRoundingUnit] = useState<RoundingUnit>('Actuals (₹)');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [addingFyForClient, setAddingFyForClient] = useState<string | null>(null);
  const [newFyCurrent, setNewFyCurrent] = useState('2026');
  const [newFyPrev, setNewFyPrev] = useState('2025');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Client Name is required.');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      await onCreateClient({
        name: name.trim(),
        constitution,
        panOrCin: panOrCin.trim().toUpperCase(),
        roundingUnit,
        currentFyLabel: currentFyLabel.trim() || '2026',
        prevFyLabel: prevFyLabel.trim() || '2025',
      });
      setName('');
      setPanOrCin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create client.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFy = async (clientId: string) => {
    if (!newFyCurrent.trim()) return;
    try {
      await onAddFinancialYear(clientId, newFyCurrent.trim(), newFyPrev.trim());
      setAddingFyForClient(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add Financial Year.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-xs">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">LedgerFlow CA</h1>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  SQLite Persistence • Schedule III &amp; ICAI NCE
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Client Workspace Manager — Create or open an audit engagement
              </p>
            </div>
          </div>

          {onClose && activeClientId && activeFyId && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <span>Return to Active Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8">
        <div className="grid grid-cols-1 gap-6 lg:gap-8 lg:grid-cols-12">
          {/* Left: Create New Client Form */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Plus className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Create New Client Workspace
                </h2>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Client / Legal Entity Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter legal entity name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      PAN / CIN / LLPIN
                    </label>
                    <input
                      type="text"
                      value={panOrCin}
                      onChange={(e) => setPanOrCin(e.target.value.toUpperCase())}
                      placeholder="e.g. AABCS1429B"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Rounding Unit
                    </label>
                    <select
                      value={roundingUnit}
                      onChange={(e) =>
                        setRoundingUnit(e.target.value as RoundingUnit)
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      {ROUNDING_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Constitution *
                  </label>
                  <select
                    value={constitution}
                    onChange={(e) =>
                      setConstitution(e.target.value as ConstitutionType)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    {CONSTITUTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Current Financial Year
                    </label>
                    <input
                      type="number"
                      min={2000}
                      max={2099}
                      step={1}
                      value={currentFyLabel}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCurrentFyLabel(val);
                        const num = Number(val);
                        if (Number.isInteger(num) && num >= 2000 && num <= 2099) {
                          setPrevFyLabel(String(num - 1));
                        }
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Previous Financial Year
                    </label>
                    <input
                      type="number"
                      min={1999}
                      max={2099}
                      step={1}
                      value={prevFyLabel}
                      onChange={(e) => setPrevFyLabel(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>{submitting ? 'Saving Client...' : 'Create Client & Open Workspace'}</span>
                </button>
              </form>

              <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  All client profiles, mapping rules, versioned Trial Balances, and Notes
                  disclosures are persisted in local SQLite (`ledgerflow.db`).
                </span>
              </div>
            </div>
          </div>

          {/* Right: Saved Clients List */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                Saved Clients ({clients.length})
              </h2>
            </div>

            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Loading clients from database...
              </div>
            ) : clients.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-12 text-center">
                <Building2 className="mx-auto h-10 w-10 text-slate-400" />
                <h3 className="mt-3 text-sm font-bold text-slate-900">
                  No Clients Saved Yet
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                  Create your first client on the left, then import a Trial Balance via
                  Live TallyPrime Sync, Tally XML, or Excel/CSV.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {clients.map((client) => (
                  <div
                    key={client.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {client.name}
                          </h3>
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {client.constitution}
                          </span>
                          {client.panOrCin && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                              {client.panOrCin}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Default Rounding: {client.roundingUnit}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAddingFyForClient(
                              addingFyForClient === client.id ? null : client.id
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Calendar className="h-3 w-3" />
                          <span>+ Add FY</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete client "${client.name}" and all its Trial Balance versions?`
                              )
                            ) {
                              onDeleteClient(client.id);
                            }
                          }}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Delete Client"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {addingFyForClient === client.id && (
                      <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-600">
                            Current FY
                          </label>
                          <input
                            type="number"
                            min={2000}
                            max={2099}
                            step={1}
                            value={newFyCurrent}
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewFyCurrent(val);
                              const num = Number(val);
                              if (Number.isInteger(num) && num >= 2000 && num <= 2099) {
                                setNewFyPrev(String(num - 1));
                              }
                            }}
                            className="mt-0.5 w-28 rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-600">
                            Previous FY
                          </label>
                          <input
                            type="number"
                            min={1999}
                            max={2099}
                            step={1}
                            value={newFyPrev}
                            onChange={(e) => setNewFyPrev(e.target.value)}
                            className="mt-0.5 w-28 rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCreateFy(client.id)}
                          className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                        >
                          Save FY
                        </button>
                      </div>
                    )}

                    {/* Financial Years inside client */}
                    <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {client.financialYears.map((fy: FinancialYearRecord) => {
                        const latestVer = fy.versions?.[0];
                        const isSelected =
                          activeClientId === client.id && activeFyId === fy.id;
                        return (
                          <button
                            key={fy.id}
                            type="button"
                            onClick={() => onSelectWorkspace(client.id, fy.id)}
                            className={`flex items-center justify-between rounded-lg border p-3 text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500'
                                : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-white'
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                <span>{fy.currentFyLabel}</span>
                                <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                  {fy.status}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                                <FileSpreadsheet className="h-3 w-3" />
                                {latestVer ? (
                                  <span>
                                    v{latestVer.versionNumber} ({latestVer.sourceType}) •{' '}
                                    {latestVer._count?.ledgers ?? 0} ledgers
                                  </span>
                                ) : (
                                  <span>No TB imported yet</span>
                                )}
                              </div>
                            </div>
                            <FolderOpen className="h-4 w-4 text-indigo-600 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
