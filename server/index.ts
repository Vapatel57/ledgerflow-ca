import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient, LedgerEntry } from '@prisma/client';
import { ensureGlobalMappingRules } from './seedRules';
import {
  classifyLedgerWithRules,
  computeVersionDiff,
  IncomingLedgerRow,
} from './mappingEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const prisma = new PrismaClient();
const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, database: 'postgresql' });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

// --- CLIENTS & FINANCIAL YEARS ---
app.get('/api/clients', async (_req, res) => {
  const clients = await prisma.client.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      financialYears: {
        orderBy: { createdAt: 'desc' },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            select: {
              id: true,
              versionNumber: true,
              sourceType: true,
              importedAt: true,
              totalDebit: true,
              totalCredit: true,
              _count: { select: { ledgers: true } },
            },
          },
        },
      },
    },
  });
  res.json(clients);
});

app.post('/api/clients', async (req, res) => {
  const { name, constitution, panOrCin, roundingUnit, currentFyLabel, prevFyLabel } =
    req.body;
  if (!name?.trim() || !constitution?.trim()) {
    res.status(400).json({ error: 'Client Name and Constitution are required.' });
    return;
  }

  const client = await prisma.client.create({
    data: {
      name: name.trim(),
      constitution: constitution.trim(),
      panOrCin: (panOrCin ?? '').trim().toUpperCase(),
      roundingUnit: roundingUnit || 'Actuals (₹)',
      financialYears: {
        create: {
          currentFyLabel: (currentFyLabel || '2026').trim(),
          prevFyLabel: (prevFyLabel || '2025').trim(),
          status: 'Draft',
        },
      },
    },
    include: {
      financialYears: {
        include: { versions: true },
      },
    },
  });

  res.status(201).json(client);
});

app.patch('/api/clients/:id', async (req, res) => {
  const { id } = req.params;
  const { name, constitution, panOrCin, roundingUnit } = req.body;
  const updated = await prisma.client.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(constitution !== undefined ? { constitution: String(constitution) } : {}),
      ...(panOrCin !== undefined ? { panOrCin: String(panOrCin).trim().toUpperCase() } : {}),
      ...(roundingUnit !== undefined ? { roundingUnit: String(roundingUnit) } : {}),
    },
  });
  res.json(updated);
});

app.delete('/api/clients/:id', async (req, res) => {
  await prisma.client.delete({ where: { id: req.params.id } });
  res.json({ deleted: true });
});

app.post('/api/clients/:id/financial-years', async (req, res) => {
  const { currentFyLabel, prevFyLabel } = req.body;
  if (!currentFyLabel?.trim()) {
    res.status(400).json({ error: 'currentFyLabel is required.' });
    return;
  }
  const fy = await prisma.financialYear.create({
    data: {
      clientId: req.params.id,
      currentFyLabel: currentFyLabel.trim(),
      prevFyLabel: (prevFyLabel || '').trim(),
      status: 'Draft',
    },
  });
  res.status(201).json(fy);
});

