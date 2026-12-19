// Small building blocks for financial values. Gains and losses always carry a
// sign and an arrow as well as colour, so colour is never the only signal.
import { ArrowDownRight, ArrowUpRight, Clock, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { CATEGORY_COLOR, CATEGORY_LABEL, COMMON_CURRENCIES } from '../constants/labels'
import { cleanCurrency } from '../database/prefs'
import { usePrefs } from '../services/store'
import type { AssetCategory } from '../types/models'
import { daysBetween, fmtDate, todayISO, dayOf } from '../utils/date'
import { Big, D, fmtMoney, fmtPct, getNumberStyle, parseDec } from '../utils/decimal'
import { cx } from '../utils/util'
import { NumberInput, Select } from './ui'

/** Money amount that respects the "hide values" privacy setting. */
export function Money({ v, cur, signed, compact, className }: { v: Big | string; cur: string; signed?: boolean; compact?: boolean; className?: string }) {
  const { hideValues } = usePrefs()
  if (hideValues) return <span className={cx('num', className)} aria-label="Hidden value">••••••</span>
  return <span className={cx('num whitespace-nowrap', className)}>{fmtMoney(v, cur, { signed, compact })}</span>
}

export function toneOf(v: Big | null) {
  if (!v || v.eq(0)) return 'text-muted'
  return v.gt(0) ? 'text-good' : 'text-danger'
}

/** Profit or loss with arrow, sign and optional percentage. */
export function PnL({ v, cur, pct, className, size = 14 }: { v: Big; cur: string; pct?: Big | null; className?: string; size?: number }) {
  const { hideValues } = usePrefs()
  const Icon = v.gt(0) ? ArrowUpRight : v.lt(0) ? ArrowDownRight : Minus
  const word = v.gt(0) ? 'gain' : v.lt(0) ? 'loss' : 'no change'
  return (
    <span className={cx('num inline-flex items-center gap-0.5 whitespace-nowrap font-medium', toneOf(v), className)}>
      <Icon size={size} aria-hidden="true" />
      <span className="sr-only">{word} </span>
      {hideValues ? '••••' : fmtMoney(v, cur, { signed: true })}
      {pct !== undefined && pct !== null && <span className="ml-1 opacity-90">({fmtPct(pct, { signed: true })})</span>}
    </span>
  )
}

export function Pct({ v, className }: { v: Big | null; className?: string }) {
  const Icon = !v || v.eq(0) ? Minus : v.gt(0) ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cx('num inline-flex items-center gap-0.5 font-medium', toneOf(v), className)}>
      <Icon size={14} aria-hidden="true" />
      {fmtPct(v, { signed: true })}
    </span>
  )
}

export function CategoryDot({ c, size = 10 }: { c: AssetCategory; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, background: `var(--cat-${c})` }}
    />
  )
}

/** CSS variables for category colours, light and dark. */
export function CategoryColorVars() {
  const light = Object.entries(CATEGORY_COLOR).map(([k, v]) => `--cat-${k}:${v.light};`).join('')
  const dark = Object.entries(CATEGORY_COLOR).map(([k, v]) => `--cat-${k}:${v.dark};`).join('')
  return <style>{`:root{${light}} .dark{${dark}}`}</style>
}

export function CategoryTag({ c }: { c: AssetCategory }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <CategoryDot c={c} size={8} />
      {CATEGORY_LABEL[c]}
    </span>
  )
}

/** "Price updated 3 days ago" label; warns when the price is old. */
export function PriceAge({ at, className }: { at: string; className?: string }) {
  if (!at) return <span className={cx('inline-flex items-center gap-1 text-xs text-warn', className)}><Clock size={12} aria-hidden="true" /> No price entered</span>
  const days = daysBetween(dayOf(at), todayISO())
  const text = days <= 0 ? 'Price updated today' : days === 1 ? 'Price updated yesterday' : days < 31 ? `Price updated ${days} days ago` : `Price updated ${fmtDate(dayOf(at))}`
  return (
    <span className={cx('inline-flex items-center gap-1 text-xs', days > 30 ? 'text-warn' : 'text-muted', className)}>
      <Clock size={12} aria-hidden="true" /> {text}
    </span>
  )
}

/** Decimal input that keeps raw text and reports the parsed value. */
export function DecimalField({
  value, onChange, unit, placeholder, invalid, ariaLabel, negative, id,
}: {
  value: string
  onChange: (raw: string) => void
  unit?: string
  placeholder?: string
  invalid?: boolean
  ariaLabel?: string
  negative?: boolean
  id?: string
}) {
  return <NumberInput id={id} value={value} onChange={onChange} unit={unit} placeholder={placeholder ?? (getNumberStyle() === 'id' ? '0' : '0')} invalid={invalid} ariaLabel={ariaLabel} negative={negative} />
}

/** Parse a raw field. Empty string -> '' ; invalid -> null. */
export function readDec(raw: string, opts: { allowNegative?: boolean; maxDp?: number } = {}): string | null {
  if (!raw.trim()) return ''
  return parseDec(raw, opts)
}

export function CurrencySelect({ value, onChange, extra = [] }: { value: string; onChange: (v: string) => void; extra?: string[] }) {
  const list = [...new Set([...COMMON_CURRENCIES, ...extra, value].filter(Boolean))]
  return (
    <div className="flex gap-2">
      <Select
        value={list.includes(value) && COMMON_CURRENCIES.includes(value) ? value : '__custom'}
        onChange={(v) => onChange(v === '__custom' ? (COMMON_CURRENCIES.includes(value) ? '' : value) : v)}
        options={[...COMMON_CURRENCIES.map((c) => ({ value: c, label: c })), { value: '__custom', label: 'Other…' }]}
        className="w-32 shrink-0"
      />
      {!COMMON_CURRENCIES.includes(value) && (
        <input
          aria-label="Currency code"
          placeholder="e.g. CHF"
          value={value}
          maxLength={6}
          onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3.5 text-base uppercase outline-none focus:border-accent"
        />
      )}
    </div>
  )
}

export const validCurrency = (v: string) => cleanCurrency(v) !== null

/** Label/value row used in detail tables. */
export function Row({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line/60 py-2.5 last:border-0">
      <div className="min-w-0">
        <div className="text-sm text-muted">{label}</div>
        {hint && <div className="text-xs text-muted/80">{hint}</div>}
      </div>
      <div className="num shrink-0 text-right text-sm font-medium">{children}</div>
    </div>
  )
}

export const isZero = (v: Big) => v.eq(0)
export { D }
