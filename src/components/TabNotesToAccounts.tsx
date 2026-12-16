import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Layers, Save, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import {
  DisclosureRecord,
  EntityConfig,
  ScheduleType,
  SubHeadType,
  TrialBalanceRow,
} from '../types/accounting';
import { FinancialStatementsBundle } from '../utils/financialEngine';
import { FixedAssetRegisterData } from '../utils/assetAndTaxEngine';
import { formatStatementAmount, getUnitLabel } from '../utils/formatters';
import {
  FifoAgeingMode,
  FifoAgeingReport,
  readVoucherSpreadsheet,
  VoucherPreviewData,
} from '../utils/fifoAgeing';
import { FixedAssetRegisterPanel } from './FixedAssetRegisterPanel';
import { FifoAgeingModal } from './FifoAgeingModal';

interface AgeingBuckets {
  lt6m: number;
  m6to1y: number;
  y1to2: number;
  y2to3: number;
  gt3y: number;
  remarks: string;
  fifoReport?: FifoAgeingReport | null;
}

interface RatioRemarkMap {
  [ratioName: string]: string;
}

interface TabNotesToAccountsProps {
  config: EntityConfig;
  bundle: FinancialStatementsBundle;
  tbRows: TrialBalanceRow[];
  highlightedSubHead: SubHeadType | null;
  disclosures: DisclosureRecord[];
  faRegister: FixedAssetRegisterData;
  onChangeFaRegister: (next: FixedAssetRegisterData) => void;
  onSaveDisclosure: (scheduleType: ScheduleType, jsonData: unknown) => Promise<void>;
}

const DEFAULT_AGEING: AgeingBuckets = {
  lt6m: 0,
  m6to1y: 0,
  y1to2: 0,
  y2to3: 0,
  gt3y: 0,
  remarks: '',
  fifoReport: null,
};

