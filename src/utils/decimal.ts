// Decimal arithmetic and formatting for money, prices and quantities.
// Values are stored as canonical decimal strings and calculated with big.js
// (arbitrary-precision base-10), never with JavaScript floating-point numbers.
import Big from 'big.js'

Big.DP = 20
Big.RM = Big.roundHalfUp
Big.NE = -30
Big.PE = 40

export { Big }
export const ZERO = new Big(0)

/** Big from a stored decimal string ('' and invalid values count as 0). */
export function D(v: string | number | Big | null | undefined): Big {
  if (v instanceof Big) return v
  if (v === null || v === undefined || v === '') return ZERO
  try {
    return new Big(v)
  } catch {
    return ZERO
  }
}

/** True when the string is a canonical decimal as stored by the app. */
export function isDec(v: unknown, allowNegative = false): v is string {
  return typeof v === 'string' && (allowNegative ? /^-?\d{1,18}(\.\d{1,12})?$/ : /^\d{1,18}(\.\d{1,12})?$/).test(v)
}

/** Canonical string for storage: no exponent, no trailing zeros. */
export function toDec(b: Big): string {
  const s = b.toFixed()
  if (!s.includes('.')) return s === '-0' ? '0' : s
  const t = s.replace(/0+$/, '').replace(/\.$/, '')
  return t === '-0' ? '0' : t
}

/**
 * Parse what a person typed into a canonical decimal string, or null.
 * Accepts "1500000", "1.500.000", "1,500,000", "1.234,56", "1,234.56", "0,5", "0.00012".
 * When both separators appear, the last one is the decimal mark. A single comma is
 * a decimal mark. Several dots (or commas) with groups of three are thousands separators.
 */
export function parseDec(raw: string, opts: { allowNegative?: boolean; maxDp?: number; style?: NumberStyle } = {}): string | null {
  let s = raw.trim().replace(/[\s_']/g, '')
  if (!s) return null
  let neg = false
  if (s.startsWith('-')) {
    if (!opts.allowNegative) return null
    neg = true
    s = s.slice(1)
  }
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null
  const dots = (s.match(/\./g) ?? []).length
  const commas = (s.match(/,/g) ?? []).length
  let intPart = s
  let frac = ''
  if (dots && commas) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ','
    const grp = dec === '.' ? ',' : '.'
    const i = s.lastIndexOf(dec)
    intPart = s.slice(0, i)
    frac = s.slice(i + 1)
    if (intPart.includes(dec) || !validGroups(intPart, grp)) return null
    intPart = intPart.split(grp).join('')
  } else if (dots > 1 || commas > 1) {
    const grp = dots > 1 ? '.' : ','
    if (!validGroups(s, grp)) return null
    intPart = s.split(grp).join('')
  } else if (dots === 1 || commas === 1) {
    const sep = dots ? '.' : ','
    const [a, b] = s.split(sep)
    // One separator followed by exactly three digits ("1.500" in Indonesian style,
    // "1,500" in English style) is a thousands group; otherwise it is the decimal mark.
    const thousandsSep = (opts.style ?? style) === 'id' ? '.' : ','
    if (sep === thousandsSep && b.length === 3 && /^[1-9]\d{0,2}$/.test(a)) intPart = a + b
    else {
      intPart = a
      frac = b
    }
  }
  if (frac && !/^\d+$/.test(frac)) return null
  if (!intPart) intPart = '0'
  if (!/^\d+$/.test(intPart)) return null
  intPart = intPart.replace(/^0+(?=\d)/, '')
  if (intPart.length > 18) return null
  const maxDp = opts.maxDp ?? 12
  if (frac.length > maxDp) return null
  const out = toDec(new Big(`${neg ? '-' : ''}${intPart}${frac ? '.' + frac : ''}`))
  return out
}

function validGroups(s: string, grp: string) {
  const parts = s.split(grp)
  if (!parts[0] || parts[0].length > 3) return false
  return parts.slice(1).every((p) => p.length === 3)
}

// ---------- formatting ----------

export type NumberStyle = 'id' | 'en'
let style: NumberStyle = 'en'
export function setNumberStyle(s: NumberStyle) {
  style = s
}
export const getNumberStyle = () => style

const SYMBOLS: Record<string, string> = { IDR: 'Rp', USD: '$', EUR: '€', SGD: 'S$', GBP: '£', JPY: '¥', AUD: 'A$', MYR: 'RM' }
const ZERO_DP = new Set(['IDR', 'JPY', 'KRW', 'VND'])

export const currencyDp = (c: string) => (ZERO_DP.has(c) ? 0 : 2)
export const currencySymbol = (c: string) => SYMBOLS[c] ?? ''
export const isMoneyCode = (c: string) => /^[A-Z]{3}$/.test(c)

/** Group digits of a fixed-point string using the active number style. */
function group(fixed: string): string {
  const neg = fixed.startsWith('-')
  const body = neg ? fixed.slice(1) : fixed
  const [i, f] = body.split('.')
  const sepT = style === 'id' ? '.' : ','
  const sepD = style === 'id' ? ',' : '.'
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, sepT)
  return (neg ? '-' : '') + int + (f ? sepD + f : '')
}

