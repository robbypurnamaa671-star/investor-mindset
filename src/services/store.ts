// App state: loaded from IndexedDB once at start-up, kept in memory, and written
// through on every change (one IndexedDB transaction per user action).
// Preferences live in localStorage.
import { useSyncExternalStore } from 'react'
import { BUILTIN_KNOWLEDGE } from '../constants/knowledge'
import { batch, emptyData, loadAll, replaceAll, type Op } from '../database/db'
import { cleanPrefs, DEFAULT_PREFS, PREFS_KEY, readJSON, writeJSON } from '../database/prefs'
import { sanitizeData } from '../database/validate'
import type {
  AppData, CollectionName, DailyReflection, ExchangeRate, InvestmentAsset, InvestmentGoal, InvestmentTransaction, LessonProgress,
  PortfolioSnapshot, UserPreferences,
} from '../types/models'
import { todayISO } from '../utils/date'
import { D, setNumberStyle, toDec } from '../utils/decimal'
import { checkLedger, currenciesOf, summarizeAll, totalsIn, type Rates } from '../utils/portfolio'
import { nowISO, uid } from '../utils/util'
import { toast } from './toast'

let data: AppData = emptyData()
let prefs: UserPreferences = DEFAULT_PREFS
let storageError = false
export let startupDropped = 0
export let startupProblems: string[] = []

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export async function initStore() {
  prefs = cleanPrefs(readJSON(PREFS_KEY))
  if (!localStorage.getItem(PREFS_KEY)) {
    // First run: pick the number style from the device language.
    prefs = { ...prefs, numberStyle: navigator.language?.toLowerCase().startsWith('id') ? 'id' : 'en' }
  }
  setNumberStyle(prefs.numberStyle)
  const res = sanitizeData(await loadAll())
  data = res.data
  startupDropped = res.dropped
  startupProblems = res.problems
  if (!prefs.seeded) await seedDefaults()
  await autoSnapshot()
  navigator.storage?.persist?.().catch(() => {})
}

/** Add the built-in knowledge library entries once. */
async function seedDefaults() {
  if (!data.knowledge.some((k) => k.builtin)) {
    const now = nowISO()
    const entries = BUILTIN_KNOWLEDGE.map((k, i) => ({ ...k, id: `kb-${i + 1}`, tags: k.tags ?? [], favorite: false, builtin: true, createdAt: now, updatedAt: now }))
    await commit([{ c: 'knowledge', put: entries }])
  }
  setPrefs({ seeded: true })
}

export const getData = () => data
export const getPrefs = () => prefs
export const useData = () => useSyncExternalStore(subscribe, () => data)
export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs)
export const useStorageError = () => useSyncExternalStore(subscribe, () => storageError)

export function setPrefs(patch: Partial<UserPreferences>) {
  prefs = cleanPrefs({ ...prefs, ...patch })
  setNumberStyle(prefs.numberStyle)
  if (!writeJSON(PREFS_KEY, prefs)) toast('Could not save your settings to device storage.', 'error')
  emit()
}

/** Apply ops to memory immediately, then persist them as one transaction. */
function commit(ops: Op[]): Promise<boolean> {
  const next = { ...data }
  for (const o of ops) {
    const list = next[o.c] as { id: string }[]
    const del = new Set(o.del ?? [])
    const put = new Map(((o.put ?? []) as { id: string }[]).map((r) => [r.id, r]))
    const updated = list.filter((r) => !del.has(r.id)).map((r) => put.get(r.id) ?? r)
    for (const [id, r] of put) if (!list.some((x) => x.id === id)) updated.push(r)
    ;(next as Record<string, unknown>)[o.c] = updated
  }
  data = next
  emit()
  return batch(ops).then(
    () => {
      if (storageError) {
        storageError = false
        emit()
      }
      return true
    },
    () => {
      storageError = true
      emit()
      toast('Could not save to device storage. Free up space, then export a backup in Settings.', 'error')
      return false
    },
  )
}

type Rec = { id: string; createdAt: string; updatedAt: string }
type Input<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

function stamp<T extends object>(c: CollectionName, r: T & { id?: string }): T & Rec {
  const prev = r.id ? (data[c] as Rec[]).find((x) => x.id === r.id) : undefined
  const now = nowISO()
  return { ...r, id: r.id || uid(), createdAt: prev?.createdAt ?? now, updatedAt: now } as T & Rec
}

/**
 * Create or update a record. Forms pass an id they created when they opened, so a
 * double tap on Save writes the same record twice instead of creating a duplicate.
 */
export async function saveRecord<C extends CollectionName>(c: C, input: Input<AppData[C][number]>): Promise<AppData[C][number]> {
  const rec = stamp(c, input as object & { id?: string }) as unknown as AppData[C][number]
  await commit([{ c, put: [rec] }])
  return rec
}

