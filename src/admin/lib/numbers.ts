// Numbers the way they are typed in Dutch: a comma for decimals, a dot for
// thousands. A dot as decimal sign is understood too, because some phone
// keypads offer nothing else.

export interface NumberRule {
  /** Digits allowed behind the comma. */
  decimals?: number;
  min?: number;
  max?: number;
}

export type NumberReading = { value: number; error: null } | { value: null; error: string };

const DEFAULT_MAX = 999_999;
const GROUPED = /^\d{1,3}(\.\d{3})+$/;

/** Plain digits with a dot as decimal sign, or null when it is not a number. */
function normalise(text: string, decimals: number): string | null {
  const raw = text.replace(/[\s€]/g, '');
  const sign = raw.startsWith('-') ? '-' : '';
  const body = raw.slice(sign.length);

  if (body.includes(',')) {
    const [whole, ...rest] = body.split(',');
    if (rest.length !== 1 || !/^\d*$/.test(rest[0])) return null;
    if (!/^\d*$/.test(whole) && !GROUPED.test(whole)) return null;
    if (!whole && !rest[0]) return null;
    return `${sign}${whole.replace(/\./g, '') || '0'}.${rest[0] || '0'}`;
  }
  // "1.250" is twelve hundred and fifty, except where three decimals are normal.
  if (GROUPED.test(body) && !body.startsWith('0') && (decimals < 3 || body.indexOf('.') !== body.lastIndexOf('.'))) {
    return sign + body.replace(/\./g, '');
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(body) ? sign + body : null;
}

export function readNumber(text: string, { decimals = 0, min = 0, max = DEFAULT_MAX }: NumberRule = {}): NumberReading {
  const fail = (error: string): NumberReading => ({ value: null, error });
  if (!text.trim()) return fail('Vul een getal in.');

  const plain = normalise(text, decimals);
  if (plain === null) return fail(`Dit is geen getal. Vul bijvoorbeeld ${decimals ? '2,5' : '25'} in.`);

  const behind = (plain.split('.')[1] ?? '').replace(/0+$/, '').length;
  if (behind > decimals) {
    return fail(decimals ? `Gebruik hooguit ${decimals} cijfers achter de komma.` : 'Vul een heel getal in.');
  }
  const value = Number(plain);
  if (value < min) return fail(`Vul ${formatNumber(min)} of meer in.`);
  if (value > max) return fail(`Vul ${formatNumber(max)} of minder in.`);
  return { value, error: null };
}

/** For a field: "8,50" for money, "1,5" for the rest, and no thousands dots. */
export function numberText(value: number | null, money = false): string {
  if (value === null || !Number.isFinite(value)) return '';
  const text = money && !Number.isInteger(value) ? value.toFixed(2) : String(value);
  return text.replace('.', ',');
}

const NL_NUMBER = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 3 });

/** For reading: "1.250,5". */
export function formatNumber(value: number): string {
  return NL_NUMBER.format(value);
}
