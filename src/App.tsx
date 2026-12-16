import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Landmark,
  ListOrdered,
  GitCompare,
  ClipboardCheck,
  GitMerge,
  FileText,
} from 'lucide-react';
import {
  ActiveTab,
  ClientRecord,
  ConsolidationEliminationRecord,
  ConsolidationUnitRecord,
  ConstitutionType,
  DisclosureRecord,
  EntityConfig,
  HeadType,
  ledgerRecordToRow,
  RoundingUnit,
  ScheduleType,
  SignatoryConfig,
  SubHeadType,
  TrialBalanceVersionDetail,
  TrialBalanceVersionSummary,
  VersionDiffRow,
} from './types/accounting';
import { api, IncomingLedgerPayload } from './utils/api';
import {
  parseTallyXml,
  readSpreadsheetForMapping,
  SpreadsheetPreviewData,
} from './utils/fileParsers';
import { computeFinancialStatements } from './utils/financialEngine';
import {
  DEFAULT_FIXED_ASSET_REGISTER,
  DEFAULT_TAX_COMPUTATION,
  FixedAssetRegisterData,
  TaxComputationData,
} from './utils/assetAndTaxEngine';
import { computeConsolidationSummary } from './utils/consolidationEngine';
import { computeItrSchedules } from './utils/itrEngine';
import { exportCompleteWorkbook } from './utils/excelExport';
import { ClientWorkspaceManager } from './components/ClientWorkspaceManager';
import { EntityHeaderBar } from './components/EntityHeaderBar';
import { TabTrialBalance } from './components/TabTrialBalance';
import { TabFinancialStatements } from './components/TabFinancialStatements';
import { TabNotesToAccounts } from './components/TabNotesToAccounts';
import { TabConsolidation } from './components/TabConsolidation';
import { TabItrSchedules } from './components/TabItrSchedules';
import { TabVersionComparison } from './components/TabVersionComparison';
import { TabAuditAndExport } from './components/TabAuditAndExport';
import { ColumnMapperModal } from './components/ColumnMapperModal';
import { TallyBridgeModal } from './components/TallyBridgeModal';
import {
  ManualAdjustmentModal,
  ManualAdjustmentPayload,
} from './components/ManualAdjustmentModal';
import { PrintableReport } from './components/PrintableReport';

const DEFAULT_SIGNATORY: SignatoryConfig = {
  firmName: '',
  frn: '',
  partnerName: '',
  membershipNo: '',
  udin: '',
  place: '',
  signDate: new Date().toLocaleDateString('en-IN'),
};

