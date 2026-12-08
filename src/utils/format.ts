const UNITS = ['', 'k', 'M', 'Md', 'Bn', 'Bd'];

/** 1234 → « 1,23 k », 2500000 → « 2,50 M ». */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  if (Math.abs(n) < 1000) return n < 10 && n % 1 !== 0 ? n.toFixed(1).replace('.', ',') : Math.floor(n).toString();
  let i = 0;
  while (Math.abs(n) >= 1000 && i < UNITS.length - 1) {
    n /= 1000;
    i++;
  }
  return `${n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0).replace('.', ',')} ${UNITS[i]}`;
}
