import { describe, expect, it } from 'vitest'
import type { InvestmentAsset, InvestmentTransaction, TxType } from '../types/models'
import { D, fmtMoney, fmtNum, fmtPct, parseDec, setNumberStyle, toDec } from '../utils/decimal'
import { allocation, capitalOverTime, checkLedger, conversionFactor, monthlySummary, replay, roundedPercents, summarizeAll, summarizeAsset, totalsIn } from '../utils/portfolio'

let n = 0
const tx = (type: TxType, quantity: string, price: string, p: Partial<InvestmentTransaction> = {}): InvestmentTransaction => {
  n++
  const q = D(quantity).abs()
  return {
    id: `t${n}`, assetId: 'a', type, quantity, price, amount: p.amount ?? toDec(q.times(D(price))), fee: '0', date: '2026-01-01', notes: '',
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(), updatedAt: '2026-01-01T00:00:00.000Z', ...p,
  }
}
const asset = (p: Partial<InvestmentAsset> = {}): InvestmentAsset => ({
  id: 'a', name: 'Test', symbol: '', category: 'stocks', currency: 'IDR', unit: 'shares', currentPrice: '', priceUpdatedAt: '', notes: '', archived: false,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...p,
})
const ok = (txs: InvestmentTransaction[], until?: string) => {
  const r = replay(txs, until)
  if (!r.ok) throw new Error(r.error.message)
  return r.h
}

describe('decimal parsing and formatting', () => {
  it('parses both number styles without float error', () => {
    expect(parseDec('1.500.000', { style: 'id' })).toBe('1500000')
    expect(parseDec('1.500', { style: 'id' })).toBe('1500')
    expect(parseDec('1.234,56', { style: 'id' })).toBe('1234.56')
    expect(parseDec('0,5', { style: 'id' })).toBe('0.5')
    expect(parseDec('12.25', { style: 'id' })).toBe('12.25')
    expect(parseDec('1,500', { style: 'en' })).toBe('1500')
    expect(parseDec('1,234.56', { style: 'en' })).toBe('1234.56')
    expect(parseDec('0.00012345', { style: 'en' })).toBe('0.00012345')
    expect(parseDec('abc')).toBeNull()
    expect(parseDec('1.2.3,4.5')).toBeNull()
    expect(parseDec('-3', { allowNegative: true })).toBe('-3')
    expect(parseDec('-3')).toBeNull()
  })
  it('adds 0.1 + 0.2 exactly', () => {
    expect(toDec(D('0.1').plus(D('0.2')))).toBe('0.3')
  })
  it('formats money per currency and style', () => {
    setNumberStyle('id')
    expect(fmtMoney('150000000', 'IDR')).toBe('Rp150.000.000')
    expect(fmtMoney('-2500.5', 'USD')).toBe('−$2.500,50')
    setNumberStyle('en')
    expect(fmtMoney('2500.5', 'USD', { signed: true })).toBe('+$2,500.50')
    expect(fmtMoney('10', 'CHF')).toBe('10.00 CHF')
    expect(fmtNum('0.123456789', 8)).toBe('0.12345679')
    expect(fmtPct(D('0.2'), { signed: true })).toBe('+20.00%')
  })
})