export function App() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [activeClientId, setActiveClientId] = useState<string | null>(() =>
    localStorage.getItem('ledgerflow_active_client_id')
  );
  const [activeFyId, setActiveFyId] = useState<string | null>(() =>
    localStorage.getItem('ledgerflow_active_fy_id')
  );
  const [showClientManager, setShowClientManager] = useState(false);

  const [versions, setVersions] = useState<TrialBalanceVersionSummary[]>([]);
  const [activeVersion, setActiveVersion] =
    useState<TrialBalanceVersionDetail | null>(null);
  const [prevVersionNumber, setPrevVersionNumber] = useState<number | null>(null);
  const [diffRows, setDiffRows] = useState<VersionDiffRow[]>([]);
  const [disclosures, setDisclosures] = useState<DisclosureRecord[]>([]);
  const [faRegister, setFaRegister] = useState<FixedAssetRegisterData>(
    DEFAULT_FIXED_ASSET_REGISTER
  );
  const [taxData, setTaxData] = useState<TaxComputationData>(
    DEFAULT_TAX_COMPUTATION
  );
  const [includeCashFlow, setIncludeCashFlow] = useState<boolean>(true);
  const [hideZeroRows, setHideZeroRows] = useState<boolean>(false);

  // Sprint 2 Consolidation state
  const [consolidationUnits, setConsolidationUnits] = useState<
    ConsolidationUnitRecord[]
  >([]);
  const [consolidationEliminations, setConsolidationEliminations] = useState<
    ConsolidationEliminationRecord[]
  >([]);
  const [consolidationMode, setConsolidationMode] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('tb');
  const [highlightedSubHead, setHighlightedSubHead] =
    useState<SubHeadType | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [syncingTally, setSyncingTally] = useState(false);

  // Modals
  const [spreadsheetPreview, setSpreadsheetPreview] =
    useState<SpreadsheetPreviewData | null>(null);
  const [spreadsheetMode, setSpreadsheetMode] = useState<'cy' | 'py'>('cy');
  const [attachingPy, setAttachingPy] = useState(false);
  const [pyAttachNotice, setPyAttachNotice] = useState<string | null>(null);
  const [tallyBridgeError, setTallyBridgeError] = useState<string | null>(null);
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);

  const activeClient = useMemo(
    () => clients.find((c) => c.id === activeClientId) ?? null,
    [clients, activeClientId]
  );

  const activeFy = useMemo(
    () => activeClient?.financialYears.find((f) => f.id === activeFyId) ?? null,
    [activeClient, activeFyId]
  );

  const refreshClients = useCallback(async () => {
    setLoadingClients(true);
    try {
      const list = await api.listClients();
      setClients(list);

      // Validate persisted client/FY IDs
      const savedClient = list.find((c) => c.id === activeClientId);
      if (savedClient && savedClient.financialYears.length > 0) {
        const savedFy =
          savedClient.financialYears.find((f) => f.id === activeFyId) ??
          savedClient.financialYears[0];
        setActiveFyId(savedFy.id);
      } else if (list.length > 0 && list[0].financialYears.length > 0) {
        setActiveClientId(list[0].id);
        setActiveFyId(list[0].financialYears[0].id);
      } else {
        setActiveClientId(null);
        setActiveFyId(null);
      }
    } catch (err) {
      console.error('Failed to load clients:', err);
    } finally {
      setLoadingClients(false);
    }
  }, [activeClientId, activeFyId]);

  useEffect(() => {
    refreshClients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeClientId) {
      localStorage.setItem('ledgerflow_active_client_id', activeClientId);
    }
    if (activeFyId) {
      localStorage.setItem('ledgerflow_active_fy_id', activeFyId);
    }
  }, [activeClientId, activeFyId]);

  const loadVersionDetail = useCallback(async (versionId: string) => {
    const res = await api.getVersion(versionId);
    setActiveVersion(res.version);
    setPrevVersionNumber(res.prevVersionNumber);
    setDiffRows(res.diff);
  }, []);

  const loadWorkspaceData = useCallback(
    async (fyId: string) => {
      const [verList, discList, consData] = await Promise.all([
        api.listVersions(fyId),
        api.listDisclosures(fyId),
        api.getConsolidation(fyId),
      ]);
      setVersions(verList);
      setDisclosures(discList);
      setConsolidationUnits(consData.units);
      setConsolidationEliminations(consData.eliminations);
      setConsolidationMode(false);

      if (verList.length > 0) {
        await loadVersionDetail(verList[0].id);
      } else {
        setActiveVersion(null);
        setPrevVersionNumber(null);
        setDiffRows([]);
      }
    },
    [loadVersionDetail]
  );

  useEffect(() => {
    if (activeFyId) {
      loadWorkspaceData(activeFyId).catch(console.error);
    } else {
      setVersions([]);
      setActiveVersion(null);
      setDiffRows([]);
      setDisclosures([]);
      setConsolidationUnits([]);
      setConsolidationEliminations([]);
      setConsolidationMode(false);
    }
  }, [activeFyId, loadWorkspaceData]);

  useEffect(() => {
    const faRec = disclosures.find((d) => d.scheduleType === 'FixedAssets');
    if (faRec) {
      try {
        setFaRegister({
          ...DEFAULT_FIXED_ASSET_REGISTER,
          ...JSON.parse(faRec.jsonData),
        });
      } catch {
        setFaRegister(DEFAULT_FIXED_ASSET_REGISTER);
      }
    } else {
      setFaRegister(DEFAULT_FIXED_ASSET_REGISTER);
    }

    const taxRec = disclosures.find((d) => d.scheduleType === 'TaxComputation');
    if (taxRec) {
      try {
        setTaxData({
          ...DEFAULT_TAX_COMPUTATION,
          ...JSON.parse(taxRec.jsonData),
        });
      } catch {
        setTaxData(DEFAULT_TAX_COMPUTATION);
      }
    } else {
      setTaxData(DEFAULT_TAX_COMPUTATION);
    }
  }, [disclosures]);

  // Derive EntityConfig from SQLite Client + FinancialYear
  const entityConfig: EntityConfig = useMemo(() => {
    let signatory = DEFAULT_SIGNATORY;
    if (activeFy?.signatoryJson) {
      try {
        signatory = { ...DEFAULT_SIGNATORY, ...JSON.parse(activeFy.signatoryJson) };
      } catch {
        // ignore invalid json
      }
    }
    return {
      clientName: activeClient?.name ?? '',
      panOrCin: activeClient?.panOrCin ?? '',
      entityType: (activeClient?.constitution as ConstitutionType) ?? 'Private Limited Company',
      currentFy: activeFy?.currentFyLabel ?? '2026',
      previousFy: activeFy?.prevFyLabel ?? '2025',
      roundingUnit: (activeClient?.roundingUnit as RoundingUnit) ?? 'Actuals (₹)',
      signatory,
    };
  }, [activeClient, activeFy]);

  const tbRows = useMemo(
    () => (activeVersion?.ledgers ?? []).map(ledgerRecordToRow),
    [activeVersion]
  );

  const consolidationSummary = useMemo(
    () =>
      computeConsolidationSummary(
        consolidationUnits,
        consolidationEliminations,
        entityConfig,
        { faRegister, taxData }
      ),
    [
      consolidationUnits,
      consolidationEliminations,
      entityConfig,
      faRegister,
      taxData,
    ]
  );

  const effectiveRows = useMemo(
    () =>
      consolidationMode && consolidationUnits.length > 0
        ? consolidationSummary.combinedRowsWithEliminations
        : tbRows,
    [
      consolidationMode,
      consolidationUnits.length,
      consolidationSummary.combinedRowsWithEliminations,
      tbRows,
    ]
  );

  const bundle = useMemo(
    () =>
      computeFinancialStatements(effectiveRows, entityConfig, {
        faRegister,
        taxData,
      }),
    [effectiveRows, entityConfig, faRegister, taxData]
  );

  const itrSchedule = useMemo(
    () => computeItrSchedules(effectiveRows, bundle, entityConfig, taxData),
    [effectiveRows, bundle, entityConfig, taxData]
  );

  // Handlers
  const handleCreateClient = async (payload: {
    name: string;
    constitution: ConstitutionType;
    panOrCin: string;
    roundingUnit: RoundingUnit;
    currentFyLabel: string;
    prevFyLabel: string;
  }) => {
    const created = await api.createClient(payload);
    setClients((prev) => [created, ...prev]);
    setActiveClientId(created.id);
    if (created.financialYears[0]) {
      setActiveFyId(created.financialYears[0].id);
    }
    setShowClientManager(false);
    setActiveTab('tb');
  };

  const handleAddFinancialYear = async (
    clientId: string,
    currentFyLabel: string,
    prevFyLabel: string
  ) => {
    const fy = await api.createFinancialYear(clientId, {
      currentFyLabel,
      prevFyLabel,
    });
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? { ...c, financialYears: [fy, ...c.financialYears] }
          : c
      )
    );
  };

  const handleDeleteClient = async (clientId: string) => {
    await api.deleteClient(clientId);
    const remaining = clients.filter((c) => c.id !== clientId);
    setClients(remaining);
    if (activeClientId === clientId) {
      if (remaining.length > 0 && remaining[0].financialYears.length > 0) {
        setActiveClientId(remaining[0].id);
        setActiveFyId(remaining[0].financialYears[0].id);
      } else {
        setActiveClientId(null);
        setActiveFyId(null);
      }
    }
  };

  const handleChangeConfig = async (next: Partial<EntityConfig>) => {
    if (!activeClient || !activeFy) return;

    if (
      next.clientName !== undefined ||
      next.panOrCin !== undefined ||
      next.entityType !== undefined ||
      next.roundingUnit !== undefined
    ) {
      const updatedClient = await api.updateClient(activeClient.id, {
        ...(next.clientName !== undefined ? { name: next.clientName } : {}),
        ...(next.panOrCin !== undefined ? { panOrCin: next.panOrCin } : {}),
        ...(next.entityType !== undefined ? { constitution: next.entityType } : {}),
        ...(next.roundingUnit !== undefined ? { roundingUnit: next.roundingUnit } : {}),
      });
      setClients((prev) =>
        prev.map((c) => (c.id === updatedClient.id ? { ...c, ...updatedClient } : c))
      );
    }

    if (next.currentFy !== undefined || next.previousFy !== undefined) {
      const updatedFy = await api.updateFinancialYear(activeFy.id, {
        ...(next.currentFy !== undefined ? { currentFyLabel: next.currentFy } : {}),
        ...(next.previousFy !== undefined ? { prevFyLabel: next.previousFy } : {}),
      });
      setClients((prev) =>
        prev.map((c) =>
          c.id === activeClient.id
            ? {
                ...c,
                financialYears: c.financialYears.map((f) =>
                  f.id === updatedFy.id ? { ...f, ...updatedFy } : f
                ),
              }
            : c
        )
      );
    }
  };

  const handleUpdateSignatory = async (next: Partial<SignatoryConfig>) => {
    if (!activeFy || !activeClient) return;
    const merged = { ...entityConfig.signatory, ...next };
    const updatedFy = await api.updateFinancialYear(activeFy.id, {
      signatoryJson: JSON.stringify(merged),
    });
    setClients((prev) =>
      prev.map((c) =>
        c.id === activeClient.id
          ? {
              ...c,
              financialYears: c.financialYears.map((f) =>
                f.id === updatedFy.id ? { ...f, ...updatedFy } : f
              ),
            }
          : c
      )
    );
  };

  const commitImportedRows = async (
    sourceType: string,
    rows: IncomingLedgerPayload[]
  ) => {
    if (!activeFyId) return;
    const res = await api.importTrialBalance(activeFyId, sourceType, rows);
    setActiveVersion(res.version);
    setPrevVersionNumber(res.prevVersionNumber);
    setDiffRows(res.diff);
    const updatedVersions = await api.listVersions(activeFyId);
    setVersions(updatedVersions);
    if (res.prevVersionNumber) {
      setActiveTab('diff');
    } else {
      setActiveTab('tb');
    }
  };

  const handleSelectSpreadsheetFile = async (file: File) => {
    try {
      setUploadError(null);
      setSpreadsheetMode('cy');
      const preview = await readSpreadsheetForMapping(file);
      setSpreadsheetPreview(preview);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to read Excel/CSV file.'
      );
    }
  };

  const handleSelectPySpreadsheetFile = async (file: File) => {
    try {
      setUploadError(null);
      setSpreadsheetMode('py');
      const preview = await readSpreadsheetForMapping(file);
      setSpreadsheetPreview(preview);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to read Previous Year Excel/CSV file.'
      );
    }
  };

  const prevFyWorkspace = useMemo(() => {
    if (!activeClient || !activeFy) return null;
    const otherFys = activeClient.financialYears.filter(
      (f) => f.id !== activeFy.id && (f.versions?.length ?? 0) > 0
    );
    if (!otherFys.length) return null;
    return (
      otherFys.find(
        (f) =>
          f.currentFyLabel.trim() === entityConfig.previousFy.trim()
      ) ?? otherFys[0]
    );
  }, [activeClient, activeFy, entityConfig.previousFy]);

  const handlePullFromPrevFy = async (sourceFyId: string) => {
    if (!activeVersion) return;
    try {
      setAttachingPy(true);
      setUploadError(null);
      const res = await api.attachPrevYear(activeVersion.id, { sourceFyId });
      setActiveVersion(res.version);
      setPrevVersionNumber(res.prevVersionNumber);
      setDiffRows(res.diff);
      setPyAttachNotice(
        `Linked ${res.matchedCount} matched ledgers & ${res.pyOnlyAddedCount} PY-only ledgers.`
      );
      setTimeout(() => setPyAttachNotice(null), 5000);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to pull Previous Year balances.'
      );
    } finally {
      setAttachingPy(false);
    }
  };

  const handleSelectXmlFile = async (file: File) => {
    try {
      setUploadError(null);
      const text = await file.text();
      const rows = parseTallyXml(text, true);
      await commitImportedRows('Tally XML', rows);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to parse Tally XML file.'
      );
    }
  };

  const handleSyncTally = async () => {
    if (!activeFyId) return;
    try {
      setUploadError(null);
      setSyncingTally(true);
      const res = await api.syncFromTallyBridge(activeFyId);
      setActiveVersion(res.version);
      setPrevVersionNumber(res.prevVersionNumber);
      setDiffRows(res.diff);
      const updatedVersions = await api.listVersions(activeFyId);
      setVersions(updatedVersions);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'TallyPrime bridge unreachable.';
      setTallyBridgeError(msg);
    } finally {
      setSyncingTally(false);
    }
  };

  const handleUpdateMapping = async (
    ledgerId: string,
    head: HeadType | '',
    subHead: SubHeadType | '',
    saveRuleScope: 'client' | 'global' | 'none'
  ) => {
    const res = await api.mapLedger(ledgerId, head, subHead, saveRuleScope);
    setActiveVersion((prev) =>
      prev
        ? {
            ...prev,
            ledgers: prev.ledgers.map((l) =>
              l.id === ledgerId ? res.ledger : l
            ),
          }
        : null
    );
  };

  const handleSaveDisclosure = async (
    scheduleType: ScheduleType,
    jsonData: unknown
  ) => {
    if (!activeFyId) return;
    const saved = await api.saveDisclosure(activeFyId, scheduleType, jsonData);
    setDisclosures((prev) => {
      const idx = prev.findIndex((d) => d.scheduleType === scheduleType);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [...prev, saved];
    });
  };

  const handleAddManualAdjustment = async (payload: ManualAdjustmentPayload) => {
    if (!activeVersion || !activeFyId) return;
    const res = await api.addManualAdjustment(activeVersion.id, payload);
    setActiveVersion(res.version);
    setPrevVersionNumber(res.prevVersionNumber);
    setDiffRows(res.diff);
    const updatedVersions = await api.listVersions(activeFyId);
    setVersions(updatedVersions);
    setShowAdjustmentModal(false);
  };

  const handleDeleteVersion = async (versionId: string) => {
    if (!activeFyId) return;
    await api.deleteVersion(versionId);
    await loadWorkspaceData(activeFyId);
    setActiveTab('tb');
  };

  // Show Client Workspace Manager when no active client/FY or user opens manager
  if (showClientManager || !activeClient || !activeFy) {
    return (
      <ClientWorkspaceManager
        clients={clients}
        activeClientId={activeClientId}
        activeFyId={activeFyId}
        loading={loadingClients}
        onSelectWorkspace={(clientId, fyId) => {
          setActiveClientId(clientId);
          setActiveFyId(fyId);
          setShowClientManager(false);
          setActiveTab('tb');
        }}
        onCreateClient={handleCreateClient}
        onAddFinancialYear={handleAddFinancialYear}
        onDeleteClient={handleDeleteClient}
        onClose={
          activeClient && activeFy
            ? () => setShowClientManager(false)
            : undefined
        }
      />
    );
  }

  const changedCount = diffRows.filter((d) => d.status !== 'Unchanged').length;

  const tabs: {
    id: ActiveTab;
    label: string;
    icon: typeof FileSpreadsheet;
    badge?: string;
    badgeTone?: 'amber' | 'emerald' | 'indigo';
  }[] = [
    {
      id: 'tb',
      label: '1. Trial Balance',
      icon: FileSpreadsheet,
      badge:
        bundle.tbTotals.unmappedCount > 0
          ? `${bundle.tbTotals.unmappedCount} unmapped`
          : effectiveRows.length > 0
          ? 'Mapped'
          : undefined,
      badgeTone: bundle.tbTotals.unmappedCount > 0 ? 'amber' : 'emerald',
    },
    {
      id: 'statements',
      label: '2. BS & P&L',
      icon: Landmark,
      badge: consolidationMode && consolidationUnits.length > 0 ? 'Consolidated' : undefined,
      badgeTone: 'indigo',
    },
    {
      id: 'notes',
      label: '3. Notes',
      icon: ListOrdered,
      badge: bundle.notes.length > 0 ? `${bundle.notes.length}` : undefined,
    },
    {
      id: 'consolidation',
      label: '4. Consolidation',
      icon: GitMerge,
      badge:
        consolidationUnits.length > 0
          ? `${consolidationUnits.length}/25`
          : undefined,
      badgeTone: consolidationMode ? 'emerald' : 'indigo',
    },
    {
      id: 'itr',
      label: '5. ITR Schedules',
      icon: FileText,
      badge: itrSchedule.formType,
      badgeTone: 'indigo',
    },
    {
      id: 'diff',
      label: '6. Version Diff',
      icon: GitCompare,
      badge: prevVersionNumber ? `${changedCount} diff` : undefined,
      badgeTone: 'indigo',
    },
    {
      id: 'audit',
      label: '7. Audit & Export',
      icon: ClipboardCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <EntityHeaderBar
        config={entityConfig}
        activeVersion={activeVersion}
        versions={versions}
        onSelectVersion={loadVersionDetail}
        onDeleteVersion={handleDeleteVersion}
        onChangeConfig={handleChangeConfig}
        onOpenClientManager={() => setShowClientManager(true)}
        balanceSheet={bundle.balanceSheet}
        unmappedCount={bundle.tbTotals.unmappedCount}
        hasRows={effectiveRows.length > 0}
      />

      {/* Tab Navigation Bar */}
      <nav className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 py-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[38px] items-center justify-between sm:justify-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50/80 sm:bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        tab.badgeTone === 'amber'
                          ? 'bg-amber-400 text-slate-950'
                          : tab.badgeTone === 'indigo'
                          ? 'bg-indigo-100 text-indigo-800'
                          : isActive
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Workspace */}
      <main className="no-print mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'tb' && (
          <TabTrialBalance
            rows={tbRows}
            config={entityConfig}
            bundle={bundle}
            syncingTally={syncingTally}
            onSyncTally={handleSyncTally}
            onSelectSpreadsheetFile={handleSelectSpreadsheetFile}
            onSelectPySpreadsheetFile={handleSelectPySpreadsheetFile}
            onPullFromPrevFy={handlePullFromPrevFy}
            prevFyWorkspace={prevFyWorkspace}
            attachingPy={attachingPy}
            pyAttachNotice={pyAttachNotice}
            onSelectXmlFile={handleSelectXmlFile}
            onUpdateMapping={handleUpdateMapping}
            onOpenAdjustmentModal={() => setShowAdjustmentModal(true)}
            hasActiveVersion={Boolean(activeVersion)}
            onGoToStatements={() => setActiveTab('statements')}
            uploadError={uploadError}
          />
        )}

        {activeTab === 'statements' && (
          <TabFinancialStatements
            config={entityConfig}
            bundle={bundle}
            taxData={taxData}
            onChangeTaxData={setTaxData}
            onSaveDisclosure={handleSaveDisclosure}
            hideZeroRows={hideZeroRows}
            onSelectNote={(subHead) => {
              setHighlightedSubHead(subHead);
              setActiveTab('notes');
            }}
          />
        )}

        {activeTab === 'notes' && (
          <TabNotesToAccounts
            config={entityConfig}
            bundle={bundle}
            tbRows={effectiveRows}
            highlightedSubHead={highlightedSubHead}
            disclosures={disclosures}
            faRegister={faRegister}
            onChangeFaRegister={setFaRegister}
            onSaveDisclosure={handleSaveDisclosure}
          />
        )}

        {activeTab === 'consolidation' && (
          <TabConsolidation
            config={entityConfig}
            units={consolidationUnits}
            eliminations={consolidationEliminations}
            summary={consolidationSummary}
            consolidationMode={consolidationMode}
            onToggleConsolidationMode={setConsolidationMode}
            onSaveUnit={async (payload) => {
              if (!activeFyId) return;
              const saved = await api.saveConsolidationUnit(activeFyId, payload);
              setConsolidationUnits((prev) => {
                const idx = prev.findIndex((u) => u.id === saved.id);
                if (idx >= 0) {
                  const copy = [...prev];
                  copy[idx] = saved;
                  return copy;
                }
                return [...prev, saved];
              });
            }}
            onDeleteUnit={async (unitId) => {
              await api.deleteConsolidationUnit(unitId);
              setConsolidationUnits((prev) => prev.filter((u) => u.id !== unitId));
              setConsolidationEliminations((prev) =>
                prev.filter(
                  (e) => e.debitUnitId !== unitId && e.creditUnitId !== unitId
                )
              );
            }}
            onMapUnitLedger={async (unitId, ledgerId, head, subHead) => {
              const updated = await api.mapConsolidationUnitLedger(unitId, {
                ledgerId,
                mappedHead: head,
                mappedSubHead: subHead,
                saveRuleScope: 'client',
              });
              setConsolidationUnits((prev) =>
                prev.map((u) => (u.id === updated.id ? updated : u))
              );
            }}
            onCreateElimination={async (payload) => {
              if (!activeFyId) return;
              const created = await api.createConsolidationElimination(
                activeFyId,
                payload
              );
              setConsolidationEliminations((prev) => [created, ...prev]);
            }}
            onDeleteElimination={async (id) => {
              await api.deleteConsolidationElimination(id);
              setConsolidationEliminations((prev) =>
                prev.filter((e) => e.id !== id)
              );
            }}
          />
        )}

        {activeTab === 'itr' && (
          <TabItrSchedules
            config={entityConfig}
            itr={itrSchedule}
            faSummary={bundle.faSummary}
          />
        )}

        {activeTab === 'diff' && (
          <TabVersionComparison
            versions={versions}
            activeVersion={activeVersion}
            prevVersionNumber={prevVersionNumber}
            diffRows={diffRows}
            onSelectVersion={loadVersionDetail}
            onDeleteVersion={handleDeleteVersion}
          />
        )}

        {activeTab === 'audit' && (
          <TabAuditAndExport
            config={entityConfig}
            bundle={bundle}
            includeCashFlow={includeCashFlow}
            onChangeIncludeCashFlow={setIncludeCashFlow}
            hideZeroRows={hideZeroRows}
            onChangeHideZeroRows={setHideZeroRows}
            onUpdateSignatory={handleUpdateSignatory}
            onExportExcel={() =>
              exportCompleteWorkbook(entityConfig, effectiveRows, bundle, activeVersion, {
                itr: itrSchedule,
                consolidation:
                  consolidationUnits.length > 0
                    ? {
                        summary: consolidationSummary,
                        eliminations: consolidationEliminations,
                      }
                    : undefined,
              })
            }
            onPrintPdf={() => window.print()}
            onGoToMapping={() => setActiveTab('tb')}
          />
        )}
      </main>

      {/* Column Mapper Modal for Excel / CSV */}
      {spreadsheetPreview && (
        <ColumnMapperModal
          preview={spreadsheetPreview}
          onCancel={() => setSpreadsheetPreview(null)}
          onConfirm={async (mappedRows) => {
            if (spreadsheetMode === 'py' && activeVersion) {
              setAttachingPy(true);
              try {
                const res = await api.attachPrevYear(activeVersion.id, {
                  rows: mappedRows,
                });
                setActiveVersion(res.version);
                setPrevVersionNumber(res.prevVersionNumber);
                setDiffRows(res.diff);
                setPyAttachNotice(
                  `Uploaded PY Excel: ${res.matchedCount} matched & ${res.pyOnlyAddedCount} PY-only ledgers linked.`
                );
                setTimeout(() => setPyAttachNotice(null), 5000);
              } finally {
                setAttachingPy(false);
              }
            } else {
              await commitImportedRows('Excel/CSV', mappedRows);
            }
            setSpreadsheetPreview(null);
          }}
        />
      )}

      {/* TallyPrime Local Bridge Instructions Modal */}
      {tallyBridgeError && (
        <TallyBridgeModal
          errorMessage={tallyBridgeError}
          onClose={() => setTallyBridgeError(null)}
          onRetry={async () => {
            setTallyBridgeError(null);
            await handleSyncTally();
          }}
        />
      )}

      {/* Manual Adjustment / Closing Stock Modal */}
      {showAdjustmentModal && activeVersion && (
        <ManualAdjustmentModal
          currentFy={entityConfig.currentFy}
          previousFy={entityConfig.previousFy}
          onCancel={() => setShowAdjustmentModal(false)}
          onSubmit={handleAddManualAdjustment}
        />
      )}

      {/* Print-Only Formal Statutory Package */}
      <PrintableReport
        config={entityConfig}
        bundle={bundle}
        includeCashFlow={includeCashFlow}
        hideZeroRows={hideZeroRows}
      />
    </div>
  );
}

export default App;
