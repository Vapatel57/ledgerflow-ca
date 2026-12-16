import React from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  Printer,
  ShieldCheck,
  FileSignature,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import { EntityConfig, SignatoryConfig } from '../types/accounting';
import { FinancialStatementsBundle } from '../utils/financialEngine';

interface TabAuditAndExportProps {
  config: EntityConfig;
  bundle: FinancialStatementsBundle;
  includeCashFlow: boolean;
  onChangeIncludeCashFlow: (next: boolean) => void;
  hideZeroRows: boolean;
  onChangeHideZeroRows: (next: boolean) => void;
  onUpdateSignatory: (next: Partial<SignatoryConfig>) => void;
  onExportExcel: () => void;
  onPrintPdf: () => void;
  onGoToMapping: () => void;
}

export const TabAuditAndExport: React.FC<TabAuditAndExportProps> = ({
  config,
  bundle,
  includeCashFlow,
  onChangeIncludeCashFlow,
  hideZeroRows,
  onChangeHideZeroRows,
  onUpdateSignatory,
  onExportExcel,
  onPrintPdf,
  onGoToMapping,
}) => {
  const { auditChecks } = bundle;
  const passCount = auditChecks.filter((c) => c.status === 'PASS').length;
  const failCount = auditChecks.filter((c) => c.status === 'FAIL').length;

  return (
    <div className="space-y-6">
      {/* Header & Primary Export Buttons */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Audit Check Sheet &amp; Statutory Export
            </h2>
            <p className="text-xs text-slate-500">
              {passCount} of {auditChecks.length} automated verification checks passed
              {failCount > 0 ? ` • ${failCount} item(s) need attention before final sign-off` : ' • Ready for finalisation'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={onExportExcel}
            className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export Complete Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={onPrintPdf}
            className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Print Package & Display Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:px-5 sm:py-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 mb-3">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Print Package &amp; Face Statement Controls
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 cursor-pointer hover:bg-slate-50">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Include Cash Flow Statement
              </div>
              <div className="text-[11px] text-slate-500">
                Turn OFF for small entities / MSMEs exempt from Cash Flow Statement in Print PDF.
              </div>
            </div>
            <input
              type="checkbox"
              checked={includeCashFlow}
              onChange={(e) => onChangeIncludeCashFlow(e.target.checked)}
              className="h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 cursor-pointer hover:bg-slate-50">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Hide Zero-Balance Rows on Balance Sheet &amp; P&amp;L Face
              </div>
              <div className="text-[11px] text-slate-500">
                Omits line items where both CY and PY rounded values are 0 on screen &amp; print.
              </div>
            </div>
            <input
              type="checkbox"
              checked={hideZeroRows}
              onChange={(e) => onChangeHideZeroRows(e.target.checked)}
              className="h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>
        </div>
      </div>

      {/* 5 Automated Audit Check Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {auditChecks.map((check) => {
          const isPass = check.status === 'PASS';
          const isWarn = check.status === 'WARN';
          return (
            <div
              key={check.id}
              className={`rounded-xl border p-4 shadow-xs transition-all ${
                isPass
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : isWarn
                  ? 'border-amber-300 bg-amber-50/40'
                  : 'border-rose-300 bg-rose-50/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  {check.title}
                </h3>
                {isPass ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    PASS
                  </span>
                ) : isWarn ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    WARN
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                    <XCircle className="h-3.5 w-3.5" />
                    FAIL
                  </span>
                )}
              </div>

              <div className="mt-2 text-base font-bold text-slate-900">
                {check.summary}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {check.detail}
              </p>

              {check.id === 'unmapped-ledgers' && !isPass && (
                <button
                  type="button"
                  onClick={onGoToMapping}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:text-rose-900 underline cursor-pointer"
                >
                  <span>Resolve in Trial Balance &amp; Mapping</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* CA Signatory Block Configuration & Print Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileSignature className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Chartered Accountant Signatory Block (For Print / PDF)
            </h3>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                CA Firm Name
              </label>
              <input
                type="text"
                value={config.signatory.firmName}
                onChange={(e) => onUpdateSignatory({ firmName: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Firm Reg. No. (FRN)
              </label>
              <input
                type="text"
                value={config.signatory.frn}
                onChange={(e) => onUpdateSignatory({ frn: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Partner Name
              </label>
              <input
                type="text"
                value={config.signatory.partnerName}
                onChange={(e) => onUpdateSignatory({ partnerName: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Membership No.
              </label>
              <input
                type="text"
                value={config.signatory.membershipNo}
                onChange={(e) => onUpdateSignatory({ membershipNo: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                UDIN
              </label>
              <input
                type="text"
                value={config.signatory.udin}
                onChange={(e) => onUpdateSignatory({ udin: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Place
              </label>
              <input
                type="text"
                value={config.signatory.place}
                onChange={(e) => onUpdateSignatory({ place: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Date
              </label>
              <input
                type="text"
                value={config.signatory.signDate}
                onChange={(e) => onUpdateSignatory({ signDate: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Live Signature Block Preview */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Print / PDF Formal Signature Preview
            </div>
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-5 text-xs text-slate-800 space-y-5">
              <p className="italic font-medium text-slate-700">
                &ldquo;As per our report of even date attached&rdquo;
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div>
                  <div className="font-bold text-slate-900">
                    For {config.signatory.firmName}
                  </div>
                  <div className="text-slate-600">Chartered Accountants</div>
                  <div className="text-slate-600">FRN: {config.signatory.frn}</div>
                  <div className="mt-8 border-t border-slate-400 pt-1.5 font-semibold text-slate-900">
                    {config.signatory.partnerName}
                  </div>
                  <div className="text-slate-600">
                    Partner • M. No.: {config.signatory.membershipNo}
                  </div>
                  <div className="text-slate-600">
                    UDIN: {config.signatory.udin}
                  </div>
                </div>

                <div>
                  <div className="font-bold text-slate-900">
                    For {config.clientName}
                  </div>
                  <div className="text-slate-600">{config.entityType}</div>
                  <div className="mt-12 border-t border-slate-400 pt-1.5 font-semibold text-slate-900">
                    {config.entityType === 'Private Limited Company'
                      ? 'Director / Authorised Signatory'
                      : 'Proprietor / Partner'}
                  </div>
                  <div className="text-slate-600">
                    Place: {config.signatory.place}
                  </div>
                  <div className="text-slate-600">
                    Date: {config.signatory.signDate}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-500">
            Clicking <strong>Print / Save as PDF</strong> formats the complete Balance Sheet,
            Statement of Profit &amp; Loss, Cash Flow Statement, Auto-Numbered Notes, and this
            CA Signature Block onto A4 pages with all navigation controls hidden.
          </p>
        </div>
      </div>
    </div>
  );
};