/** Delete a record and offer Undo. */
export async function removeRecord(c: CollectionName, id: string, label = 'Deleted') {
  const prev = (data[c] as Rec[]).find((r) => r.id === id)
  if (!prev) return
  await commit([{ c, del: [id] }])
  toast(label, 'ok', { label: 'Undo', run: () => void commit([{ c, put: [prev] }]) })
}

export const findById = <C extends CollectionName>(c: C, id: string | undefined) =>
  id ? (data[c] as AppData[C][number][]).find((r) => r.id === id) : undefined

// ---------- assets and transactions ----------

export type AssetInput = Input<InvestmentAsset>
export type TxInput = Input<InvestmentTransaction>

/**
 * Create or update an asset. A new asset can come with its first transaction
 * (the initial purchase); both are saved in one transaction.
 */
export async function saveAsset(input: AssetInput, first?: Omit<TxInput, 'assetId'>): Promise<InvestmentAsset> {
  const prev = input.id ? findById('assets', input.id) : undefined
  let asset = stamp('assets', input) as InvestmentAsset
  if (prev && prev.currentPrice !== asset.currentPrice) asset = { ...asset, priceUpdatedAt: nowISO() }
  const ops: Op[] = [{ c: 'assets', put: [asset] }]
  if (first && !prev) {
    const tx = stamp('transactions', { ...first, assetId: asset.id }) as InvestmentTransaction
    ops.push({ c: 'transactions', put: [tx] })
  }
  await commit(ops)
  await autoSnapshot()
  return asset
}

/** Update the manually entered current price of an asset. */
export async function updatePrice(assetId: string, price: string, at = nowISO()) {
  const a = findById('assets', assetId)
  if (!a) return
  await commit([{ c: 'assets', put: [{ ...a, currentPrice: price, priceUpdatedAt: at, updatedAt: nowISO() }] }])
  await autoSnapshot()
}

/** Delete an asset with all of its transactions. Journal entries and decisions keep their text. */
export async function deleteAsset(id: string) {
  const a = findById('assets', id)
  if (!a) return
  const txs = data.transactions.filter((t) => t.assetId === id)
  const journal = data.journal.filter((j) => j.assetId === id).map((j) => ({ ...j, assetId: '' }))
  const decisions = data.decisions.filter((d) => d.assetId === id).map((d) => ({ ...d, assetId: '' }))
  await commit([
    { c: 'assets', del: [id] },
    { c: 'transactions', del: txs.map((t) => t.id) },
    { c: 'journal', put: journal },
    { c: 'decisions', put: decisions },
  ])
  await autoSnapshot()
}

export function assetTxs(assetId: string) {
  return data.transactions.filter((t) => t.assetId === assetId)
}

/** Validate and save a transaction. Returns an error message, or null when saved. */
export async function saveTx(input: TxInput): Promise<string | null> {
  const asset = findById('assets', input.assetId)
  if (!asset) return 'Choose an asset.'
  const tx = stamp('transactions', input) as InvestmentTransaction
  const err = checkLedger(assetTxs(asset.id), { put: tx })
  if (err) return err
  const ops: Op[] = [{ c: 'transactions', put: [tx] }]
  // The first price known for an asset becomes its estimate until the user updates it.
  if (!asset.currentPrice && (tx.type === 'buy' || tx.type === 'sell' || tx.type === 'deposit') && D(tx.price).gt(0)) {
    ops.push({ c: 'assets', put: [{ ...asset, currentPrice: tx.price, priceUpdatedAt: nowISO(), updatedAt: nowISO() }] })
  }
  await commit(ops)
  await autoSnapshot()
  return null
}

/** Delete a transaction if the remaining history stays valid. Returns an error message or null. */
export async function deleteTx(id: string): Promise<string | null> {
  const tx = findById('transactions', id)
  if (!tx) return null
  const err = checkLedger(assetTxs(tx.assetId), { delId: id })
  if (err) return `This transaction can't be deleted: later records depend on it. ${err}`
  await commit([{ c: 'transactions', del: [id] }])
  await autoSnapshot()
  toast('Transaction deleted', 'ok', {
    label: 'Undo',
    run: async () => {
      await commit([{ c: 'transactions', put: [tx] }])
      await autoSnapshot()
    },
  })
  return null
}

// ---------- rates ----------

export function ratesMap(): Rates {
  const r: Rates = {}
  for (const x of data.rates) r[x.currency] = D(x.rate)
  return r
}

