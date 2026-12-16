import { PrismaClient } from '@prisma/client';
import { INDIAN_TALLY_MAPPING_DICTIONARY } from '../src/data/mappingDictionary';

/**
 * Seeds global Indian Tally MappingRule entries into SQLite if none exist yet.
 * These are deterministic accounting classification rules (not sample client data).
 */
export async function ensureGlobalMappingRules(prisma: PrismaClient): Promise<void> {
  const existingGlobal = await prisma.mappingRule.findMany({
    where: { clientId: null },
  });
  const byKey = new Map<string, (typeof existingGlobal)[number]>();
  for (const r of existingGlobal) {
    byKey.set(`${r.matchPattern}|${r.tallyGroupPattern}`, r);
  }

  const toCreate: {
    clientId: null;
    matchPattern: string;
    tallyGroupPattern: string;
    targetHead: string;
    targetSubHead: string;
    priority: number;
  }[] = [];

  for (const rule of INDIAN_TALLY_MAPPING_DICTIONARY) {
    const priority = rule.priority ?? 50;
    for (const kw of rule.keywords) {
      const mp = rule.target === 'group' ? '' : kw;
      const gp = rule.target === 'ledger' ? '' : kw;
      const key = `${mp}|${gp}`;
      const existing = byKey.get(key);
      if (!existing) {
        toCreate.push({
          clientId: null,
          matchPattern: mp,
          tallyGroupPattern: gp,
          targetHead: rule.head,
          targetSubHead: rule.subHead,
          priority,
        });
      } else if (
        existing.priority !== priority ||
        existing.targetHead !== rule.head ||
        existing.targetSubHead !== rule.subHead
      ) {
        await prisma.mappingRule.update({
          where: { id: existing.id },
          data: {
            targetHead: rule.head,
            targetSubHead: rule.subHead,
            priority,
          },
        });
      }
    }
  }

  if (toCreate.length > 0) {
    await prisma.mappingRule.createMany({ data: toCreate });
  }
}
