import React, { useState } from 'react';
import { X, PlusCircle, Scale, AlertCircle } from 'lucide-react';
import {
  ALL_HEADS,
  HEAD_SUBHEAD_MAP,
  HeadType,
  SubHeadType,
} from '../types/accounting';

export interface ManualAdjustmentPayload {
  bsLedgerName: string;
  bsTallyGroup: string;
  bsSide: 'Dr' | 'Cr';
  bsHead: HeadType;
  bsSubHead: SubHeadType;
  pnlLedgerName: string;
  pnlTallyGroup: string;
  pnlHead: HeadType;
  pnlSubHead: SubHeadType;
  amount: number;
  prevYearAmount: number;
}

interface ManualAdjustmentModalProps {
  currentFy: string;
  previousFy: string;
  onCancel: () => void;
  onSubmit: (payload: ManualAdjustmentPayload) => Promise<void>;
}

type PresetKey = 'closing-stock' | 'accrued-expense' | 'prepaid' | 'depreciation' | 'custom';

const PRESETS: Record<
  PresetKey,
  {
    label: string;
    bsLedgerName: string;
    bsTallyGroup: string;
    bsSide: 'Dr' | 'Cr';
    bsHead: HeadType;
    bsSubHead: SubHeadType;
    pnlLedgerName: string;
    pnlTallyGroup: string;
    pnlHead: HeadType;
    pnlSubHead: SubHeadType;
  }
> = {
  'closing-stock': {
    label: 'Closing Stock Entry',
    bsLedgerName: 'Closing Stock',
    bsTallyGroup: 'Stock-in-Hand (Adjustment)',
    bsSide: 'Dr',
    bsHead: 'Current Assets',
    bsSubHead: 'Inventories',
    pnlLedgerName: 'Closing Stock (Changes in Inventories)',
    pnlTallyGroup: 'P&L Stock Adjustment',
    pnlHead: 'Expenses',
    pnlSubHead: 'Changes in Inventories',
  },
  'accrued-expense': {
    label: 'Accrued Expense / Provision',
    bsLedgerName: 'Outstanding Expenses Payable',
    bsTallyGroup: 'Audit Adjustment (CL)',
    bsSide: 'Cr',
    bsHead: 'Current Liabilities',
    bsSubHead: 'Other Current Liabilities',
    pnlLedgerName: 'Accrued Expenses (Adjustment)',
    pnlTallyGroup: 'Audit Adjustment (P&L)',
    pnlHead: 'Expenses',
    pnlSubHead: 'Other Expenses',
  },
  prepaid: {
    label: 'Prepaid Expense',
    bsLedgerName: 'Prepaid Expenses',
    bsTallyGroup: 'Audit Adjustment (CA)',
    bsSide: 'Dr',
    bsHead: 'Current Assets',
    bsSubHead: 'Other Current Assets',
    pnlLedgerName: 'Prepaid Expense Offset',
    pnlTallyGroup: 'Audit Adjustment (P&L)',
    pnlHead: 'Expenses',
    pnlSubHead: 'Other Expenses',
  },
  depreciation: {
    label: 'Depreciation Provision',
    bsLedgerName: 'Accumulated Depreciation (Adj)',
    bsTallyGroup: 'Fixed Assets (Adjustment)',
    bsSide: 'Cr',
    bsHead: 'Non-Current Assets',
    bsSubHead: 'Property, Plant & Equipment (PPE)',
    pnlLedgerName: 'Depreciation Expense (Adj)',
    pnlTallyGroup: 'Audit Adjustment (P&L)',
    pnlHead: 'Expenses',
    pnlSubHead: 'Depreciation & Amortisation',
  },
  custom: {
    label: 'Custom Balanced Entry',
    bsLedgerName: '',
    bsTallyGroup: 'Audit Adjustment (BS)',
    bsSide: 'Dr',
    bsHead: 'Current Assets',
    bsSubHead: 'Other Current Assets',
    pnlLedgerName: '',
    pnlTallyGroup: 'Audit Adjustment (P&L)',
    pnlHead: 'Expenses',
    pnlSubHead: 'Other Expenses',
  },
};

