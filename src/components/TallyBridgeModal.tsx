import React from 'react';
import { X, ServerCrash, Terminal, CheckCircle2 } from 'lucide-react';

interface TallyBridgeModalProps {
  errorMessage: string;
  onClose: () => void;
  onRetry: () => void;
}

export const TallyBridgeModal: React.FC<TallyBridgeModalProps> = ({
  errorMessage,
  onClose,
  onRetry,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-xs">
      <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-amber-50/70 p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <ServerCrash className="h-5 w-5 text-amber-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                TallyPrime Local Bridge Not Detected
              </h2>
              <p className="text-xs text-amber-800">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs text-slate-700 leading-relaxed">
          <p>
            <strong>Sync from TallyPrime</strong> pulls your active company Trial Balance from
            the local Tally bridge endpoint:
          </p>
          <div className="overflow-x-auto rounded-lg bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-emerald-400">
            GET http://127.0.0.1:9001/pull-trial-balance
          </div>

          <div className="space-y-2.5">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Terminal className="h-4 w-4 text-indigo-600" />
              <span>How to Connect Live TallyPrime:</span>
            </h3>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>
                Open <strong>TallyPrime</strong> and load the client company for the target
                Financial Year.
              </li>
              <li>
                Enable Tally XML Server: press <strong>F1 (Help) → Settings → Connectivity → Client/Server</strong> and set Tally as <em>Both</em> or <em>Server</em> on port <strong>9000</strong>.
              </li>
              <li>
                Start the local LedgerFlow Tally Bridge service listening on{' '}
                <code>127.0.0.1:9001</code> that queries Tally XML Server (port 9000) and returns
                JSON array items with{' '}
                <code>ledgerName, tallyGroup, openingBalance, debit, credit, closingBalance, closingType, prevYearClosing, prevYearType</code>.
              </li>
            </ol>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 text-indigo-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
            <span>
              <strong>Offline Alternative:</strong> In TallyPrime, go to{' '}
              <em>Display More Reports → Trial Balance → Alt+E (Export) → XML</em> and upload
              the exported <code>.xml</code> or <code>.xlsx</code> file directly in Tab 1.
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-slate-200 bg-slate-50 p-4 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[40px] w-full sm:w-auto rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Retry TallyPrime Sync
          </button>
        </div>
      </div>
    </div>
  );
};