describe('average cost, partial sales and fees', () => {
  it('includes purchase fees in the cost basis and average price', () => {
    const h = ok([tx('buy', '100', '1000', { fee: '500' }), tx('buy', '100', '1200', { fee: '500' })])
    expect(toDec(h.quantity)).toBe('200')
    expect(toDec(h.costBasis)).toBe('221000')
    expect(toDec(h.avgCost!)).toBe('1105')
    expect(toDec(h.feesTotal)).toBe('1000')
  })
  it('realizes P/L on a partial sale using average cost and sale fees', () => {
    const h = ok([
      tx('buy', '100', '1000', { fee: '500' }),
      tx('buy', '100', '1200', { fee: '500' }),
      tx('sell', '50', '1500', { fee: '300', date: '2026-02-01' }),
    ])
    // cost out = 221000 × 50/200 = 55250; proceeds = 75000 − 300 = 74700
    expect(toDec(h.realized)).toBe('19450')
    expect(toDec(h.quantity)).toBe('150')
    expect(toDec(h.costBasis)).toBe('165750')
    expect(toDec(h.avgCost!)).toBe('1105')
    expect(toDec(h.proceeds)).toBe('74700')
  })
  it('selling everything leaves zero cost basis with no rounding residue', () => {
    const h = ok([tx('buy', '3', '100'), tx('buy', '3', '101'), tx('sell', '2', '150', { date: '2026-01-02' }), tx('sell', '4', '90', { date: '2026-01-03' })])
    expect(toDec(h.quantity)).toBe('0')
    expect(toDec(h.costBasis)).toBe('0')
    expect(h.avgCost).toBeNull()
    // total paid 603, total received 300 + 360 = 660
    expect(toDec(h.realized)).toBe('57')
  })
  it('handles fractional crypto quantities exactly', () => {
    const h = ok([tx('buy', '0.00123456', '1000000000'), tx('sell', '0.00023456', '1100000000', { date: '2026-01-02' })])
    expect(toDec(h.quantity)).toBe('0.001')
    expect(toDec(h.costBasis)).toBe('1000000')
    expect(toDec(h.realized)).toBe('23456')
  })
})

describe('ledger rules', () => {
  it('rejects selling more than is held on that date', () => {
    const buy = tx('buy', '10', '100', { date: '2026-03-01' })
    const sell = tx('sell', '5', '120', { date: '2026-02-01' })
    expect(checkLedger([buy], { put: sell })).toMatch(/more units/)
    expect(checkLedger([buy], { put: { ...sell, date: '2026-03-02' } })).toBeNull()
  })
  it('blocks deleting a buy that a later sale depends on', () => {
    const buy = tx('buy', '10', '100')
    const sell = tx('sell', '8', '120', { date: '2026-02-01' })
    expect(checkLedger([buy, sell], { delId: buy.id })).not.toBeNull()
    expect(checkLedger([buy, sell], { delId: sell.id })).toBeNull()
  })
  it('re-calculates when an earlier transaction is edited', () => {
    const buy = tx('buy', '10', '100')
    const sell = tx('sell', '5', '150', { date: '2026-02-01' })
    expect(toDec(ok([buy, sell]).realized)).toBe('250')
    expect(toDec(ok([{ ...buy, price: '120', amount: '1200' }, sell]).realized)).toBe('150')
  })
  it('respects an as-of date', () => {
    const h = ok([tx('buy', '10', '100'), tx('buy', '10', '200', { date: '2026-05-01' })], '2026-04-30')
    expect(toDec(h.quantity)).toBe('10')
  })
})

describe('deposits, withdrawals, income and adjustments', () => {
  it('keeps deposits and withdrawals out of realized returns', () => {
    const h = ok([tx('deposit', '1000000', '1'), tx('withdrawal', '400000', '1', { date: '2026-02-01' })])
    expect(toDec(h.realized)).toBe('0')
    expect(toDec(h.quantity)).toBe('600000')
    expect(toDec(h.costBasis)).toBe('600000')
    expect(toDec(h.deposited)).toBe('1000000')
    expect(toDec(h.withdrawn)).toBe('400000')
  })
  it('treats dividends and interest as income and standalone fees as expenses', () => {
    const a = asset({ currentPrice: '110' })
    const s = summarizeAsset(a, [
      tx('buy', '10', '100'),
      tx('dividend', '0', '0', { amount: '50', fee: '5' }),
      tx('interest', '0', '0', { amount: '20' }),
      tx('fee', '0', '0', { amount: '15' }),
    ])
    expect(toDec(s.h.income)).toBe('70')
    expect(toDec(s.h.expenses)).toBe('20')
    expect(toDec(s.unrealized)).toBe('100')
    expect(toDec(s.netResult)).toBe('150')
    expect(toDec(s.h.contributed)).toBe('1000')
  })
  it('adjusts units for a split without changing cost, and writes off at zero', () => {
    const h = ok([tx('buy', '10', '100'), tx('adjustment', '10', '0', { amount: '0', date: '2026-02-01' })])
    expect(toDec(h.quantity)).toBe('20')
    expect(toDec(h.costBasis)).toBe('1000')
    expect(toDec(h.avgCost!)).toBe('50')
    const w = ok([tx('buy', '10', '100'), tx('adjustment', '-10', '0', { amount: '0', date: '2026-02-01' })])
    expect(toDec(w.realized)).toBe('-1000')
    expect(checkLedger([tx('buy', '1', '1')], { put: tx('adjustment', '-2', '0', { amount: '0', date: '2026-02-01' }) })).toMatch(/negative/)
  })
})

