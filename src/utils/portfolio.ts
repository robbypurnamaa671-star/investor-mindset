// Portfolio calculations. Pure functions over the user's own records, kept apart
// from the UI so they can be tested in isolation.
//
// Cost model (documented in the README and the in-app "How calculations work"):
// - Average cost method. Buy and deposit add units; their cost basis is
//   quantity × price + fee, so purchase fees are part of what you paid.
//   Average purchase price = cost basis ÷ quantity held.
// - Sell removes units and the matching share of cost basis
//   (cost basis × sold ÷ held). Realized P/L = quantity × price − fee − that cost.
// - Withdrawal moves units out at their average cost: no realized P/L, because
//   money moved out of the portfolio is not a gain or a loss. Its fee is an expense.
// - Dividend and interest are investment income (gross); a fee on them is an expense.
// - Fee transactions are standalone expenses (custody, platform, admin fees).
// - Adjustment changes the unit count without money (splits, bonus units,
//   corrections). Cost basis stays the same; if units reach zero, the remaining
//   cost basis is written off as a realized loss.
// - Quantities can never go negative; a change that would make them negative on
//   any date is rejected.
// - Transactions are applied in date order, then in the order they were recorded.
import type { AssetCategory, InvestmentAsset, InvestmentTransaction, TxType } from '../types/models'
import { Big, D, ZERO } from './decimal'

export const ADDS_UNITS: TxType[] = ['buy', 'deposit']
export const REMOVES_UNITS: TxType[] = ['sell', 'withdrawal']
export const INCOME_TYPES_TX: TxType[] = ['dividend', 'interest']

export interface TxEffect {
  /** Units after this transaction. */
  quantityAfter: Big
  /** Cost basis removed (sell, withdrawal, write-off). */
  costOut: Big
  /** Realized P/L produced by this transaction (sell or write-off). */
  realized: Big
}

export interface Holding {
  quantity: Big
  costBasis: Big
  /** Cost basis ÷ quantity; null when nothing is held. */
  avgCost: Big | null
  realized: Big
  /** Gross dividends and interest. */
  income: Big
  /** Every fee paid: on purchases, sales, income and standalone. */
  feesTotal: Big
  /** Fees that are not part of a cost basis or sale (standalone, withdrawal, income fees). */
  expenses: Big
  /** Money put in: buys and deposits including their fees. */
  contributed: Big
  /** Deposits only (subset of contributed). */
  deposited: Big
  /** Net sale proceeds (after sale fees). */
  proceeds: Big
  /** Cost basis moved out by withdrawals. */
  withdrawn: Big
  txCount: number
  firstDate: string
  lastDate: string
  effects: Map<string, TxEffect>
}

export interface LedgerError {
  txId: string
  date: string
  message: string
}

export const sortTx = (a: InvestmentTransaction, b: InvestmentTransaction) =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1

export function emptyHolding(): Holding {
  return {
    quantity: ZERO, costBasis: ZERO, avgCost: null, realized: ZERO, income: ZERO, feesTotal: ZERO, expenses: ZERO,
    contributed: ZERO, deposited: ZERO, proceeds: ZERO, withdrawn: ZERO, txCount: 0, firstDate: '', lastDate: '', effects: new Map(),
  }
}

/**
 * Replay one asset's transactions. `until` (inclusive YYYY-MM-DD) limits the replay
 * to an as-of date. Returns the holding, or the first transaction that breaks a rule.
 */
