import { PrismaClient } from '@prisma/client';
import { INDIAN_TALLY_MAPPING_DICTIONARY } from '../src/data/mappingDictionary';

/**
 * Seeds global Indian Tally MappingRule entries into SQLite if none exist yet.
 * These are deterministic accounting classification rules (not sample client data).
 */
export async function ensureGlobalMappingRules(prisma: PrismaClient): Promise<void> {
  const existingCount = await prisma.mappingRule.count({
    where: { clientId: null },
  });
  if (existingCount > 0) return;

  const rulesData: {
    clientId: null;
    matchPattern: string;
    tallyGroupPattern: string;
    targetHead: string;
    targetSubHead: string;
    priority: number;
  }[] = [];

  for (const rule of INDIAN_TALLY_MAPPING_DICTIONARY) {
    for (const kw of rule.keywords) {
      rulesData.push({
        clientId: null,
        matchPattern: rule.target === 'group' ? '' : kw,
        tallyGroupPattern: rule.target === 'ledger' ? '' : kw,
        targetHead: rule.head,
        targetSubHead: rule.subHead,
        priority: rule.priority ?? 50,
      });
    }
  }

  await prisma.mappingRule.createMany({ data: rulesData });
}