app.patch('/api/financial-years/:fyId', async (req, res) => {
  const { currentFyLabel, prevFyLabel, status, signatoryJson } = req.body;
  const fy = await prisma.financialYear.update({
    where: { id: req.params.fyId },
    data: {
      ...(currentFyLabel !== undefined ? { currentFyLabel } : {}),
      ...(prevFyLabel !== undefined ? { prevFyLabel } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(signatoryJson !== undefined ? { signatoryJson } : {}),
    },
  });
  res.json(fy);
});

// --- TRIAL BALANCE VERSIONS & INGESTION ---
async function ingestTrialBalanceRows(
  fyId: string,
  sourceType: string,
  incomingRows: IncomingLedgerRow[]
) {
  const fy = await prisma.financialYear.findUnique({
    where: { id: fyId },
    include: {
      client: true,
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
        include: { ledgers: true },
      },
    },
  });

  if (!fy) {
    throw new Error('FinancialYear not found.');
  }
  if (!incomingRows.length) {
    throw new Error('No ledger rows supplied for import.');
  }

  const prevVersion = fy.versions[0] ?? null;
  const nextVersionNumber = prevVersion ? prevVersion.versionNumber + 1 : 1;

  const prevMap = new Map<string, LedgerEntry>();
  if (prevVersion) {
    for (const l of prevVersion.ledgers) {
      prevMap.set(l.ledgerName.trim().toLowerCase(), l);
    }
  }

  const rules = await prisma.mappingRule.findMany({
    where: {
      OR: [{ clientId: fy.clientId }, { clientId: null }],
    },
  });

  let totalDebit = 0;
  let totalCredit = 0;

  const entriesToCreate = incomingRows.map((row) => {
    const closingMag = Math.abs(Number(row.closingBalance) || 0);
    const closingType: 'Dr' | 'Cr' = row.closingType === 'Cr' ? 'Cr' : 'Dr';
    const prevMag = Math.abs(Number(row.prevYearClosing) || 0);
    const prevType: 'Dr' | 'Cr' = row.prevYearType === 'Cr' ? 'Cr' : 'Dr';

    if (closingType === 'Dr') totalDebit += closingMag;
    else totalCredit += closingMag;

    const mapped = classifyLedgerWithRules(
      row.ledgerName,
      row.tallyGroup || '',
      rules,
      prevMap
    );

    return {
      ledgerName: row.ledgerName.trim(),
      tallyGroup: (row.tallyGroup || '').trim(),
      openingBalance: Number(row.openingBalance) || 0,
      debit: Math.abs(Number(row.debit) || 0),
      credit: Math.abs(Number(row.credit) || 0),
      closingBalance: closingMag,
      closingType,
      prevYearClosing: prevMag,
      prevYearType: prevType,
      mappedHead: mapped.mappedHead,
      mappedSubHead: mapped.mappedSubHead,
      confidence: mapped.confidence,
    };
  });

  const created = await prisma.$transaction(async (tx) => {
    return tx.trialBalanceVersion.create({
      data: {
        financialYearId: fyId,
        versionNumber: nextVersionNumber,
        sourceType,
        totalDebit,
        totalCredit,
        ledgers: {
          create: entriesToCreate,
        },
      },
      include: { ledgers: true },
    });
  });

  const diff = prevVersion
    ? computeVersionDiff(created.ledgers, prevVersion.ledgers)
    : [];

  return { version: created, prevVersionNumber: prevVersion?.versionNumber ?? null, diff };
}

app.get('/api/financial-years/:fyId/versions', async (req, res) => {
  const versions = await prisma.trialBalanceVersion.findMany({
    where: { financialYearId: req.params.fyId },
    orderBy: { versionNumber: 'desc' },
    include: {
      _count: { select: { ledgers: true } },
    },
  });
  res.json(versions);
});

app.get('/api/versions/:versionId', async (req, res) => {
  const version = await prisma.trialBalanceVersion.findUnique({
    where: { id: req.params.versionId },
    include: { ledgers: true },
  });
  if (!version) {
    res.status(404).json({ error: 'TrialBalanceVersion not found.' });
    return;
  }

  let prevVersion: (typeof version) | null = null;
  if (version.versionNumber > 1) {
    prevVersion = await prisma.trialBalanceVersion.findUnique({
      where: {
        financialYearId_versionNumber: {
          financialYearId: version.financialYearId,
          versionNumber: version.versionNumber - 1,
        },
      },
      include: { ledgers: true },
    });
  }

  const diff = prevVersion
    ? computeVersionDiff(version.ledgers, prevVersion.ledgers)
    : [];

  res.json({
    version,
    prevVersionNumber: prevVersion?.versionNumber ?? null,
    diff,
  });
});

app.post('/api/financial-years/:fyId/import', async (req, res) => {
  try {
    const { sourceType, rows } = req.body as {
      sourceType: string;
      rows: IncomingLedgerRow[];
    };
    const result = await ingestTrialBalanceRows(
      req.params.fyId,
      sourceType || 'Excel/CSV',
      rows || []
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Import failed.',
    });
  }
});