export function replay(txs: InvestmentTransaction[], until?: string): { ok: true; h: Holding } | { ok: false; error: LedgerError } {
  const h = emptyHolding()
  const list = [...txs].sort(sortTx)
  for (const t of list) {
    if (until && t.date > until) break
    const q = D(t.quantity)
    const p = D(t.price)
    const fee = D(t.fee)
    const amount = D(t.amount)
    let costOut = ZERO
    let realized = ZERO
    if (fee.lt(0)) return fail(t, 'A fee cannot be negative.')
    switch (t.type) {
      case 'buy':
      case 'deposit': {
        if (q.lte(0)) return fail(t, 'Quantity must be more than zero.')
        if (p.lt(0)) return fail(t, 'Price cannot be negative.')
        const cost = q.times(p).plus(fee)
        h.quantity = h.quantity.plus(q)
        h.costBasis = h.costBasis.plus(cost)
        h.contributed = h.contributed.plus(cost)
        if (t.type === 'deposit') h.deposited = h.deposited.plus(cost)
        h.feesTotal = h.feesTotal.plus(fee)
        break
      }
      case 'sell':
      case 'withdrawal': {
        if (q.lte(0)) return fail(t, 'Quantity must be more than zero.')
        if (q.gt(h.quantity)) return fail(t, `On ${t.date} this would ${t.type === 'sell' ? 'sell' : 'withdraw'} more units than were held then.`)
        costOut = h.quantity.eq(q) ? h.costBasis : h.costBasis.times(q).div(h.quantity)
        h.costBasis = h.costBasis.minus(costOut)
        h.quantity = h.quantity.minus(q)
        if (h.quantity.eq(0)) h.costBasis = ZERO
        h.feesTotal = h.feesTotal.plus(fee)
        if (t.type === 'sell') {
          if (p.lt(0)) return fail(t, 'Price cannot be negative.')
          const net = q.times(p).minus(fee)
          realized = net.minus(costOut)
          h.realized = h.realized.plus(realized)
          h.proceeds = h.proceeds.plus(net)
        } else {
          h.withdrawn = h.withdrawn.plus(costOut)
          h.expenses = h.expenses.plus(fee)
        }
        break
      }
      case 'dividend':
      case 'interest':
        if (amount.lte(0)) return fail(t, 'The amount must be more than zero.')
        h.income = h.income.plus(amount)
        h.feesTotal = h.feesTotal.plus(fee)
        h.expenses = h.expenses.plus(fee)
        break
      case 'fee': {
        const total = amount.plus(fee)
        if (total.lte(0)) return fail(t, 'The fee amount must be more than zero.')
        h.feesTotal = h.feesTotal.plus(total)
        h.expenses = h.expenses.plus(total)
        break
      }
      case 'adjustment': {
        if (q.eq(0)) return fail(t, 'An adjustment needs a quantity change.')
        const next = h.quantity.plus(q)
        if (next.lt(0)) return fail(t, `On ${t.date} this adjustment would leave a negative quantity.`)
        h.quantity = next
        if (next.eq(0) && h.costBasis.gt(0)) {
          costOut = h.costBasis
          realized = costOut.times(-1)
          h.realized = h.realized.plus(realized)
          h.costBasis = ZERO
        }
        h.feesTotal = h.feesTotal.plus(fee)
        h.expenses = h.expenses.plus(fee)
        break
      }
    }
    h.txCount++
    if (!h.firstDate) h.firstDate = t.date
    h.lastDate = t.date
    h.effects.set(t.id, { quantityAfter: h.quantity, costOut, realized })
  }
  h.avgCost = h.quantity.gt(0) ? h.costBasis.div(h.quantity) : null
  return { ok: true, h }
}

function fail(t: InvestmentTransaction, message: string) {
  return { ok: false as const, error: { txId: t.id, date: t.date, message } }
}

/** Check a proposed change to one asset's ledger. Returns an error message or null. */
export function checkLedger(all: InvestmentTransaction[], change: { put?: InvestmentTransaction; delId?: string }): string | null {
  let list = all
  if (change.delId) list = list.filter((t) => t.id !== change.delId)
  if (change.put) list = [...list.filter((t) => t.id !== change.put!.id), change.put]
  const r = replay(list)
  return r.ok ? null : r.error.message
}

// ---------- valuation ----------

export interface AssetSummary {
  asset: InvestmentAsset
  h: Holding
  price: Big | null
  /** Current estimated value; falls back to cost basis when no price was entered. */
  value: Big
  priceMissing: boolean
  unrealized: Big
  /** unrealized ÷ cost basis, or null when nothing is held at a cost. */
  unrealizedPct: Big | null
  /** unrealized + realized + income − expenses */
  netResult: Big
  error: LedgerError | null
}

export function summarizeAsset(asset: InvestmentAsset, txs: InvestmentTransaction[], until?: string): AssetSummary {
  const r = replay(txs, until)
  const h = r.ok ? r.h : emptyHolding()
  const price = asset.currentPrice ? D(asset.currentPrice) : null
  const priceMissing = price === null && h.quantity.gt(0)
  const value = price !== null ? h.quantity.times(price) : h.costBasis
  const unrealized = value.minus(h.costBasis)
  const unrealizedPct = h.costBasis.gt(0) ? unrealized.div(h.costBasis) : null
  const netResult = unrealized.plus(h.realized).plus(h.income).minus(h.expenses)
  return { asset, h, price, value, priceMissing, unrealized, unrealizedPct, netResult, error: r.ok ? null : r.error }
}

export function groupTx(txs: InvestmentTransaction[]): Map<string, InvestmentTransaction[]> {
  const m = new Map<string, InvestmentTransaction[]>()
  for (const t of txs) {
    const l = m.get(t.assetId)
    if (l) l.push(t)
    else m.set(t.assetId, [t])
  }
  return m
}

export function summarizeAll(assets: InvestmentAsset[], txs: InvestmentTransaction[], until?: string): AssetSummary[] {
  const g = groupTx(txs)
  return assets.map((a) => summarizeAsset(a, g.get(a.id) ?? [], until))
}