export const ManualAdjustmentModal: React.FC<ManualAdjustmentModalProps> = ({
  currentFy,
  previousFy,
  onCancel,
  onSubmit,
}) => {
  const [preset, setPreset] = useState<PresetKey>('closing-stock');
  const [bsLedgerName, setBsLedgerName] = useState(PRESETS['closing-stock'].bsLedgerName);
  const [bsTallyGroup, setBsTallyGroup] = useState(PRESETS['closing-stock'].bsTallyGroup);
  const [bsSide, setBsSide] = useState<'Dr' | 'Cr'>(PRESETS['closing-stock'].bsSide);
  const [bsHead, setBsHead] = useState<HeadType>(PRESETS['closing-stock'].bsHead);
  const [bsSubHead, setBsSubHead] = useState<SubHeadType>(PRESETS['closing-stock'].bsSubHead);

  const [pnlLedgerName, setPnlLedgerName] = useState(PRESETS['closing-stock'].pnlLedgerName);
  const [pnlTallyGroup, setPnlTallyGroup] = useState(PRESETS['closing-stock'].pnlTallyGroup);
  const [pnlHead, setPnlHead] = useState<HeadType>(PRESETS['closing-stock'].pnlHead);
  const [pnlSubHead, setPnlSubHead] = useState<SubHeadType>(PRESETS['closing-stock'].pnlSubHead);

  const [amount, setAmount] = useState<string>('');
  const [prevYearAmount, setPrevYearAmount] = useState<string>('0');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (key: PresetKey) => {
    setPreset(key);
    const p = PRESETS[key];
    setBsLedgerName(p.bsLedgerName);
    setBsTallyGroup(p.bsTallyGroup);
    setBsSide(p.bsSide);
    setBsHead(p.bsHead);
    setBsSubHead(p.bsSubHead);
    setPnlLedgerName(p.pnlLedgerName);
    setPnlTallyGroup(p.pnlTallyGroup);
    setPnlHead(p.pnlHead);
    setPnlSubHead(p.pnlSubHead);
  };

  const pnlSide: 'Dr' | 'Cr' = bsSide === 'Dr' ? 'Cr' : 'Dr';
  const numericAmount = Math.abs(Number(amount) || 0);
  const numericPrevAmount = Math.abs(Number(prevYearAmount) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bsLedgerName.trim() || !pnlLedgerName.trim()) {
      setError('Both Balance Sheet and P&L offset ledger names are required.');
      return;
    }
    if (numericAmount <= 0) {
      setError('Please enter a positive adjustment amount.');
      return;
    }

    try {
      setError(null);
      setSubmitting(true);
      await onSubmit({
        bsLedgerName: bsLedgerName.trim(),
        bsTallyGroup: bsTallyGroup.trim(),
        bsSide,
        bsHead,
        bsSubHead,
        pnlLedgerName: pnlLedgerName.trim(),
        pnlTallyGroup: pnlTallyGroup.trim(),
        pnlHead,
        pnlSubHead,
        amount: numericAmount,
        prevYearAmount: numericPrevAmount,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save adjustment.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-xs">
      <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Add Manual Adjustment / Closing Stock
              </h2>
              <p className="text-xs text-slate-500">
                Creates balanced Balance Sheet &amp; P&amp;L offset lines on the active
                Trial Balance version so Dr = Cr stays tallied.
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

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
          {/* Presets */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Adjustment Template
            </label>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PRESETS) as PresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    preset === key
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>

          {/* Amounts */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-indigo-950">
                Adjustment Amount ({currentFy}) (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 1850000"
                className="w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-indigo-950">
                Previous Year Amount ({previousFy}) (₹, optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={prevYearAmount}
                onChange={(e) => setPrevYearAmount(e.target.value)}
                className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Line 1: Balance Sheet Leg */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Line 1 — Balance Sheet Asset / Liability
              </h3>
              <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setBsSide('Dr')}
                  className={`rounded px-2.5 py-0.5 cursor-pointer ${
                    bsSide === 'Dr'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  Debit (Dr)
                </button>
                <button
                  type="button"
                  onClick={() => setBsSide('Cr')}
                  className={`rounded px-2.5 py-0.5 cursor-pointer ${
                    bsSide === 'Cr'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  Credit (Cr)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Ledger Name *
                </label>
                <input
                  type="text"
                  required
                  value={bsLedgerName}
                  onChange={(e) => setBsLedgerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Group Label
                </label>
                <input
                  type="text"
                  value={bsTallyGroup}
                  onChange={(e) => setBsTallyGroup(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mapped Head
                </label>
                <select
                  value={bsHead}
                  onChange={(e) => {
                    const nextHead = e.target.value as HeadType;
                    setBsHead(nextHead);
                    setBsSubHead(HEAD_SUBHEAD_MAP[nextHead][0]);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                >
                  {ALL_HEADS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mapped Sub-Head
                </label>
                <select
                  value={bsSubHead}
                  onChange={(e) => setBsSubHead(e.target.value as SubHeadType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                >
                  {HEAD_SUBHEAD_MAP[bsHead].map((sh) => (
                    <option key={sh} value={sh}>
                      {sh}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Line 2: P&L Offset Leg */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Line 2 — Profit &amp; Loss Offset
              </h3>
              <span
                className={`rounded px-2.5 py-0.5 text-[11px] font-bold ${
                  pnlSide === 'Dr'
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                Auto-Offset: {pnlSide === 'Dr' ? 'Debit (Dr)' : 'Credit (Cr)'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Ledger Name *
                </label>
                <input
                  type="text"
                  required
                  value={pnlLedgerName}
                  onChange={(e) => setPnlLedgerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Group Label
                </label>
                <input
                  type="text"
                  value={pnlTallyGroup}
                  onChange={(e) => setPnlTallyGroup(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mapped Head
                </label>
                <select
                  value={pnlHead}
                  onChange={(e) => {
                    const nextHead = e.target.value as HeadType;
                    setPnlHead(nextHead);
                    setPnlSubHead(HEAD_SUBHEAD_MAP[nextHead][0]);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                >
                  {ALL_HEADS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mapped Sub-Head
                </label>
                <select
                  value={pnlSubHead}
                  onChange={(e) => setPnlSubHead(e.target.value as SubHeadType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                >
                  {HEAD_SUBHEAD_MAP[pnlHead].map((sh) => (
                    <option key={sh} value={sh}>
                      {sh}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Balanced Entry Preview */}
          <div className="flex items-center justify-between rounded-lg bg-slate-900 px-4 py-2.5 text-xs text-white">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-emerald-400" />
              <span>
                Dr{' '}
                <strong>
                  {bsSide === 'Dr' ? bsLedgerName || 'Line 1' : pnlLedgerName || 'Line 2'}
                </strong>{' '}
                / Cr{' '}
                <strong>
                  {bsSide === 'Cr' ? bsLedgerName || 'Line 1' : pnlLedgerName || 'Line 2'}
                </strong>
              </span>
            </div>
            <span className="font-mono font-bold text-emerald-400">
              ₹{new Intl.NumberFormat('en-IN').format(numericAmount)} (Balanced)
            </span>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>{submitting ? 'Posting...' : 'Post Balanced Adjustment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
