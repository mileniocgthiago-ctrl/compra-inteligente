const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const num = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

export const money = (n: number) => brl.format(Number.isFinite(n) ? n : 0);
export const qtyFmt = (n: number) => num.format(n);
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Converte número no formato brasileiro ("1.721,85", "2,415", "17.49") em number. */
export function parseBR(s: string | number | null | undefined): number {
  if (typeof s === 'number') return s;
  if (!s) return 0;
  let t = String(s).trim().replace(/[R$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}

export function todayISO(d = new Date()): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export const cycleOf = (isoDate: string) => isoDate.slice(0, 7);

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function cycleLabel(cycle: string): string {
  const [y, m] = cycle.split('-');
  return `${MONTHS[Number(m) - 1]}/${y}`;
}

export function dateBR(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