// ---------- totals and currencies ----------

export interface Totals {
  currency: string
  value: Big
  costBasis: Big
  unrealized: Big
  unrealizedPct: Big | null
  realized: Big
  income: Big
  feesTotal: Big
  expenses: Big
  contributed: Big
  deposited: Big
  proceeds: Big
  withdrawn: Big
  netResult: Big
  /** netResult ÷ contributed: a simple return, not time- or money-weighted. */
  simpleReturn: Big | null
  assets: number
  /** Currencies whose assets were converted with a manual rate. */
  converted: string[]
  /** Currencies left out because no exchange rate was entered. */
  excluded: string[]
}

/** Rate map: 1 unit of currency = rate units of the base currency. */
export type Rates = Record<string, Big>

/** Factor to turn an amount in `from` into `to`, using manual rates relative to `base`. */
export function conversionFactor(from: string, to: string, base: string, rates: Rates): Big | null {
  if (from === to) return new Big(1)
  const toBase = from === base ? new Big(1) : rates[from]
  const baseTo = to === base ? new Big(1) : rates[to]
  if (!toBase || !baseTo || baseTo.eq(0)) return null
  return toBase.div(baseTo)
}

export function totalsIn(sums: AssetSummary[], currency: string, base: string, rates: Rates, opts: { includeArchived?: boolean } = {}): Totals {
  const t: Totals = {
    currency, value: ZERO, costBasis: ZERO, unrealized: ZERO, unrealizedPct: null, realized: ZERO, income: ZERO, feesTotal: ZERO, expenses: ZERO,
    contributed: ZERO, deposited: ZERO, proceeds: ZERO, withdrawn: ZERO, netResult: ZERO, simpleReturn: null, assets: 0, converted: [], excluded: [],
  }
  for (const s of sums) {
    if (s.asset.archived && !opts.includeArchived && s.h.quantity.eq(0)) continue
    const f = conversionFactor(s.asset.currency, currency, base, rates)
    if (!f) {
      if (!t.excluded.includes(s.asset.currency)) t.excluded.push(s.asset.currency)
      continue
    }
    if (s.asset.currency !== currency && !t.converted.includes(s.asset.currency)) t.converted.push(s.asset.currency)
    const x = (b: Big) => b.times(f)
    t.value = t.value.plus(x(s.value))
    t.costBasis = t.costBasis.plus(x(s.h.costBasis))
    t.realized = t.realized.plus(x(s.h.realized))
    t.income = t.income.plus(x(s.h.income))
    t.feesTotal = t.feesTotal.plus(x(s.h.feesTotal))
    t.expenses = t.expenses.plus(x(s.h.expenses))
    t.contributed = t.contributed.plus(x(s.h.contributed))
    t.deposited = t.deposited.plus(x(s.h.deposited))
    t.proceeds = t.proceeds.plus(x(s.h.proceeds))
    t.withdrawn = t.withdrawn.plus(x(s.h.withdrawn))
    if (s.h.quantity.gt(0)) t.assets++
  }
  t.unrealized = t.value.minus(t.costBasis)
  t.unrealizedPct = t.costBasis.gt(0) ? t.unrealized.div(t.costBasis) : null
  t.netResult = t.unrealized.plus(t.realized).plus(t.income).minus(t.expenses)
  t.simpleReturn = t.contributed.gt(0) ? t.netResult.div(t.contributed) : null
  return t
}

/** Currencies used by assets, the base currency first. */
export function currenciesOf(assets: InvestmentAsset[], base: string): string[] {
  const others = [...new Set(assets.map((a) => a.currency))].filter((c) => c !== base).sort()
  return [base, ...others]
}

// ---------- allocation ----------

export interface Slice {
  key: string
  label: string
  amount: Big
  /** Share of the total, 0..1. */
  share: Big
}

/** Allocation by category or by asset, on cost basis or current value, in one currency. */
export function allocation(
  sums: AssetSummary[], by: 'category' | 'asset', basis: 'capital' | 'value', currency: string, base: string, rates: Rates,
  label: (s: AssetSummary) => string,
): { slices: Slice[]; total: Big; excluded: string[] } {
  const m = new Map<string, { label: string; amount: Big }>()
  const excluded: string[] = []
  for (const s of sums) {
    if (s.h.quantity.eq(0)) continue
    const f = conversionFactor(s.asset.currency, currency, base, rates)
    if (!f) {
      if (!excluded.includes(s.asset.currency)) excluded.push(s.asset.currency)
      continue
    }
    const amt = (basis === 'capital' ? s.h.costBasis : s.value).times(f)
    const key = by === 'category' ? s.asset.category : s.asset.id
    const cur = m.get(key)
    if (cur) cur.amount = cur.amount.plus(amt)
    else m.set(key, { label: label(s), amount: amt })
  }
  const total = [...m.values()].reduce((a, v) => a.plus(v.amount), ZERO)
  const slices = [...m.entries()]
    .map(([key, v]) => ({ key, label: v.label, amount: v.amount, share: total.gt(0) ? v.amount.div(total) : ZERO }))
    .filter((s) => s.amount.gt(0))
    .sort((a, b) => b.amount.cmp(a.amount))
  return { slices, total, excluded }
}

