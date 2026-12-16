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

  const prevVersion = await prisma.trialBalanceVersion.findFirst({
    where: {
      financialYearId: version.financialYearId,
      versionNumber: { lt: version.versionNumber },
    },
    orderBy: { versionNumber: 'desc' },
    include: { ledgers: true },
  });

  const diff = prevVersion
    ? computeVersionDiff(version.ledgers, prevVersion.ledgers)
    : [];

  res.json({
    version,
    prevVersionNumber: prevVersion?.versionNumber ?? null,
    diff,
  });
});

app.delete('/api/versions/:versionId', async (req, res) => {
  try {
    const existing = await prisma.trialBalanceVersion.findUnique({
      where: { id: req.params.versionId },
      select: { id: true, financialYearId: true, versionNumber: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'TrialBalanceVersion not found.' });
      return;
    }
    await prisma.trialBalanceVersion.delete({
      where: { id: existing.id },
    });
    res.json({
      deleted: true,
      financialYearId: existing.financialYearId,
      versionNumber: existing.versionNumber,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to delete Trial Balance version.',
    });
  }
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

// Attach or pull Previous Year comparative balances onto an existing TrialBalanceVersion
app.post('/api/versions/:versionId/attach-prev-year', async (req, res) => {
  try {
    const { sourceFyId, rows } = req.body as {
      sourceFyId?: string;
      rows?: IncomingLedgerRow[];
    };

    const version = await prisma.trialBalanceVersion.findUnique({
      where: { id: req.params.versionId },
      include: {
        financialYear: true,
        ledgers: true,
      },
    });
    if (!version) {
      res.status(404).json({ error: 'TrialBalanceVersion not found.' });
      return;
    }

    type NormalizedPyEntry = {
      ledgerName: string;
      tallyGroup: string;
      pyMag: number;
      pyType: 'Dr' | 'Cr';
      mappedHead?: string;
      mappedSubHead?: string;
      confidence?: string;
    };

    const normalizedPy: NormalizedPyEntry[] = [];

    if (sourceFyId) {
      const sourceFy = await prisma.financialYear.findUnique({
        where: { id: sourceFyId },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
            include: { ledgers: true },
          },
        },
      });
      if (!sourceFy || !sourceFy.versions[0]) {
        res.status(400).json({
          error: 'No Trial Balance version found in the selected Previous Financial Year.',
        });
        return;
      }
      for (const l of sourceFy.versions[0].ledgers) {
        normalizedPy.push({
          ledgerName: l.ledgerName.trim(),
          tallyGroup: l.tallyGroup.trim(),
          pyMag: Math.abs(l.closingBalance || 0),
          pyType: l.closingType === 'Cr' ? 'Cr' : 'Dr',
          mappedHead: l.mappedHead,
          mappedSubHead: l.mappedSubHead,
          confidence: l.confidence,
        });
      }
    } else if (Array.isArray(rows) && rows.length > 0) {
      for (const r of rows) {
        normalizedPy.push({
          ledgerName: r.ledgerName.trim(),
          tallyGroup: (r.tallyGroup || '').trim(),
          pyMag: Math.abs(Number(r.closingBalance) || 0),
          pyType: r.closingType === 'Cr' ? 'Cr' : 'Dr',
        });
      }
    } else {
      res.status(400).json({
        error: 'Provide either sourceFyId or previous year ledger rows.',
      });
      return;
    }

    // Aggregate duplicates by normalized ledgerName just in case
    const pyByKey = new Map<
      string,
      {
        ledgerName: string;
        tallyGroup: string;
        signed: number;
        mappedHead?: string;
        mappedSubHead?: string;
        confidence?: string;
      }
    >();
    for (const p of normalizedPy) {
      const key = p.ledgerName.toLowerCase();
      const signed = p.pyType === 'Cr' ? -p.pyMag : p.pyMag;
      const existing = pyByKey.get(key);
      if (existing) {
        existing.signed += signed;
      } else {
        pyByKey.set(key, {
          ledgerName: p.ledgerName,
          tallyGroup: p.tallyGroup,
          signed,
          mappedHead: p.mappedHead,
          mappedSubHead: p.mappedSubHead,
          confidence: p.confidence,
        });
      }
    }

    const rules = await prisma.mappingRule.findMany({
      where: {
        OR: [{ clientId: version.financialYear.clientId }, { clientId: null }],
      },
    });
    const emptyPrevMap = new Map<string, LedgerEntry>();

    // Separate existing CY rows vs old PY-only placeholder rows
    const oldPlaceholderIds: string[] = [];
    const cyLedgers: LedgerEntry[] = [];
    for (const l of version.ledgers) {
      if (
        Math.abs(l.closingBalance) < 0.005 &&
        Math.abs(l.openingBalance) < 0.005 &&
        Math.abs(l.debit) < 0.005 &&
        Math.abs(l.credit) < 0.005
      ) {
        oldPlaceholderIds.push(l.id);
      } else {
        cyLedgers.push(l);
      }
    }

    const matchedKeys = new Set<string>();
    let matchedCount = 0;

    const pyOnlyToCreate: Array<{
      versionId: string;
      ledgerName: string;
      tallyGroup: string;
      openingBalance: number;
      debit: number;
      credit: number;
      closingBalance: number;
      closingType: string;
      prevYearClosing: number;
      prevYearType: string;
      mappedHead: string;
      mappedSubHead: string;
      confidence: string;
    }> = [];

    const cyUpdates = cyLedgers.map((l) => {
      const key = l.ledgerName.trim().toLowerCase();
      const match = pyByKey.get(key);
      if (match) {
        matchedKeys.add(key);
        matchedCount++;
        const pyMag = Math.abs(match.signed);
        const pyType: 'Dr' | 'Cr' = match.signed < 0 ? 'Cr' : 'Dr';
        return { id: l.id, prevYearClosing: pyMag, prevYearType: pyType };
      }
      return { id: l.id, prevYearClosing: 0, prevYearType: 'Dr' as const };
    });

    for (const [key, pyEntry] of pyByKey.entries()) {
      if (matchedKeys.has(key)) continue;
      const pyMag = Math.abs(pyEntry.signed);
      if (pyMag < 0.01) continue;
      const pyType: 'Dr' | 'Cr' = pyEntry.signed < 0 ? 'Cr' : 'Dr';

      const mapped =
        pyEntry.mappedHead && pyEntry.mappedSubHead && pyEntry.confidence !== 'Unmapped'
          ? {
              mappedHead: pyEntry.mappedHead,
              mappedSubHead: pyEntry.mappedSubHead,
              confidence: pyEntry.confidence || 'User-Mapped',
            }
          : classifyLedgerWithRules(
              pyEntry.ledgerName,
              pyEntry.tallyGroup,
              rules,
              emptyPrevMap
            );

      pyOnlyToCreate.push({
        versionId: version.id,
        ledgerName: pyEntry.ledgerName,
        tallyGroup: pyEntry.tallyGroup,
        openingBalance: 0,
        debit: 0,
        credit: 0,
        closingBalance: 0,
        closingType: 'Dr',
        prevYearClosing: pyMag,
        prevYearType: pyType,
        mappedHead: mapped.mappedHead,
        mappedSubHead: mapped.mappedSubHead,
        confidence: mapped.confidence,
      });
    }

    const updatedVersion = await prisma.$transaction(async (tx) => {
      if (oldPlaceholderIds.length > 0) {
        await tx.ledgerEntry.deleteMany({
          where: { id: { in: oldPlaceholderIds } },
        });
      }
      for (const u of cyUpdates) {
        await tx.ledgerEntry.update({
          where: { id: u.id },
          data: {
            prevYearClosing: u.prevYearClosing,
            prevYearType: u.prevYearType,
          },
        });
      }
      if (pyOnlyToCreate.length > 0) {
        await tx.ledgerEntry.createMany({ data: pyOnlyToCreate });
      }
      return tx.trialBalanceVersion.findUniqueOrThrow({
        where: { id: version.id },
        include: { ledgers: true },
      });
    });

    const prevVersion = await prisma.trialBalanceVersion.findFirst({
      where: {
        financialYearId: updatedVersion.financialYearId,
        versionNumber: { lt: updatedVersion.versionNumber },
      },
      orderBy: { versionNumber: 'desc' },
      include: { ledgers: true },
    });

    const diff = prevVersion
      ? computeVersionDiff(updatedVersion.ledgers, prevVersion.ledgers)
      : [];

    res.json({
      version: updatedVersion,
      prevVersionNumber: prevVersion?.versionNumber ?? null,
      diff,
      matchedCount,
      pyOnlyAddedCount: pyOnlyToCreate.length,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to attach previous year balances.',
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

    const prevVersion = await prisma.trialBalanceVersion.findFirst({
      where: {
        financialYearId: updatedVersion.financialYearId,
        versionNumber: { lt: updatedVersion.versionNumber },
      },
      orderBy: { versionNumber: 'desc' },
      include: { ledgers: true },
    });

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

// --- CONSOLIDATION (UP TO 25 UNITS PER FINANCIAL YEAR) ---
app.get('/api/financial-years/:fyId/consolidation', async (req, res) => {
  try {
    const [units, eliminations] = await Promise.all([
      prisma.consolidationUnit.findMany({
        where: { financialYearId: req.params.fyId },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.consolidationElimination.findMany({
        where: { financialYearId: req.params.fyId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    res.json({ units, eliminations });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load consolidation data.',
    });
  }
});

app.post('/api/financial-years/:fyId/consolidation/units', async (req, res) => {
  try {
    const { fyId } = req.params;
    const { unitName, unitCodeOrGstin, unitType, rows } = req.body as {
      unitName: string;
      unitCodeOrGstin?: string;
      unitType?: string;
      rows: IncomingLedgerRow[];
    };

    const trimmedName = (unitName ?? '').trim();
    if (!trimmedName) {
      res.status(400).json({ error: 'Unit / Branch Name is required.' });
      return;
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: 'At least one Trial Balance ledger row is required.' });
      return;
    }

    const fy = await prisma.financialYear.findUnique({
      where: { id: fyId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: { ledgers: true },
        },
        consolidationUnits: {
          select: { id: true, unitName: true },
        },
      },
    });

    if (!fy) {
      res.status(404).json({ error: 'FinancialYear not found.' });
      return;
    }

    const existingUnit = fy.consolidationUnits.find(
      (u) => u.unitName.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (!existingUnit && fy.consolidationUnits.length >= 25) {
      res.status(400).json({
        error: 'Consolidation limit reached: maximum 25 units allowed per Financial Year.',
      });
      return;
    }

    const rules = await prisma.mappingRule.findMany({
      where: { OR: [{ clientId: fy.clientId }, { clientId: null }] },
    });

    const prevMap = new Map<string, LedgerEntry>();
    if (fy.versions[0]) {
      for (const l of fy.versions[0].ledgers) {
        prevMap.set(l.ledgerName.trim().toLowerCase(), l);
      }
    }

    let totalDebit = 0;
    let totalCredit = 0;
    const classifiedLedgers = rows.map((row, idx) => {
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
        id: `cu-${Date.now()}-${idx}`,
        versionId: 'consolidation',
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

    const unitTypeClean =
      unitType === 'Head Office' || unitType === 'Subsidiary' ? unitType : 'Branch';
    const ledgersJson = JSON.stringify(classifiedLedgers);

    const saved = existingUnit
      ? await prisma.consolidationUnit.update({
          where: { id: existingUnit.id },
          data: {
            unitName: trimmedName,
            unitCodeOrGstin: (unitCodeOrGstin ?? '').trim().toUpperCase(),
            unitType: unitTypeClean,
            ledgersJson,
            totalDebit,
            totalCredit,
          },
        })
      : await prisma.consolidationUnit.create({
          data: {
            financialYearId: fyId,
            unitName: trimmedName,
            unitCodeOrGstin: (unitCodeOrGstin ?? '').trim().toUpperCase(),
            unitType: unitTypeClean,
            ledgersJson,
            totalDebit,
            totalCredit,
          },
        });

    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to save consolidation unit.',
    });
  }
});

app.patch('/api/consolidation/units/:unitId/map', async (req, res) => {
  try {
    const { ledgerId, mappedHead, mappedSubHead, saveRuleScope } = req.body as {
      ledgerId: string;
      mappedHead: string;
      mappedSubHead: string;
      saveRuleScope?: 'client' | 'global' | 'none';
    };

    const unit = await prisma.consolidationUnit.findUnique({
      where: { id: req.params.unitId },
      include: { financialYear: true },
    });
    if (!unit) {
      res.status(404).json({ error: 'ConsolidationUnit not found.' });
      return;
    }

    const parsed = JSON.parse(unit.ledgersJson || '[]') as Array<{
      id: string;
      ledgerName: string;
      mappedHead: string;
      mappedSubHead: string;
      confidence: string;
    }>;

    const target = parsed.find((l) => l.id === ledgerId);
    if (!target) {
      res.status(404).json({ error: 'Ledger not found in ConsolidationUnit.' });
      return;
    }

    const isClearing = !mappedHead || !mappedSubHead;
    target.mappedHead = mappedHead || '';
    target.mappedSubHead = mappedSubHead || '';
    target.confidence = isClearing ? 'Unmapped' : 'User-Mapped';

    const updatedUnit = await prisma.consolidationUnit.update({
      where: { id: unit.id },
      data: { ledgersJson: JSON.stringify(parsed) },
    });

    if (!isClearing && saveRuleScope && saveRuleScope !== 'none') {
      const clientId =
        saveRuleScope === 'global' ? null : unit.financialYear.clientId;
      const matchPattern = target.ledgerName.trim().toLowerCase();
      const existingRule = await prisma.mappingRule.findFirst({
        where: { clientId, matchPattern },
      });
      if (existingRule) {
        await prisma.mappingRule.update({
          where: { id: existingRule.id },
          data: {
            targetHead: mappedHead,
            targetSubHead: mappedSubHead,
            priority: clientId ? 120 : 95,
          },
        });
      } else {
        await prisma.mappingRule.create({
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

    res.json(updatedUnit);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to map unit ledger.',
    });
  }
});

app.delete('/api/consolidation/units/:unitId', async (req, res) => {
  try {
    const { unitId } = req.params;
    await prisma.$transaction([
      prisma.consolidationElimination.deleteMany({
        where: {
          OR: [{ debitUnitId: unitId }, { creditUnitId: unitId }],
        },
      }),
      prisma.consolidationUnit.delete({ where: { id: unitId } }),
    ]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to delete consolidation unit.',
    });
  }
});

app.post('/api/financial-years/:fyId/consolidation/eliminations', async (req, res) => {
  try {
    const { fyId } = req.params;
    const {
      description,
      debitUnitId,
      debitLedgerName,
      creditUnitId,
      creditLedgerName,
      amount,
      eliminationType,
    } = req.body as {
      description: string;
      debitUnitId: string;
      debitLedgerName: string;
      creditUnitId: string;
      creditLedgerName: string;
      amount: number;
      eliminationType?: string;
    };

    const mag = Math.abs(Number(amount) || 0);
    if (!description?.trim() || !debitUnitId || !creditUnitId || !debitLedgerName?.trim() || !creditLedgerName?.trim()) {
      res.status(400).json({
        error: 'Description, both units, and both ledger names are required.',
      });
      return;
    }
    if (mag <= 0) {
      res.status(400).json({ error: 'Elimination amount must be greater than zero.' });
      return;
    }

    const validTypes = [
      'Inter-Branch Control',
      'Inter-Company Loan',
      'Inter-Unit Sales/Purchases',
      'Other',
    ];
    const cleanType = validTypes.includes(eliminationType || '')
      ? (eliminationType as string)
      : 'Inter-Branch Control';

    const created = await prisma.consolidationElimination.create({
      data: {
        financialYearId: fyId,
        description: description.trim(),
        debitUnitId,
        debitLedgerName: debitLedgerName.trim(),
        creditUnitId,
        creditLedgerName: creditLedgerName.trim(),
        amount: mag,
        eliminationType: cleanType,
      },
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to add elimination entry.',
    });
  }
});

app.delete('/api/consolidation/eliminations/:id', async (req, res) => {
  try {
    await prisma.consolidationElimination.delete({
      where: { id: req.params.id },
    });
    res.json({ deleted: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to delete elimination.',
    });
  }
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
