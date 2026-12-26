import Decimal from 'decimal.js';

const shareFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatShares(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '0';
  return shareFormatter.format(Math.trunc(value));
}

export function formatINR(value: number | Decimal | null | undefined, showDecimals = false): string {
  if (value === null || value === undefined) return '₹0';
  const num = value instanceof Decimal ? value.toNumber() : value;
  if (!Number.isFinite(num)) return '₹0';

  if (showDecimals || (num % 1 !== 0 && Math.abs(num) < 1e12)) {
    return inrPreciseFormatter.format(num);
  }
  return inrWholeFormatter.format(num);
}

export function formatINRCompact(value: number | Decimal | null | undefined): string {
  if (value === null || value === undefined) return '₹0';
  const num = value instanceof Decimal ? value.toNumber() : value;
  if (!Number.isFinite(num)) return '₹0';

  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1e7) {
    const cr = new Decimal(abs).div(1e7);
    const formatted = cr.mod(1).isZero() ? cr.toFixed(0) : cr.toDecimalPlaces(2).toString();
    return `${sign}₹${formatted} Cr`;
  }
  if (abs >= 1e5) {
    const lk = new Decimal(abs).div(1e5);
    const formatted = lk.mod(1).isZero() ? lk.toFixed(0) : lk.toDecimalPlaces(2).toString();
    return `${sign}₹${formatted} L`;
  }
  return formatINR(num);
}

export function formatPercent(value: number | Decimal | null | undefined, decimals = 2): string {
  if (value === null || value === undefined) return (0).toFixed(decimals) + '%';
  const dec = value instanceof Decimal ? value : new Decimal(Number.isFinite(value) ? value : 0);
  if (!dec.isFinite()) return (0).toFixed(decimals) + '%';
  return `${dec.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toFixed(decimals)}%`;
}

export function formatNumber(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '0';
  return shareFormatter.format(value);
}

export function safeNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  if (cleaned === '') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}