export async function setRate(currency: string, rate: string | null) {
  const id = `rate-${currency}`
  if (rate === null) return void (await commit([{ c: 'rates', del: [id] }]))
  const prev = findById('rates', id)
  const now = nowISO()
  const rec: ExchangeRate = { id, currency, rate, date: todayISO(), createdAt: prev?.createdAt ?? now, updatedAt: now }
  await commit([{ c: 'rates', put: [rec] }])
}

// ---------- snapshots ----------

/** Per-currency figures for a snapshot (no conversion: each currency on its own). */
export function snapshotValues(d: AppData = data): PortfolioSnapshot['values'] {
  const sums = summarizeAll(d.assets, d.transactions)
  const out: PortfolioSnapshot['values'] = {}
  if (!d.assets.length) return out
  for (const cur of currenciesOf(d.assets, prefs.baseCurrency)) {
    const own = sums.filter((s) => s.asset.currency === cur)
    if (!own.length) continue
    const t = totalsIn(own, cur, cur, {}, { includeArchived: true })
    out[cur] = {
      value: toDec(t.value), costBasis: toDec(t.costBasis), unrealized: toDec(t.unrealized), realized: toDec(t.realized),
      income: toDec(t.income), fees: toDec(t.feesTotal), assets: t.assets,
    }
  }
  return out
}

/** Keep one automatic snapshot per day, refreshed whenever portfolio records change. Past days are never touched. */
export async function autoSnapshot() {
  if (!data.assets.length) return
  const date = todayISO()
  const id = `auto-${date}`
  const values = snapshotValues()
  const prev = findById('snapshots', id)
  if (prev && JSON.stringify(prev.values) === JSON.stringify(values)) return
  const now = nowISO()
  await commit([{ c: 'snapshots', put: [{ id, date, kind: 'auto', note: '', values, createdAt: prev?.createdAt ?? now, updatedAt: now }] }])
}

export async function manualSnapshot(note: string) {
  const now = nowISO()
  const s: PortfolioSnapshot = { id: uid(), date: todayISO(), kind: 'manual', note: note.trim().slice(0, 300), values: snapshotValues(), createdAt: now, updatedAt: now }
  await commit([{ c: 'snapshots', put: [s] }])
  return s
}

// ---------- goals ----------

export async function updateGoalProgress(goalId: string, amount: string, note: string, date = todayISO()) {
  const g = findById('goals', goalId)
  if (!g) return
  const reached = D(amount).gte(D(g.targetAmount))
  const next: InvestmentGoal = {
    ...g,
    currentAmount: amount,
    history: [...g.history, { id: uid(), date, amount, note: note.trim().slice(0, 300) }].slice(-500),
    achievedAt: reached ? g.achievedAt || nowISO() : '',
    updatedAt: nowISO(),
  }
  await commit([{ c: 'goals', put: [next] }])
  if (reached && !g.achievedAt) toast('Goal reached. Take a moment to note what got you here.')
}

// ---------- lessons ----------

export const lessonState = (lessonId: string) => data.lessons.find((l) => l.lessonId === lessonId)

export async function updateLesson(lessonId: string, patch: Partial<Pick<LessonProgress, 'completedAt' | 'favorite' | 'reflection'>>) {
  const prev = lessonState(lessonId)
  const now = nowISO()
  const rec: LessonProgress = {
    id: prev?.id ?? `lesson-${lessonId}`, lessonId, completedAt: prev?.completedAt ?? '', favorite: prev?.favorite ?? false, reflection: prev?.reflection ?? '',
    createdAt: prev?.createdAt ?? now, updatedAt: now, ...patch,
  }
  await commit([{ c: 'lessons', put: [rec] }])
}

// ---------- reflections ----------

export async function saveReflection(r: Omit<DailyReflection, 'id' | 'createdAt' | 'updatedAt'>) {
  const prev = data.reflections.find((x) => x.date === r.date)
  const now = nowISO()
  await commit([{ c: 'reflections', put: [{ ...r, id: prev?.id ?? `refl-${r.date}`, createdAt: prev?.createdAt ?? now, updatedAt: now }] }])
}

// ---------- rules ----------

export async function reorderRules(ids: string[]) {
  const now = nowISO()
  const put = ids.flatMap((id, i) => {
    const r = findById('rules', id)
    return r && r.order !== i ? [{ ...r, order: i, updatedAt: now }] : []
  })
  if (put.length) await commit([{ c: 'rules', put }])
}

// ---------- import / erase ----------

export async function replaceData(next: AppData, patch?: Partial<UserPreferences>) {
  await replaceAll(next)
  data = next
  if (patch) setPrefs(patch)
  emit()
  await autoSnapshot()
}

export async function eraseAll() {
  await replaceAll(emptyData())
  data = emptyData()
  setPrefs({ seeded: false })
  await seedDefaults()
  emit()
}