describe('totals, currencies and allocation', () => {
  const stock = asset({ id: 's', category: 'stocks', currentPrice: '1500' })
  const gold = asset({ id: 'g', category: 'gold', currentPrice: '1000000', unit: 'g' })
  const usd = asset({ id: 'u', category: 'etfs', currency: 'USD', currentPrice: '110' })
  const txs = [
    tx('buy', '100', '1000', { assetId: 's' }),
    tx('buy', '10', '900000', { assetId: 'g' }),
    tx('buy', '10', '100', { assetId: 'u' }),
  ]
  const sums = summarizeAll([stock, gold, usd], txs)

  it('never mixes currencies without a manual rate', () => {
    const t = totalsIn(sums, 'IDR', 'IDR', {})
    expect(toDec(t.value)).toBe('10150000')
    expect(toDec(t.costBasis)).toBe('9100000')
    expect(t.excluded).toEqual(['USD'])
  })
  it('converts with a manually supplied rate', () => {
    const t = totalsIn(sums, 'IDR', 'IDR', { USD: D('16000') })
    expect(toDec(t.value)).toBe('27750000')
    expect(t.converted).toEqual(['USD'])
    expect(t.excluded).toEqual([])
    expect(toDec(conversionFactor('IDR', 'USD', 'IDR', { USD: D('16000') })!.times(16000))).toBe('1')
  })
  it('computes allocation on capital or value and shares sum to 100', () => {
    const cap = allocation(sums, 'category', 'capital', 'IDR', 'IDR', {}, (s) => s.asset.category)
    expect(cap.slices.map((s) => s.key)).toEqual(['gold', 'stocks'])
    const val = allocation(sums, 'category', 'value', 'IDR', 'IDR', {}, (s) => s.asset.category)
    expect(toDec(val.total)).toBe('10150000')
    const pct = roundedPercents(val.slices.map((s) => s.share), 1)
    expect(toDec(pct.reduce((a, b) => a.plus(b), D(0)))).toBe('100')
    expect(roundedPercents([D(1).div(3), D(1).div(3), D(1).div(3)], 1).map(toDec).sort()).toEqual(['33.3', '33.3', '33.4'])
  })
  it('summarises months and capital over time', () => {
    const m = monthlySummary([stock], [tx('buy', '10', '100', { assetId: 's', date: '2026-01-05', fee: '1' }), tx('sell', '5', '150', { assetId: 's', date: '2026-02-05' })], 'IDR')
    expect(m[0].month).toBe('2026-02')
    expect(toDec(m[0].realized)).toBe('249.5')
    expect(toDec(m[1].bought)).toBe('1001')
    const c = capitalOverTime([stock], [tx('buy', '10', '100', { assetId: 's', date: '2026-01-05' }), tx('sell', '5', '150', { assetId: 's', date: '2026-03-05' })], 'IDR', '2026-03-20')
    expect(c.map((x) => toDec(x.capital))).toEqual(['1000', '1000', '500'])
  })
})
