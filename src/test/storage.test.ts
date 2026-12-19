// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBackup, mergeData, parseBackup } from '../database/backup'
import { DB_NAME, DB_VERSION, emptyData } from '../database/db'
import { sanitizeData } from '../database/validate'
import type { InvestmentTransaction } from '../types/models'
import { toDec } from '../utils/decimal'
import { summarizeAsset } from '../utils/portfolio'

async function fresh() {
  vi.resetModules()
  const store = await import('../services/store')
  await store.initStore()
  return store
}
async function restart() {
  ;(await import('../database/db')).closeDB()
  return fresh()
}

beforeEach(async () => {
  ;(await import('../database/db')).closeDB()
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(DB_NAME)
    r.onsuccess = r.onerror = r.onblocked = () => res()
  })
  localStorage.clear()
})

const assetInput = (p = {}) => ({
  name: 'Bank Central Asia', symbol: 'BBCA', category: 'stocks' as const, currency: 'IDR', unit: 'shares', currentPrice: '9500', priceUpdatedAt: '', notes: '', archived: false, ...p,
})
const txIn = (assetId: string, p: Partial<InvestmentTransaction>) => ({
  assetId, type: 'buy' as const, quantity: '100', price: '9000', amount: '900000', fee: '0', date: '2026-01-10', notes: '', ...p,
})

describe('first launch', () => {
  it('starts empty except for the built-in knowledge library, seeded once', async () => {
    let s = await fresh()
    const d = s.getData()
    expect(d.assets).toHaveLength(0)
    expect(d.transactions).toHaveLength(0)
    expect(d.knowledge.length).toBe(14)
    s = await restart()
    expect(s.getData().knowledge.length).toBe(14)
  })
})