/** Plain number with exactly `dp` decimals, or between minDp and maxDp with trailing zeros trimmed. */
export function fmtNum(v: string | Big, maxDp = 2, minDp = 0): string {
  const b = D(v)
  let s = b.round(maxDp, Big.roundHalfUp).toFixed(maxDp)
  if (maxDp > minDp && s.includes('.')) {
    let [i, f] = s.split('.')
    f = f.replace(/0+$/, '')
    if (f.length < minDp) f = f.padEnd(minDp, '0')
    s = f ? `${i}.${f}` : i
  }
  if (/^-0(\.0+)?$/.test(s)) s = s.slice(1)
  return group(s)
}

/** Money amount: "Rp1.500.000", "$1,234.50", "12.5 CHF". */
export function fmtMoney(v: string | Big, currency: string, opts: { signed?: boolean; dp?: number; compact?: boolean } = {}): string {
  const b = D(v)
  const dp = opts.dp ?? currencyDp(currency)
  const abs = b.abs()
  let num: string
  if (opts.compact && abs.gte(1_000_000)) num = compact(abs)
  else num = fmtNum(abs, dp, dp)
  const sign = b.lt(0) ? '−' : opts.signed && b.gt(0) ? '+' : ''
  const sym = currencySymbol(currency)
  if (sym) return `${sign}${sym}${num}`
  return `${sign}${num} ${currency}`
}

function compact(abs: Big): string {
  const units: [number, string, string][] = style === 'id'
    ? [[1e12, 'T', ' T'], [1e9, 'M', ' M'], [1e6, 'jt', ' jt']]
    : [[1e12, 'T', 'T'], [1e9, 'B', 'B'], [1e6, 'M', 'M']]
  for (const [n, , label] of units) if (abs.gte(n)) return fmtNum(abs.div(n), 2) + label
  return fmtNum(abs, 0)
}

/** Price per unit: at least the currency's decimals, up to 8 when needed. */
export function fmtPrice(v: string | Big, currency: string): string {
  const dp = currencyDp(currency)
  const sym = currencySymbol(currency)
  const n = fmtNum(D(v).abs(), 8, dp)
  const sign = D(v).lt(0) ? '−' : ''
  return sym ? `${sign}${sym}${n}` : `${sign}${n} ${currency}`
}

/** Quantity with up to 8 decimals, trailing zeros trimmed. */
export const fmtQty = (v: string | Big) => fmtNum(v, 8, 0)

/** Percentage from a ratio (0.2 -> "20.00%"); signed adds "+". */
export function fmtPct(ratio: Big | null, opts: { signed?: boolean; dp?: number } = {}): string {
  if (ratio === null) return '—'
  const p = ratio.times(100)
  const sign = p.lt(0) ? '−' : opts.signed && p.gt(0) ? '+' : ''
  return `${sign}${fmtNum(p.abs(), opts.dp ?? 2, opts.dp ?? 2)}%`
}

/** Editable text for a stored decimal, in the active style without grouping. */
export function decToInput(v: string): string {
  if (!v) return ''
  return style === 'id' ? v.replace('.', ',') : v
}

/** Number for charts only (never for stored values or totals). */
export const toChartNumber = (v: Big) => Number(v.toFixed(6))
