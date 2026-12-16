import {
  ClientRecord,
  ConsolidationEliminationRecord,
  ConsolidationUnitRecord,
  DisclosureRecord,
  FinancialYearRecord,
  LedgerEntryRecord,
  MappingRuleRecord,
  ScheduleType,
  TrialBalanceVersionDetail,
  TrialBalanceVersionSummary,
  VersionDiffRow,
} from '../types/accounting';

export interface IncomingLedgerPayload {
  ledgerName: string;
  tallyGroup?: string;
  openingBalance?: number;
  debit?: number;
  credit?: number;
  closingBalance: number;
  closingType: 'Dr' | 'Cr';
  prevYearClosing?: number;
  prevYearType?: 'Dr' | 'Cr';
}

export interface ImportVersionResponse {
  version: TrialBalanceVersionDetail;
  prevVersionNumber: number | null;
  diff: VersionDiffRow[];
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data.error || `Request failed (${resp.status})`) as Error & {
      bridgeOffline?: boolean;
      detail?: string;
    };
    err.bridgeOffline = Boolean(data.bridgeOffline);
    err.detail = data.detail;
    throw err;
  }
  return data as T;
}

export const api = {
  listClients: () => requestJson<ClientRecord[]>('/api/clients'),

  createClient: (payload: {
    name: string;
    constitution: string;
    panOrCin: string;
    roundingUnit: string;
    currentFyLabel: string;
    prevFyLabel: string;
  }) =>
    requestJson<ClientRecord>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateClient: (
    id: string,
    payload: Partial<{
      name: string;
      constitution: string;
      panOrCin: string;
      roundingUnit: string;
    }>
  ) =>
    requestJson<ClientRecord>(`/api/clients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteClient: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/clients/${id}`, {
      method: 'DELETE',
    }),

  createFinancialYear: (
    clientId: string,
    payload: { currentFyLabel: string; prevFyLabel: string }
  ) =>
    requestJson<FinancialYearRecord>(`/api/clients/${clientId}/financial-years`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFinancialYear: (
    fyId: string,
    payload: Partial<{
      currentFyLabel: string;
      prevFyLabel: string;
      status: string;
      signatoryJson: string;
    }>
  ) =>
    requestJson<FinancialYearRecord>(`/api/financial-years/${fyId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listVersions: (fyId: string) =>
    requestJson<TrialBalanceVersionSummary[]>(
      `/api/financial-years/${fyId}/versions`
    ),

  getVersion: (versionId: string) =>
    requestJson<ImportVersionResponse>(`/api/versions/${versionId}`),

  deleteVersion: (versionId: string) =>
    requestJson<{ deleted: boolean; financialYearId: string; versionNumber: number }>(
      `/api/versions/${versionId}`,
      { method: 'DELETE' }
    ),

  attachPrevYear: (
    versionId: string,
    payload: { sourceFyId?: string; rows?: IncomingLedgerPayload[] }
  ) =>
    requestJson<
      ImportVersionResponse & { matchedCount: number; pyOnlyAddedCount: number }
    >(`/api/versions/${versionId}/attach-prev-year`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  importTrialBalance: (
    fyId: string,
    sourceType: string,
    rows: IncomingLedgerPayload[]
  ) =>
    requestJson<ImportVersionResponse>(`/api/financial-years/${fyId}/import`, {
      method: 'POST',
      body: JSON.stringify({ sourceType, rows }),
    }),

  syncFromTallyBridge: (fyId: string) =>
    requestJson<ImportVersionResponse>(
      `/api/financial-years/${fyId}/sync-tally`,
      { method: 'POST' }
    ),

  addManualAdjustment: (
    versionId: string,
    payload: {
      bsLedgerName: string;
      bsTallyGroup?: string;
      bsSide: 'Dr' | 'Cr';
      bsHead: string;
      bsSubHead: string;
      pnlLedgerName: string;
      pnlTallyGroup?: string;
      pnlHead: string;
      pnlSubHead: string;
      amount: number;
      prevYearAmount?: number;
    }
  ) =>
    requestJson<ImportVersionResponse>(
      `/api/versions/${versionId}/adjustments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  mapLedger: (
    ledgerId: string,
    mappedHead: string,
    mappedSubHead: string,
    saveRuleScope: 'client' | 'global' | 'none' = 'client'
  ) =>
    requestJson<{ ledger: LedgerEntryRecord; rule: MappingRuleRecord | null }>(
      `/api/ledgers/${ledgerId}/map`,
      {
        method: 'PATCH',
        body: JSON.stringify({ mappedHead, mappedSubHead, saveRuleScope }),
      }
    ),

  listMappingRules: (clientId?: string) =>
    requestJson<MappingRuleRecord[]>(
      clientId ? `/api/mapping-rules?clientId=${encodeURIComponent(clientId)}` : '/api/mapping-rules'
    ),

  deleteMappingRule: (ruleId: string) =>
    requestJson<{ deleted: boolean }>(`/api/mapping-rules/${ruleId}`, {
      method: 'DELETE',
    }),

  listDisclosures: (fyId: string) =>
    requestJson<DisclosureRecord[]>(
      `/api/financial-years/${fyId}/disclosures`
    ),

  saveDisclosure: (fyId: string, scheduleType: ScheduleType, jsonData: unknown) =>
    requestJson<DisclosureRecord>(
      `/api/financial-years/${fyId}/disclosures/${scheduleType}`,
      {
        method: 'PUT',
        body: JSON.stringify({ jsonData }),
      }
    ),

  getConsolidation: (fyId: string) =>
    requestJson<{
      units: ConsolidationUnitRecord[];
      eliminations: ConsolidationEliminationRecord[];
    }>(`/api/financial-years/${fyId}/consolidation`),

  saveConsolidationUnit: (
    fyId: string,
    payload: {
      unitName: string;
      unitCodeOrGstin?: string;
      unitType?: string;
      rows: IncomingLedgerPayload[];
    }
  ) =>
    requestJson<ConsolidationUnitRecord>(
      `/api/financial-years/${fyId}/consolidation/units`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  mapConsolidationUnitLedger: (
    unitId: string,
    payload: {
      ledgerId: string;
      mappedHead: string;
      mappedSubHead: string;
      saveRuleScope?: 'client' | 'global' | 'none';
    }
  ) =>
    requestJson<ConsolidationUnitRecord>(
      `/api/consolidation/units/${unitId}/map`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  deleteConsolidationUnit: (unitId: string) =>
    requestJson<{ deleted: boolean }>(`/api/consolidation/units/${unitId}`, {
      method: 'DELETE',
    }),

  createConsolidationElimination: (
    fyId: string,
    payload: {
      description: string;
      debitUnitId: string;
      debitLedgerName: string;
      creditUnitId: string;
      creditLedgerName: string;
      amount: number;
      eliminationType: string;
    }
  ) =>
    requestJson<ConsolidationEliminationRecord>(
      `/api/financial-years/${fyId}/consolidation/eliminations`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteConsolidationElimination: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/consolidation/eliminations/${id}`, {
      method: 'DELETE',
    }),
};