export const TabNotesToAccounts: React.FC<TabNotesToAccountsProps> = ({
  config,
  bundle,
  tbRows,
  highlightedSubHead,
  disclosures,
  faRegister,
  onChangeFaRegister,
  onSaveDisclosure,
}) => {
  const { notes, capitalMovement, balanceSheet, pnl } = bundle;
  const unitLabel = getUnitLabel(config.roundingUnit);
  const fmt = (val: number, dashZero = false) =>
    formatStatementAmount(val, config.roundingUnit, dashZero);

  const [msmeAgeing, setMsmeAgeing] = useState<AgeingBuckets>(DEFAULT_AGEING);
  const [receivableAgeing, setReceivableAgeing] =
    useState<AgeingBuckets>(DEFAULT_AGEING);
  const [ratioRemarks, setRatioRemarks] = useState<RatioRemarkMap>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [fifoError, setFifoError] = useState<string | null>(null);
  const [fifoPreview, setFifoPreview] = useState<{
    mode: FifoAgeingMode;
    preview: VoucherPreviewData;
  } | null>(null);

  const payablesVoucherRef = useRef<HTMLInputElement>(null);
  const receivablesVoucherRef = useRef<HTMLInputElement>(null);

  const handleVoucherUpload = async (mode: FifoAgeingMode, file: File) => {
    try {
      setFifoError(null);
      const preview = await readVoucherSpreadsheet(file);
      setFifoPreview({ mode, preview });
    } catch (err) {
      setFifoError(
        err instanceof Error ? err.message : 'Failed to read voucher export.'
      );
    }
  };

  useEffect(() => {
    const parseSchedule = <T,>(type: ScheduleType, fallback: T): T => {
      const rec = disclosures.find((d) => d.scheduleType === type);
      if (!rec) return fallback;
      try {
        return { ...fallback, ...JSON.parse(rec.jsonData) };
      } catch {
        return fallback;
      }
    };
    setMsmeAgeing(parseSchedule('MSMEAgeing', DEFAULT_AGEING));
    setReceivableAgeing(parseSchedule('ReceivableAgeing', DEFAULT_AGEING));
    setRatioRemarks(parseSchedule('RatioExplanations', {}));
  }, [disclosures]);

  const handleSave = async (scheduleType: ScheduleType, data: unknown) => {
    await onSaveDisclosure(scheduleType, data);
    setSavedNotice(`${scheduleType} saved to SQLite`);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  // Compute key Schedule III ratios dynamically from current statements
  const currentRatioCY =
    balanceSheet.totalCurrentLiabCY > 0
      ? balanceSheet.totalCurrentAssetsCY / balanceSheet.totalCurrentLiabCY
      : 0;
  const currentRatioPY =
    balanceSheet.totalCurrentLiabPY > 0
      ? balanceSheet.totalCurrentAssetsPY / balanceSheet.totalCurrentLiabPY
      : 0;
  const totalDebtCY =
    balanceSheet.longTermBorrowingsCY + balanceSheet.shortTermBorrowingsCY;
  const totalDebtPY =
    balanceSheet.longTermBorrowingsPY + balanceSheet.shortTermBorrowingsPY;
  const debtEquityCY =
    balanceSheet.totalEquityCY > 0 ? totalDebtCY / balanceSheet.totalEquityCY : 0;
  const debtEquityPY =
    balanceSheet.totalEquityPY > 0 ? totalDebtPY / balanceSheet.totalEquityPY : 0;
  const netProfitRatioCY =
    pnl.revenueFromOpsCY > 0
      ? (pnl.netProfitCY / pnl.revenueFromOpsCY) * 100
      : 0;
  const netProfitRatioPY =
    pnl.revenueFromOpsPY > 0
      ? (pnl.netProfitPY / pnl.revenueFromOpsPY) * 100
      : 0;

  const ratios = [
    { name: 'Current Ratio (Times)', cy: currentRatioCY, py: currentRatioPY, suffix: 'x' },
    { name: 'Debt-Equity Ratio (Times)', cy: debtEquityCY, py: debtEquityPY, suffix: 'x' },
    { name: 'Net Profit Ratio (%)', cy: netProfitRatioCY, py: netProfitRatioPY, suffix: '%' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Notes to Accounts &amp; Statutory Disclosures — {config.clientName}
            </h2>
            <p className="text-xs text-slate-500">
              {notes.length} active sequential notes • Zero-balance notes omitted •
              Disclosures persisted in SQLite
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {savedNotice}
            </span>
          )}
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {unitLabel}
          </span>
        </div>
      </div>

      {/* Automated Schedule II & Income Tax Act Fixed Asset Register */}
      <FixedAssetRegisterPanel
        config={config}
        data={faRegister}
        summary={bundle.faSummary}
        onChange={onChangeFaRegister}
        onSave={(next) => handleSave('FixedAssets', next)}
      />

      {/* Capital Account Movement Table for NCE / Partnership / LLP */}
      {!balanceSheet.isCompany && (
        <section className="overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-xs">
          <div className="border-b border-indigo-100 bg-indigo-50/60 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-indigo-950">
                Capital Account Movement Schedule ({config.entityType})
              </h3>
              <p className="text-xs text-indigo-700">
                Opening Balance + Net Profit − Drawings = Closing Balance
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSave('CapitalMovement', capitalMovement)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Snapshot Disclosure</span>
            </button>
          </div>

          <div className="w-full overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[600px] mobile-sticky-table border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="sticky left-0 bg-slate-50 z-10 px-6 py-2.5 text-left">Particulars</th>
                  <th className="px-6 py-2.5 text-right w-44">{config.currentFy}</th>
                  <th className="px-6 py-2.5 text-right w-44">{config.previousFy}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-6 py-2.5 text-slate-700">
                    Opening Capital Balance
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums font-medium text-slate-900">
                    {fmt(capitalMovement.openingCY)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums text-slate-600">
                    {fmt(capitalMovement.openingPY)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2.5 text-emerald-700 font-medium">
                    Add: Net Profit for the Year
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums font-medium text-emerald-700">
                    {fmt(capitalMovement.netProfitCY)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums text-emerald-600">
                    {fmt(capitalMovement.netProfitPY)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-2.5 text-rose-700">
                    Less: Drawings during the Year
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums font-medium text-rose-700">
                    {fmt(-capitalMovement.drawingsCY)}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums text-rose-600">
                    {fmt(-capitalMovement.drawingsPY)}
                  </td>
                </tr>
                <tr className="border-t-2 border-slate-800 bg-slate-50 font-bold text-slate-900">
                  <td className="px-6 py-3">Closing Capital Balance</td>
                  <td className="px-6 py-3 text-right tabular-nums">
                    {fmt(capitalMovement.closingCY)}
                  </td>
                  <td className="px-6 py-3 text-right tabular-nums">
                    {fmt(capitalMovement.closingPY)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Sequential Notes Cards */}
      {notes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No mapped non-zero ledgers available to generate Notes to Accounts.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {notes.map((note) => {
            const isHighlighted = highlightedSubHead === note.subHead;
            return (
              <section
                key={note.noteNumber}
                id={`note-${note.noteNumber}`}
                className={`overflow-hidden rounded-xl border bg-white shadow-xs transition-all ${
                  isHighlighted
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 items-center rounded-md bg-slate-900 px-2 text-xs font-bold text-white">
                      Note {note.noteNumber}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{note.title}</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Layers className="h-3 w-3" />
                    {note.head}
                  </span>
                </div>

                <div className="w-full overflow-x-auto -mx-2 px-2">
                <table className="w-full min-w-[600px] mobile-sticky-table border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="sticky left-0 bg-white z-10 px-4 py-2 text-left">Ledger / Particulars</th>
                      <th className="px-4 py-2 text-right w-28">{config.currentFy}</th>
                      <th className="px-4 py-2 text-right w-28">{config.previousFy}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {note.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2 text-slate-800">
                          <div className="font-medium">{item.ledgerName}</div>
                          {item.tallyGroup && (
                            <div className="text-[10px] text-slate-400">
                              {item.tallyGroup}
                            </div>
                          )}
                        </td>
                        <td
                          className={`px-4 py-2 text-right tabular-nums font-medium ${
                            item.cyAmount < 0 ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {fmt(item.cyAmount, true)}
                        </td>
                        <td
                          className={`px-4 py-2 text-right tabular-nums ${
                            item.pyAmount < 0 ? 'text-rose-600' : 'text-slate-600'
                          }`}
                        >
                          {fmt(item.pyAmount, true)}
                        </td>
                      </tr>
                    ))}

                    {note.isPPE && (
                      <tr className="bg-indigo-50/40 text-[11px] font-semibold text-indigo-900">
                        <td className="px-4 py-1.5">
                          Gross Block ({fmt(note.ppeGrossCY ?? 0)}) − Accum. Dep (
                          {fmt(Math.abs(note.ppeAccumDepCY ?? 0))})
                        </td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {fmt(note.cyTotal)}
                        </td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {fmt(note.pyTotal)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-800 bg-slate-50 font-bold text-slate-900">
                      <td className="px-4 py-2.5">Total — Note {note.noteNumber}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {fmt(note.cyTotal)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                        {fmt(note.pyTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Statutory Schedule III Disclosure Schedules (Saved in DisclosureEntry) */}
      {fifoError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {fifoError}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* MSME / Trade Payables Ageing */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Trade Payables / MSME Ageing Schedule
              </h3>
              <p className="text-[11px] text-slate-500">
                Balance Sheet Trade Payables: {fmt(balanceSheet.tradePayablesCY)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                ref={payablesVoucherRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) await handleVoucherUpload('payables', f);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => payablesVoucherRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              >
                <FileSpreadsheet className="h-3 w-3" />
                <span>Auto-Compute FIFO Ageing (.xlsx/.csv)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSave('MSMEAgeing', msmeAgeing)}
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Save className="h-3 w-3" />
                <span>Save</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-5">
            {(
              [
                ['lt6m', '< 6M / < 1Y'],
                ['y1to2', '1-2 Yrs'],
                ['y2to3', '2-3 Yrs'],
                ['gt3y', '> 3 Yrs'],
              ] as [keyof AgeingBuckets, string][]
            ).map(([field, lbl]) => (
              <div key={field}>
                <label className="block text-[10px] font-semibold text-slate-500">
                  {lbl}
                </label>
                <input
                  type="number"
                  value={msmeAgeing[field] as number}
                  onChange={(e) =>
                    setMsmeAgeing({
                      ...msmeAgeing,
                      [field]: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs tabular-nums"
                />
              </div>
            ))}
            <div>
              <label className="block text-[10px] font-semibold text-slate-500">
                Total
              </label>
              <div className="mt-1.5 font-bold text-slate-900 tabular-nums">
                {fmt(
                  msmeAgeing.lt6m +
                    msmeAgeing.y1to2 +
                    msmeAgeing.y2to3 +
                    msmeAgeing.gt3y
                )}
              </div>
            </div>
          </div>
          {msmeAgeing.fifoReport && (
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 px-3 py-2 text-[11px] text-slate-700">
              <strong>FIFO Voucher Summary ({msmeAgeing.fifoReport.parties.length} parties):</strong>{' '}
              MSME: {fmt(msmeAgeing.fifoReport.msmeTotals.total)} • Others:{' '}
              {fmt(msmeAgeing.fifoReport.othersTotals.total)} • Diff vs TB:{' '}
              {fmt(msmeAgeing.fifoReport.reconciliationDiff)}
            </div>
          )}
        </section>

        {/* Trade Receivables Ageing */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Trade Receivables Ageing Schedule
              </h3>
              <p className="text-[11px] text-slate-500">
                Balance Sheet Trade Receivables: {fmt(balanceSheet.tradeReceivablesCY)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                ref={receivablesVoucherRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) await handleVoucherUpload('receivables', f);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => receivablesVoucherRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              >
                <FileSpreadsheet className="h-3 w-3" />
                <span>Auto-Compute FIFO Ageing (.xlsx/.csv)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSave('ReceivableAgeing', receivableAgeing)}
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Save className="h-3 w-3" />
                <span>Save</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-6">
            {(
              [
                ['lt6m', '< 6M'],
                ['m6to1y', '6M-1Y'],
                ['y1to2', '1-2 Yrs'],
                ['y2to3', '2-3 Yrs'],
                ['gt3y', '> 3 Yrs'],
              ] as [keyof AgeingBuckets, string][]
            ).map(([field, lbl]) => (
              <div key={field}>
                <label className="block text-[10px] font-semibold text-slate-500">
                  {lbl}
                </label>
                <input
                  type="number"
                  value={receivableAgeing[field] as number}
                  onChange={(e) =>
                    setReceivableAgeing({
                      ...receivableAgeing,
                      [field]: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs tabular-nums"
                />
              </div>
            ))}
            <div>
              <label className="block text-[10px] font-semibold text-slate-500">
                Total
              </label>
              <div className="mt-1.5 font-bold text-slate-900 tabular-nums">
                {fmt(
                  receivableAgeing.lt6m +
                    receivableAgeing.m6to1y +
                    receivableAgeing.y1to2 +
                    receivableAgeing.y2to3 +
                    receivableAgeing.gt3y
                )}
              </div>
            </div>
          </div>
          {receivableAgeing.fifoReport && (
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 px-3 py-2 text-[11px] text-slate-700">
              <strong>FIFO Voucher Summary ({receivableAgeing.fifoReport.parties.length} parties):</strong>{' '}
              FIFO Total: {fmt(receivableAgeing.fifoReport.totals.total)} • Diff vs TB:{' '}
              {fmt(receivableAgeing.fifoReport.reconciliationDiff)}
            </div>
          )}
        </section>
      </div>

      {/* Analytical Ratios & Explanations */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Schedule III Analytical Ratios &amp; Variance Explanations
            </h3>
            <p className="text-[11px] text-slate-500">
              CA remarks required when YoY variance exceeds 25%
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSave('RatioExplanations', ratioRemarks)}
            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Explanations</span>
          </button>
        </div>

        <div className="w-full overflow-x-auto -mx-2 px-2">
        <table className="w-full min-w-[600px] mobile-sticky-table border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase text-slate-500">
              <th className="sticky left-0 bg-white z-10 py-2 pr-3">Ratio</th>
              <th className="py-2 px-3 text-right">{config.currentFy}</th>
              <th className="py-2 px-3 text-right">{config.previousFy}</th>
              <th className="py-2 px-3 text-right">YoY %</th>
              <th className="py-2 pl-3">Explanation for Variance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ratios.map((r) => {
              const pct =
                Math.abs(r.py) > 0.0001
                  ? ((r.cy - r.py) / Math.abs(r.py)) * 100
                  : 0;
              return (
                <tr key={r.name}>
                  <td className="py-2 pr-3 font-medium text-slate-900">{r.name}</td>
                  <td className="py-2 px-3 text-right tabular-nums font-semibold">
                    {r.cy.toFixed(2)}
                    {r.suffix}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums text-slate-600">
                    {r.py.toFixed(2)}
                    {r.suffix}
                  </td>
                  <td
                    className={`py-2 px-3 text-right tabular-nums font-semibold ${
                      Math.abs(pct) > 25 ? 'text-amber-700' : 'text-slate-600'
                    }`}
                  >
                    {r.py !== 0 ? `${pct.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-2 pl-3">
                    <input
                      type="text"
                      value={ratioRemarks[r.name] ?? ''}
                      onChange={(e) =>
                        setRatioRemarks({
                          ...ratioRemarks,
                          [r.name]: e.target.value,
                        })
                      }
                      placeholder="Enter variance explanation..."
                      className="w-full rounded border border-slate-200 px-2.5 py-1 text-xs"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </section>

      {fifoPreview && (
        <FifoAgeingModal
          mode={fifoPreview.mode}
          preview={fifoPreview.preview}
          config={config}
          tbRows={tbRows}
          onCancel={() => setFifoPreview(null)}
          onApply={async (report) => {
            if (fifoPreview.mode === 'payables') {
              const next: AgeingBuckets = {
                lt6m: Number((report.totals.lt6m + report.totals.m6to1y).toFixed(2)),
                m6to1y: 0,
                y1to2: Number(report.totals.y1to2.toFixed(2)),
                y2to3: Number(report.totals.y2to3.toFixed(2)),
                gt3y: Number(report.totals.gt3y.toFixed(2)),
                remarks: `FIFO Auto-Computed on ${report.asOnDateStr} (${report.parties.length} parties)`,
                fifoReport: report,
              };
              setMsmeAgeing(next);
              await handleSave('MSMEAgeing', next);
            } else {
              const next: AgeingBuckets = {
                lt6m: Number(report.totals.lt6m.toFixed(2)),
                m6to1y: Number(report.totals.m6to1y.toFixed(2)),
                y1to2: Number(report.totals.y1to2.toFixed(2)),
                y2to3: Number(report.totals.y2to3.toFixed(2)),
                gt3y: Number(report.totals.gt3y.toFixed(2)),
                remarks: `FIFO Auto-Computed on ${report.asOnDateStr} (${report.parties.length} parties)`,
                fifoReport: report,
              };
              setReceivableAgeing(next);
              await handleSave('ReceivableAgeing', next);
            }
            setFifoPreview(null);
          }}
        />
      )}
    </div>
  );
};