/** Shares rounded to `dp` percent decimals that add up to exactly 100 (largest remainder). */
export function roundedPercents(shares: Big[], dp = 1): Big[] {
  if (!shares.length) return []
  const unit = new Big(10).pow(dp)
  const raw = shares.map((s) => s.times(100).times(unit))
  const floors = raw.map((r) => r.round(0, Big.roundDown))
  const totalUnits = new Big(100).times(unit)
  const sum = floors.reduce((a, b) => a.plus(b), ZERO)
  if (sum.eq(0)) return shares.map(() => ZERO)
  let left = Number(totalUnits.minus(sum).toFixed(0))
  const order = raw.map((r, i) => ({ i, rem: r.minus(floors[i]) })).sort((a, b) => b.rem.cmp(a.rem))
  for (const o of order) {
    if (left <= 0) break
    floors[o.i] = floors[o.i].plus(1)
    left--
  }
  return floors.map((f) => f.div(unit))
}

export const CATEGORY_ORDER: AssetCategory[] = ['stocks', 'crypto', 'mutualFunds', 'gold', 'etfs', 'bonds', 'silver', 'realEstate', 'cash', 'other']

// ---------- history ----------

export interface MonthRow {
  month: string
  bought: Big
  sold: Big
  deposited: Big
  withdrawn: Big
  income: Big
  fees: Big
  realized: Big
  count: number
}

/** Monthly totals in one currency (transactions of assets in other currencies are skipped). */
export function monthlySummary(assets: InvestmentAsset[], txs: InvestmentTransaction[], currency: string): MonthRow[] {
  const cur = new Map(assets.map((a) => [a.id, a.currency]))
  const effects = new Map<string, TxEffect>()
  for (const [, list] of groupTx(txs)) {
    const r = replay(list)
    if (r.ok) for (const [k, v] of r.h.effects) effects.set(k, v)
  }
  const rows = new Map<string, MonthRow>()
  for (const t of txs) {
    if (cur.get(t.assetId) !== currency) continue
    const month = t.date.slice(0, 7)
    let r = rows.get(month)
    if (!r) rows.set(month, (r = { month, bought: ZERO, sold: ZERO, deposited: ZERO, withdrawn: ZERO, income: ZERO, fees: ZERO, realized: ZERO, count: 0 }))
    const gross = D(t.quantity).abs().times(D(t.price))
    const fee = D(t.fee)
    r.count++
    r.fees = r.fees.plus(fee)
    const e = effects.get(t.id)
    if (t.type === 'buy') r.bought = r.bought.plus(gross).plus(fee)
    else if (t.type === 'deposit') r.deposited = r.deposited.plus(gross).plus(fee)
    else if (t.type === 'sell') r.sold = r.sold.plus(gross).minus(fee)
    else if (t.type === 'withdrawal') r.withdrawn = r.withdrawn.plus(e?.costOut ?? ZERO)
    else if (t.type === 'dividend' || t.type === 'interest') r.income = r.income.plus(D(t.amount))
    else if (t.type === 'fee') r.fees = r.fees.plus(D(t.amount))
    if (e) r.realized = r.realized.plus(e.realized)
  }
  return [...rows.values()].sort((a, b) => (a.month < b.month ? 1 : -1))
}

/** Cost basis (invested capital) at the end of each month, from the first transaction to `today`. */
export function capitalOverTime(assets: InvestmentAsset[], txs: InvestmentTransaction[], currency: string, today: string): { month: string; capital: Big }[] {
  const ids = new Set(assets.filter((a) => a.currency === currency).map((a) => a.id))
  const own = txs.filter((t) => ids.has(t.assetId))
  if (!own.length) return []
  const first = own.reduce((m, t) => (t.date < m ? t.date : m), own[0].date).slice(0, 7)
  const out: { month: string; capital: Big }[] = []
  const g = groupTx(own)
  let [y, m] = first.split('-').map(Number)
  const end = today.slice(0, 7)
  for (let guard = 0; guard < 600; guard++) {
    const month = `${y}-${String(m).padStart(2, '0')}`
    if (month > end) break
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
    let cap = ZERO
    for (const [, list] of g) {
      const r = replay(list, last)
      if (r.ok) cap = cap.plus(r.h.costBasis)
    }
    out.push({ month, capital: cap })
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out
}
