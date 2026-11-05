// Zahlen und Zeiten für Charts (de-AT). Stellen nach Größe: DAX ohne, Aktien mit 2, Wechselkurse mit 4.

const TZ = 'Europe/Vienna';

export function decimalsFor(n: number): number {
  const a = Math.abs(n);
  if (a >= 1000) return 0;
  if (a >= 10) return 2;
  return 4;
}

export function fmtNumber(n: number, decimals = decimalsFor(n)): string {
  return new Intl.NumberFormat('de-AT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
}

export function fmtPercent(n: number): string {
  return `${n > 0 ? '+' : ''}${new Intl.NumberFormat('de-AT', { maximumFractionDigits: 2, minimumFractionDigits: 1 }).format(n)} %`;
}

/** Währung als Zeichen, wo es eines gibt */
export function unitLabel(unit: string | undefined | null): string {
  if (!unit) return '';
  return { EUR: '€', USD: '$', GBP: '£', CHF: 'CHF' }[unit] ?? unit;
}

const ISO = /^\d{4}-\d{2}-\d{2}/;

/** Beschriftung der x-Achse. Zeitspanne bestimmt das Format; Text ohne Datum bleibt, wie er ist. */
export function axisLabel(t: string, spanDays: number): string {
  if (!ISO.test(t)) return t;
  const d = new Date(t);
  if (spanDays <= 2) return new Intl.DateTimeFormat('de-AT', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d);
  if (spanDays > 400) return new Intl.DateTimeFormat('de-AT', { timeZone: TZ, month: 'short', year: '2-digit' }).format(d);
  return new Intl.DateTimeFormat('de-AT', { timeZone: TZ, day: 'numeric', month: 'short' }).format(d);
}

/** Beschriftung im Tooltip */
export function pointLabel(t: string, spanDays: number): string {
  if (!ISO.test(t)) return t;
  const d = new Date(t);
  const opts: Intl.DateTimeFormatOptions =
    spanDays <= 2
      ? { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit' }
      : { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
  return new Intl.DateTimeFormat('de-AT', opts).format(d);
}

export function spanDays(first: string | undefined, last: string | undefined): number {
  if (!first || !last || !ISO.test(first) || !ISO.test(last)) return 30;
  return (Date.parse(last) - Date.parse(first)) / 86_400_000;
}