describe('assets and transactions', () => {
  it('creates an asset with its first purchase atomically and persists after restart', async () => {
    let s = await fresh()
    const a = await s.saveAsset(assetInput(), { type: 'buy', quantity: '100', price: '9000', amount: '900000', fee: '2700', date: '2026-01-10', notes: '' })
    expect(s.getData().transactions).toHaveLength(1)
    s = await restart()
    const asset = s.getData().assets.find((x) => x.id === a.id)!
    const sum = summarizeAsset(asset, s.getData().transactions)
    expect(toDec(sum.h.costBasis)).toBe('902700')
    expect(toDec(sum.value)).toBe('950000')
    expect(toDec(sum.unrealized)).toBe('47300')
  })

  it('records a partial sale, blocks overselling and blocks deleting a needed purchase', async () => {
    const s = await fresh()
    const a = await s.saveAsset(assetInput(), { type: 'buy', quantity: '100', price: '9000', amount: '900000', fee: '0', date: '2026-01-10', notes: '' })
    expect(await s.saveTx(txIn(a.id, { type: 'sell', quantity: '40', price: '10000', amount: '400000', date: '2026-02-01' }))).toBeNull()
    expect(await s.saveTx(txIn(a.id, { type: 'sell', quantity: '61', price: '10000', amount: '610000', date: '2026-02-02' }))).toMatch(/more units/)
    const buy = s.getData().transactions.find((t) => t.type === 'buy')!
    expect(await s.deleteTx(buy.id)).toMatch(/can't be deleted/)
    const sum = summarizeAsset(s.getData().assets[0], s.getData().transactions)
    expect(toDec(sum.h.quantity)).toBe('60')
    expect(toDec(sum.h.realized)).toBe('40000')
  })

  it('does not duplicate a record when the same form is submitted twice', async () => {
    const s = await fresh()
    const a = await s.saveAsset(assetInput())
    const input = { id: 'fixed-id', ...txIn(a.id, {}) }
    await Promise.all([s.saveTx(input), s.saveTx(input)])
    expect(s.getData().transactions.filter((t) => t.id === 'fixed-id')).toHaveLength(1)
  })

  it('recalculates after editing and deleting, and deleting an asset removes its transactions only', async () => {
    let s = await fresh()
    const a = await s.saveAsset(assetInput())
    await s.saveTx({ id: 'b1', ...txIn(a.id, {}) })
    await s.saveTx({ id: 'b1', ...txIn(a.id, { price: '8000', amount: '800000' }) })
    expect(toDec(summarizeAsset(s.getData().assets[0], s.getData().transactions).h.costBasis)).toBe('800000')
    await s.saveRecord('journal', { title: 'Thesis', body: 'x', category: 'thesis', assetId: a.id, tags: [], date: '2026-01-10', favorite: false })
    await s.deleteAsset(a.id)
    s = await restart()
    expect(s.getData().assets).toHaveLength(0)
    expect(s.getData().transactions).toHaveLength(0)
    expect(s.getData().journal).toHaveLength(1)
    expect(s.getData().journal[0].assetId).toBe('')
  })

  it('keeps one automatic snapshot per day and preserves manual ones', async () => {
    const s = await fresh()
    const a = await s.saveAsset(assetInput(), { type: 'buy', quantity: '10', price: '9000', amount: '90000', fee: '0', date: '2026-01-10', notes: '' })
    await s.updatePrice(a.id, '9900')
    await s.manualSnapshot('Year end')
    const snaps = s.getData().snapshots
    expect(snaps.filter((x) => x.kind === 'auto')).toHaveLength(1)
    expect(snaps.filter((x) => x.kind === 'manual')).toHaveLength(1)
    const auto = snaps.find((x) => x.kind === 'auto')!
    expect(auto.values.IDR.value).toBe('99000')
    expect(auto.values.IDR.costBasis).toBe('90000')
  })
})

describe('mindset records', () => {
  it('saves journal, decisions with review, goals with progress, lessons and one reflection per day', async () => {
    let s = await fresh()
    await s.saveRecord('journal', { title: 'Why index funds', body: 'Long-term', category: 'thesis', assetId: '', tags: ['index'], date: '2026-01-02', favorite: true })
    const dec = await s.saveRecord('decisions', {
      assetName: 'Gold', assetId: '', type: 'buy', date: '2026-01-02', thesis: 'Hedge', expectedOutcome: '', risks: '', reason: '', confidence: 4, reviewDate: '2026-07-02', status: 'pending', rulesReviewed: true, review: null,
    })
    await s.saveRecord('decisions', { ...dec, status: 'completed', review: { thesisCorrect: 'partly', whatHappened: 'x', overlooked: '', soundReasoning: 'yes', doDifferently: '', reviewedAt: new Date().toISOString() } })
    const g = await s.saveRecord('goals', { name: 'Emergency fund', category: 'emergency', targetAmount: '50000000', currentAmount: '0', currency: 'IDR', targetDate: '', description: '', priority: 'high', history: [], achievedAt: '' })
    await s.updateGoalProgress(g.id, '50000000', 'done', '2026-03-01')
    await s.updateLesson('compound-growth', { completedAt: new Date().toISOString() })
    await s.updateLesson('compound-growth', { favorite: true })
    const answers = { learned: 'yes', emotional: 'no', followedStrategy: 'yes', researched: '', avoidedSpeculation: 'yes' } as const
    await s.saveReflection({ date: '2026-03-01', answers, learnedNote: 'a', improveTomorrow: '', note: '' })
    await s.saveReflection({ date: '2026-03-01', answers, learnedNote: 'b', improveTomorrow: '', note: '' })
    s = await restart()
    const d = s.getData()
    expect(d.journal[0].favorite).toBe(true)
    expect(d.decisions[0].status).toBe('completed')
    expect(d.decisions[0].review?.thesisCorrect).toBe('partly')
    expect(d.goals[0].achievedAt).not.toBe('')
    expect(d.goals[0].history).toHaveLength(1)
    expect(d.lessons).toHaveLength(1)
    expect(d.lessons[0].favorite && !!d.lessons[0].completedAt).toBe(true)
    expect(d.reflections).toHaveLength(1)
    expect(d.reflections[0].learnedNote).toBe('b')
  })
})

describe('backup and validation', () => {
  it('round-trips a full backup and restores it', async () => {
    let s = await fresh()
    const a = await s.saveAsset(assetInput({ currency: 'USD', currentPrice: '12.5' }), { type: 'buy', quantity: '0.5', price: '10', amount: '5', fee: '0', date: '2026-01-10', notes: '' })
    await s.setRate('USD', '16250')
    const text = JSON.stringify(buildBackup(s.getData(), s.getPrefs()))
    const p = parseBackup(text)
    expect(p.ok).toBe(true)
    if (!p.ok) return
    expect(p.counts.assets).toBe(1)
    expect(p.counts.transactions).toBe(1)
    await s.eraseAll()
    expect(s.getData().assets).toHaveLength(0)
    await s.replaceData(p.data, p.preferences)
    s = await restart()
    expect(s.getData().assets[0].id).toBe(a.id)
    expect(s.getData().rates[0].rate).toBe('16250')
  })

  it('rejects files that are not backups and drops invalid records', () => {
    expect(parseBackup('nope').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'other' })).ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'investor-mindset', backupVersion: 99, data: {} })).ok).toBe(false)
    const now = new Date().toISOString()
    const r = sanitizeData({
      assets: [{ id: 'a', name: 'X', category: 'stocks', currency: 'IDR', createdAt: now }, { id: 'b', name: '', category: 'stocks', currency: 'IDR', createdAt: now }],
      transactions: [
        { id: 't1', assetId: 'a', type: 'buy', quantity: '1', price: '10', amount: '10', fee: '0', date: '2026-01-01', createdAt: now },
        { id: 't2', assetId: 'missing', type: 'buy', quantity: '1', price: '10', amount: '10', fee: '0', date: '2026-01-01', createdAt: now },
        { id: 't3', assetId: 'a', type: 'buy', quantity: '1e5', price: '10', amount: '10', fee: '0', date: '2026-01-01', createdAt: now },
      ],
    })
    expect(r.data.assets.map((x) => x.id)).toEqual(['a'])
    expect(r.data.transactions.map((x) => x.id)).toEqual(['t1'])
    expect(r.dropped).toBe(3)
  })

  it('reports a merge that would create an impossible ledger', () => {
    const now = new Date().toISOString()
    const base = sanitizeData({
      assets: [{ id: 'a', name: 'X', category: 'stocks', currency: 'IDR', createdAt: now }],
      transactions: [{ id: 't1', assetId: 'a', type: 'buy', quantity: '1', price: '10', amount: '10', fee: '0', date: '2026-01-02', createdAt: now }],
    }).data
    const inc = { ...emptyData(), assets: base.assets, transactions: [{ ...base.transactions[0], id: 's1', type: 'sell' as const, quantity: '5', date: '2026-01-03' }] }
    expect(mergeData(base, inc).problems.length).toBe(1)
  })

  it('opens the database at the current schema version with migrations applied', async () => {
    await fresh()
    const db = await (await import('../database/db')).openDB()
    expect(db.version).toBe(DB_VERSION)
    expect(db.transaction('transactions').objectStore('transactions').indexNames.contains('assetId')).toBe(true)
  })
})

describe('exports', () => {
  it('writes transaction and portfolio CSV with correct figures', async () => {
    const s = await fresh()
    const a = await s.saveAsset(assetInput(), { type: 'buy', quantity: '100', price: '9000', amount: '900000', fee: '1000', date: '2026-01-10', notes: 'first, lot' })
    await s.saveTx(txIn(a.id, { type: 'sell', quantity: '50', price: '10000', amount: '500000', fee: '500', date: '2026-02-01' }))
    const { transactionsCSV, portfolioCSV, journalMarkdown } = await import('../services/exporters')
    const csv = transactionsCSV(s.getData())
    const lines = csv.replace('\ufeff', '').trim().split('\r\n')
    expect(lines[0]).toContain('Realized P/L')
    expect(lines[1]).toContain('"first, lot"')
    // realized = 500000 - 500 - 901000/2 = 49000
    expect(lines[2]).toContain(',49000,50,')
    const pcsv = portfolioCSV(s.getData())
    expect(pcsv).toContain('Bank Central Asia,BBCA,Stocks,IDR,50,shares,9010,9500')
    expect(journalMarkdown(s.getData())).toContain('# Investor Mindset')
  })
})