// Live TallyPrime Bridge Sync (server calls local Tally bridge on 127.0.0.1:9001)
app.post('/api/financial-years/:fyId/sync-tally', async (req, res) => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const bridgeResp = await fetch('http://127.0.0.1:9001/pull-trial-balance', {
      method: 'GET',
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!bridgeResp.ok) {
      res.status(502).json({
        error: `Tally bridge responded with HTTP ${bridgeResp.status}.`,
        bridgeOffline: true,
      });
      return;
    }

    const payload = (await bridgeResp.json()) as
      | IncomingLedgerRow[]
      | { ledgers?: IncomingLedgerRow[]; rows?: IncomingLedgerRow[] };

    const rawList = Array.isArray(payload)
      ? payload
      : payload.ledgers || payload.rows || [];

    if (!rawList.length) {
      res.status(400).json({
        error: 'Tally bridge returned 0 ledgers. Ensure a company is open in TallyPrime.',
      });
      return;
    }

    const normalized: IncomingLedgerRow[] = rawList.map((r) => {
      const signed = Number(r.closingBalance) || 0;
      const closingType: 'Dr' | 'Cr' =
        r.closingType === 'Cr' || (!r.closingType && signed < 0) ? 'Cr' : 'Dr';
      const pySigned = Number(r.prevYearClosing) || 0;
      const prevYearType: 'Dr' | 'Cr' =
        r.prevYearType === 'Cr' || (!r.prevYearType && pySigned < 0) ? 'Cr' : 'Dr';

      return {
        ledgerName: r.ledgerName,
        tallyGroup: r.tallyGroup || '',
        openingBalance: Number(r.openingBalance) || 0,
        debit: Number(r.debit) || 0,
        credit: Number(r.credit) || 0,
        closingBalance: Math.abs(signed),
        closingType,
        prevYearClosing: Math.abs(pySigned),
        prevYearType,
      };
    });

    const result = await ingestTrialBalanceRows(
      req.params.fyId,
      'Tally Live',
      normalized
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(503).json({
      bridgeOffline: true,
      error:
        'Could not reach local TallyPrime bridge at http://127.0.0.1:9001/pull-trial-balance.',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
});

// Add balanced Manual Adjustment / Closing Stock pair onto an existing TrialBalanceVersion
app.post('/api/versions/:versionId/adjustments', async (req, res) => {
  try {
    const {
      bsLedgerName,
      bsTallyGroup,
      bsSide,
      bsHead,
      bsSubHead,
      pnlLedgerName,
      pnlTallyGroup,
      pnlHead,
      pnlSubHead,
      amount,
      prevYearAmount,
    } = req.body as {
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
    };

    const mag = Math.abs(Number(amount) || 0);
    const pyMag = Math.abs(Number(prevYearAmount) || 0);

    if (!bsLedgerName?.trim() || !pnlLedgerName?.trim()) {
      res.status(400).json({ error: 'Both Balance Sheet and P&L ledger names are required.' });
      return;
    }
    if (!bsHead || !bsSubHead || !pnlHead || !pnlSubHead) {
      res.status(400).json({ error: 'Head and Sub-Head are required for both adjustment lines.' });
      return;
    }
    if (mag <= 0) {
      res.status(400).json({ error: 'Adjustment amount must be greater than zero.' });
      return;
    }

    const version = await prisma.trialBalanceVersion.findUnique({
      where: { id: req.params.versionId },
    });
    if (!version) {
      res.status(404).json({ error: 'TrialBalanceVersion not found.' });
      return;
    }

    const bsType: 'Dr' | 'Cr' = bsSide === 'Cr' ? 'Cr' : 'Dr';
    const pnlType: 'Dr' | 'Cr' = bsType === 'Dr' ? 'Cr' : 'Dr';

    const updatedVersion = await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.createMany({
        data: [
          {
            versionId: version.id,
            ledgerName: bsLedgerName.trim(),
            tallyGroup: (bsTallyGroup || 'Audit Adjustment (BS)').trim(),
            openingBalance: 0,
            debit: bsType === 'Dr' ? mag : 0,
            credit: bsType === 'Cr' ? mag : 0,
            closingBalance: mag,
            closingType: bsType,
            prevYearClosing: pyMag,
            prevYearType: bsType,
            mappedHead: bsHead,
            mappedSubHead: bsSubHead,
            confidence: 'User-Mapped',
          },
          {
            versionId: version.id,
            ledgerName: pnlLedgerName.trim(),
            tallyGroup: (pnlTallyGroup || 'Audit Adjustment (P&L)').trim(),
            openingBalance: 0,
            debit: pnlType === 'Dr' ? mag : 0,
            credit: pnlType === 'Cr' ? mag : 0,
            closingBalance: mag,
            closingType: pnlType,
            prevYearClosing: pyMag,
            prevYearType: pnlType,
            mappedHead: pnlHead,
            mappedSubHead: pnlSubHead,
            confidence: 'User-Mapped',
          },
        ],
      });

      return tx.trialBalanceVersion.update({
        where: { id: version.id },
        data: {
          totalDebit: version.totalDebit + mag,
          totalCredit: version.totalCredit + mag,
        },
        include: { ledgers: true },
      });
    });

    let prevVersion = null;
    if (updatedVersion.versionNumber > 1) {
      prevVersion = await prisma.trialBalanceVersion.findUnique({
        where: {
          financialYearId_versionNumber: {
            financialYearId: updatedVersion.financialYearId,
            versionNumber: updatedVersion.versionNumber - 1,
          },
        },
        include: { ledgers: true },
      });
    }

    const diff = prevVersion
      ? computeVersionDiff(updatedVersion.ledgers, prevVersion.ledgers)
      : [];

    res.status(201).json({
      version: updatedVersion,
      prevVersionNumber: prevVersion?.versionNumber ?? null,
      diff,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to post adjustment.',
    });
  }
});

// --- LEDGER MAPPING & MAPPING RULE LEARNING ---
app.patch('/api/ledgers/:ledgerId/map', async (req, res) => {
  const { mappedHead, mappedSubHead, saveRuleScope } = req.body as {
    mappedHead: string;
    mappedSubHead: string;
    saveRuleScope?: 'client' | 'global' | 'none';
  };

  const existing = await prisma.ledgerEntry.findUnique({
    where: { id: req.params.ledgerId },
    include: {
      version: {
        include: { financialYear: true },
      },
    },
  });

  if (!existing) {
    res.status(404).json({ error: 'LedgerEntry not found.' });
    return;
  }

  const isClearing = !mappedHead || !mappedSubHead;
  const updatedLedger = await prisma.ledgerEntry.update({
    where: { id: req.params.ledgerId },
    data: {
      mappedHead: mappedHead || '',
      mappedSubHead: mappedSubHead || '',
      confidence: isClearing ? 'Unmapped' : 'User-Mapped',
    },
  });

  let createdRule = null;
  if (!isClearing && saveRuleScope !== 'none') {
    const clientId =
      saveRuleScope === 'global' ? null : existing.version.financialYear.clientId;
    const matchPattern = existing.ledgerName.trim().toLowerCase();

    // Upsert-like check so duplicate rules aren't created for the same pattern & scope
    const existingRule = await prisma.mappingRule.findFirst({
      where: {
        clientId,
        matchPattern,
      },
    });

    if (existingRule) {
      createdRule = await prisma.mappingRule.update({
        where: { id: existingRule.id },
        data: {
          targetHead: mappedHead,
          targetSubHead: mappedSubHead,
          priority: clientId ? 120 : 95,
        },
      });
    } else {
      createdRule = await prisma.mappingRule.create({
        data: {
          clientId,
          matchPattern,
          tallyGroupPattern: '',
          targetHead: mappedHead,
          targetSubHead: mappedSubHead,
          priority: clientId ? 120 : 95,
        },
      });
    }
  }

  res.json({ ledger: updatedLedger, rule: createdRule });
});

app.get('/api/mapping-rules', async (req, res) => {
  const clientId = req.query.clientId ? String(req.query.clientId) : undefined;
  const rules = await prisma.mappingRule.findMany({
    where: clientId
      ? { OR: [{ clientId }, { clientId: null }] }
      : undefined,
    orderBy: [{ clientId: 'desc' }, { priority: 'desc' }, { createdAt: 'desc' }],
  });
  res.json(rules);
});

app.delete('/api/mapping-rules/:ruleId', async (req, res) => {
  await prisma.mappingRule.delete({ where: { id: req.params.ruleId } });
  res.json({ deleted: true });
});

// --- DISCLOSURES ---
app.get('/api/financial-years/:fyId/disclosures', async (req, res) => {
  const rows = await prisma.disclosureEntry.findMany({
    where: { financialYearId: req.params.fyId },
  });
  res.json(rows);
});

app.put('/api/financial-years/:fyId/disclosures/:scheduleType', async (req, res) => {
  const { fyId, scheduleType } = req.params;
  const jsonData =
    typeof req.body.jsonData === 'string'
      ? req.body.jsonData
      : JSON.stringify(req.body.jsonData ?? {});

  const entry = await prisma.disclosureEntry.upsert({
    where: {
      financialYearId_scheduleType: {
        financialYearId: fyId,
        scheduleType,
      },
    },
    update: { jsonData },
    create: { financialYearId: fyId, scheduleType, jsonData },
  });
  res.json(entry);
});

if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(__dirname, '../dist');
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

async function start() {
  await ensureGlobalMappingRules(prisma);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LedgerFlow CA API listening on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start LedgerFlow CA server:', err);
  process.exit(1);
});
