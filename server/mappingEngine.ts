import { LedgerEntry, MappingRule } from '@prisma/client';

export interface IncomingLedgerRow {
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

export interface VersionDiffRow {
  ledgerName: string;
  tallyGroup: string;
  prevClosingSigned: number;
  latestClosingSigned: number;
  varianceSigned: number;
  status: 'Modified' | 'New' | 'Removed' | 'Unchanged';
  mappedHead: string;
  mappedSubHead: string;
  confidence: string;
}

const AMBIGUOUS_PATTERNS = ['suspense', 'diwali gift', 'unclassified', 'pending'];

function matchesTokenPattern(text: string, pattern: string): boolean {
  if (!text || !pattern) return false;
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^a-z0-9-])${escaped}(?:$|[^a-z0-9-])`, 'i');
  return re.test(text);
}

export function classifyLedgerWithRules(
  ledgerName: string,
  tallyGroup: string,
  rules: MappingRule[],
  prevMap: Map<string, LedgerEntry>
): {
  mappedHead: string;
  mappedSubHead: string;
  confidence: 'Auto-Mapped' | 'User-Mapped' | 'Unmapped';
} {
  const key = ledgerName.trim().toLowerCase();

  // 1. Preserve existing mapping from previous version of the same FY
  const prev = prevMap.get(key);
  if (prev && prev.mappedHead && prev.mappedSubHead && prev.confidence !== 'Unmapped') {
    return {
      mappedHead: prev.mappedHead,
      mappedSubHead: prev.mappedSubHead,
      confidence: prev.confidence === 'User-Mapped' ? 'User-Mapped' : 'Auto-Mapped',
    };
  }

  const normLedger = ledgerName.trim().toLowerCase();
  const normGroup = tallyGroup.trim().toLowerCase();

  // Client-specific rules override ambiguous pattern protection
  const clientRules = rules
    .filter((r) => r.clientId !== null)
    .sort((a, b) => b.priority - a.priority);

  for (const r of clientRules) {
    const mp = r.matchPattern.trim().toLowerCase();
    const gp = r.tallyGroupPattern.trim().toLowerCase();
    if (mp && (normLedger === mp || matchesTokenPattern(normLedger, mp))) {
      return {
        mappedHead: r.targetHead,
        mappedSubHead: r.targetSubHead,
        confidence: 'User-Mapped',
      };
    }
    if (gp && normGroup && matchesTokenPattern(normGroup, gp)) {
      return {
        mappedHead: r.targetHead,
        mappedSubHead: r.targetSubHead,
        confidence: 'User-Mapped',
      };
    }
  }

  // Keep intentionally ambiguous patterns unmapped unless a client rule overrides them
  if (AMBIGUOUS_PATTERNS.some((pat) => normLedger.includes(pat) || normGroup.includes(pat))) {
    return { mappedHead: '', mappedSubHead: '', confidence: 'Unmapped' };
  }

  // Global rules sorted by priority
  const globalRules = rules
    .filter((r) => r.clientId === null)
    .sort((a, b) => b.priority - a.priority);

  for (const r of globalRules) {
    const mp = r.matchPattern.trim().toLowerCase();
    const gp = r.tallyGroupPattern.trim().toLowerCase();
    if (gp && normGroup && matchesTokenPattern(normGroup, gp)) {
      return {
        mappedHead: r.targetHead,
        mappedSubHead: r.targetSubHead,
        confidence: 'Auto-Mapped',
      };
    }
    if (mp && matchesTokenPattern(normLedger, mp)) {
      return {
        mappedHead: r.targetHead,
        mappedSubHead: r.targetSubHead,
        confidence: 'Auto-Mapped',
      };
    }
  }

  return { mappedHead: '', mappedSubHead: '', confidence: 'Unmapped' };
}

export function toSignedAmount(magnitude: number, type: string): number {
  const abs = Math.abs(magnitude || 0);
  return type === 'Cr' ? -abs : abs;
}

export function computeVersionDiff(
  latestLedgers: LedgerEntry[],
  prevLedgers: LedgerEntry[]
): VersionDiffRow[] {
  if (!prevLedgers.length) return [];

  const prevByKey = new Map<string, LedgerEntry>();
  for (const p of prevLedgers) {
    prevByKey.set(p.ledgerName.trim().toLowerCase(), p);
  }

  const seenKeys = new Set<string>();
  const diffs: VersionDiffRow[] = [];

  for (const cur of latestLedgers) {
    const key = cur.ledgerName.trim().toLowerCase();
    seenKeys.add(key);
    const prev = prevByKey.get(key);
    const latestSigned = toSignedAmount(cur.closingBalance, cur.closingType);
    const prevSigned = prev
      ? toSignedAmount(prev.closingBalance, prev.closingType)
      : 0;
    const varianceSigned = latestSigned - prevSigned;

    let status: VersionDiffRow['status'] = 'Unchanged';
    if (!prev) {
      status = 'New';
    } else if (Math.abs(varianceSigned) >= 0.01) {
      status = 'Modified';
    }

    diffs.push({
      ledgerName: cur.ledgerName,
      tallyGroup: cur.tallyGroup,
      prevClosingSigned: prevSigned,
      latestClosingSigned: latestSigned,
      varianceSigned,
      status,
      mappedHead: cur.mappedHead,
      mappedSubHead: cur.mappedSubHead,
      confidence: cur.confidence,
    });
  }

  for (const prev of prevLedgers) {
    const key = prev.ledgerName.trim().toLowerCase();
    if (!seenKeys.has(key)) {
      const prevSigned = toSignedAmount(prev.closingBalance, prev.closingType);
      diffs.push({
        ledgerName: prev.ledgerName,
        tallyGroup: prev.tallyGroup,
        prevClosingSigned: prevSigned,
        latestClosingSigned: 0,
        varianceSigned: -prevSigned,
        status: 'Removed',
        mappedHead: prev.mappedHead,
        mappedSubHead: prev.mappedSubHead,
        confidence: prev.confidence,
      });
    }
  }

  return diffs;
}
