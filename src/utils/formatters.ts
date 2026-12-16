import { RoundingUnit } from '../types/accounting';

export function getDivisor(unit: RoundingUnit): number {
  switch (unit) {
    case 'Hundreds':
      return 100;
    case 'Thousands':
      return 1000;
    case 'Lakhs':
      return 100000;
    case 'Crores':
      return 10000000;
    case 'Actuals (₹)':
    default:
      return 1;
  }
}

export function getUnitLabel(unit: RoundingUnit): string {
  switch (unit) {
    case 'Hundreds':
      return '(₹ in Hundreds)';
    case 'Thousands':
      return '(₹ in Thousands)';
    case 'Lakhs':
      return '(₹ in Lakhs)';
    case 'Crores':
      return '(₹ in Crores)';
    case 'Actuals (₹)':
    default:
      return '(Amount in ₹)';
  }
}

/**
 * Formats a number in Indian numbering system (12,34,567).
 * Uses parentheses for negative figures in financial statements.
 */
export function formatStatementAmount(
  amount: number,
  unit: RoundingUnit,
  showZeroAsDash = false
): string {
  const divisor = getDivisor(unit);
  const scaled = amount / divisor;

  if (Math.abs(scaled) < 0.005) {
    return showZeroAsDash ? '—' : unit === 'Actuals (₹)' ? '0' : '0.00';
  }

  const isNeg = scaled < 0;
  const absVal = Math.abs(scaled);
  const decimals = unit === 'Actuals (₹)' ? (Math.abs(absVal - Math.round(absVal)) > 0.001 ? 2 : 0) : 2;

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absVal);

  return isNeg ? `(${formatted})` : formatted;
}

/**
 * Formats a signed Trial Balance amount (+ = Dr, - = Cr) in actual INR.
 */
export function formatTBAmount(signedAmount: number): { text: string; side: 'Dr' | 'Cr' | '' } {
  if (Math.abs(signedAmount) < 0.01) {
    return { text: '0', side: '' };
  }
  const absVal = Math.abs(signedAmount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(absVal);
  return {
    text: formatted,
    side: signedAmount > 0 ? 'Dr' : 'Cr',
  };
}

export function formatRawINR(amount: number): string {
  const isNeg = amount < 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
  return isNeg ? `-₹${formatted}` : `₹${formatted}`;
}
