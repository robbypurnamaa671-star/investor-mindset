// Record validation. Used when loading from IndexedDB and when importing a backup:
// invalid records are dropped (and counted), valid ones are normalised.
// Relationships are checked too: transactions of a missing asset are dropped, and
// a ledger that would hold negative units is rejected as a whole for that asset.
import {
  ASSET_CATEGORIES, COLLECTIONS, DECISION_STATUSES, DECISION_TYPES, GOAL_CATEGORIES, INCOME_TYPES, JOURNAL_CATEGORIES, KNOWLEDGE_CATEGORIES,
  READING_STATUSES, REFLECTION_QUESTIONS, TX_TYPES,
  type AppData, type DailyReflection, type DecisionReview, type ExchangeRate, type GoalProgress, type InvestmentAsset, type InvestmentDecision,
  type InvestmentGoal, type InvestmentJournal, type InvestmentRule, type InvestmentTransaction, type KnowledgeEntry, type LessonProgress,
  type Milestone, type PassiveIncomeRecord, type PortfolioSnapshot, type ReadingItem, type WatchlistItem, type YesNo,
} from '../types/models'
import { isISODate } from '../utils/date'
import { isDec } from '../utils/decimal'
import { replay } from '../utils/portfolio'
import { emptyData } from './db'
import { cleanCurrency } from './prefs'

export const LIMITS = {
  name: 120, symbol: 20, unit: 20, notes: 5000, title: 160, body: 20000, tag: 30, tags: 12, field: 4000, rule: 300, short: 300,
}

type R = Record<string, unknown>
const isObj = (v: unknown): v is R => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const isTs = (v: unknown): v is string => typeof v === 'string' && v.length >= 10 && !Number.isNaN(Date.parse(v))
const ts = (v: unknown, d: string) => (isTs(v) ? new Date(v).toISOString() : d)
const optTs = (v: unknown) => (isTs(v) ? new Date(v).toISOString() : '')
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null => (list.includes(v as T) ? (v as T) : null)
const id = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : null)
const date = (v: unknown) => (isISODate(v) ? v : null)
const optDate = (v: unknown) => (isISODate(v) ? v : '')
const dec = (v: unknown) => (isDec(v) ? v : null)
const optDec = (v: unknown) => (isDec(v) ? v : '')
const yn = (v: unknown): YesNo => (v === 'yes' || v === 'no' ? v : '')

export function cleanTags(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const t of v) {
    if (typeof t !== 'string') continue
    const s = t.trim().replace(/^#/, '').replace(/\s+/g, ' ').slice(0, LIMITS.tag).toLowerCase()
    if (s && !out.includes(s)) out.push(s)
    if (out.length >= LIMITS.tags) break
  }
  return out
}

function base(r: R) {
  const i = id(r.id)
  if (!i || !isTs(r.createdAt)) return null
  const createdAt = new Date(r.createdAt as string).toISOString()
  return { id: i, createdAt, updatedAt: ts(r.updatedAt, createdAt) }
}

export function cleanAsset(r: unknown): InvestmentAsset | null {
  if (!isObj(r)) return null
  const b = base(r)
  const name = str(r.name, LIMITS.name).trim()
  const currency = cleanCurrency(r.currency)
  const category = oneOf(r.category, ASSET_CATEGORIES)
  if (!b || !name || !currency || !category) return null
  return {
    ...b, name, category, currency, symbol: str(r.symbol, LIMITS.symbol).trim().toUpperCase(), unit: str(r.unit, LIMITS.unit).trim(),
    currentPrice: optDec(r.currentPrice), priceUpdatedAt: optTs(r.priceUpdatedAt), notes: str(r.notes, LIMITS.notes), archived: r.archived === true,
  }
}

export function cleanTx(r: unknown): InvestmentTransaction | null {
  if (!isObj(r)) return null
  const b = base(r)
  const type = oneOf(r.type, TX_TYPES)
  const assetId = id(r.assetId)
  const d = date(r.date)
  const quantity = isDec(r.quantity, type === 'adjustment') ? (r.quantity as string) : null
  const price = dec(r.price) ?? '0'
  const amount = dec(r.amount)
  const fee = dec(r.fee) ?? '0'
  if (!b || !type || !assetId || !d || quantity === null || amount === null) return null
  return { ...b, assetId, type, quantity, price, amount, fee, date: d, notes: str(r.notes, LIMITS.notes) }
}

export function cleanSnapshot(r: unknown): PortfolioSnapshot | null {
  if (!isObj(r)) return null
  const b = base(r)
  const d = date(r.date)
  if (!b || !d || !isObj(r.values)) return null
  const values: PortfolioSnapshot['values'] = {}
  for (const [cur, v] of Object.entries(r.values)) {
    const c = cleanCurrency(cur)
    if (!c || !isObj(v)) continue
    const signed = (x: unknown) => (isDec(x, true) ? (x as string) : '0')
    values[c] = {
      value: signed(v.value), costBasis: signed(v.costBasis), unrealized: signed(v.unrealized), realized: signed(v.realized),
      income: signed(v.income), fees: signed(v.fees), assets: typeof v.assets === 'number' && v.assets >= 0 ? Math.round(v.assets) : 0,
    }
  }
  return { ...b, date: d, kind: r.kind === 'manual' ? 'manual' : 'auto', note: str(r.note, LIMITS.short), values }
}

export function cleanJournal(r: unknown): InvestmentJournal | null {
  if (!isObj(r)) return null
  const b = base(r)
  const title = str(r.title, LIMITS.title).trim()
  const body = str(r.body, LIMITS.body)
  if (!b || (!title && !body.trim())) return null
  return {
    ...b, title, body, category: oneOf(r.category, JOURNAL_CATEGORIES) ?? 'observation', assetId: id(r.assetId) ?? '', tags: cleanTags(r.tags),
    date: date(r.date) ?? b.createdAt.slice(0, 10), favorite: r.favorite === true,
  }
}

function cleanReview(r: unknown): DecisionReview | null {
  if (!isObj(r)) return null
  const tri = (v: unknown) => (v === 'yes' || v === 'partly' || v === 'no' ? v : '')
  return {
    thesisCorrect: tri(r.thesisCorrect), whatHappened: str(r.whatHappened, LIMITS.field), overlooked: str(r.overlooked, LIMITS.field),
    soundReasoning: tri(r.soundReasoning), doDifferently: str(r.doDifferently, LIMITS.field), reviewedAt: optTs(r.reviewedAt),
  }
}

export function cleanDecision(r: unknown): InvestmentDecision | null {
  if (!isObj(r)) return null
  const b = base(r)
  const assetName = str(r.assetName, LIMITS.name).trim()
  const type = oneOf(r.type, DECISION_TYPES)
  const d = date(r.date)
  if (!b || !assetName || !type || !d) return null
  const conf = typeof r.confidence === 'number' ? Math.min(5, Math.max(1, Math.round(r.confidence))) : 3
  return {
    ...b, assetName, assetId: id(r.assetId) ?? '', type, date: d, thesis: str(r.thesis, LIMITS.field), expectedOutcome: str(r.expectedOutcome, LIMITS.field),
    risks: str(r.risks, LIMITS.field), reason: str(r.reason, LIMITS.field), confidence: conf, reviewDate: optDate(r.reviewDate),
    status: oneOf(r.status, DECISION_STATUSES) ?? 'pending', rulesReviewed: r.rulesReviewed === true, review: cleanReview(r.review),
  }
}

export function cleanGoal(r: unknown): InvestmentGoal | null {
  if (!isObj(r)) return null
  const b = base(r)
  const name = str(r.name, LIMITS.name).trim()
  const target = dec(r.targetAmount)
  const currency = typeof r.currency === 'string' ? r.currency.trim().slice(0, 12) : ''
  if (!b || !name || !target || target === '0' || !currency) return null
  const history: GoalProgress[] = Array.isArray(r.history)
    ? r.history.flatMap((h) => {
        if (!isObj(h)) return []
        const hid = id(h.id)
        const hd = date(h.date)
        const amt = dec(h.amount)
        return hid && hd && amt ? [{ id: hid, date: hd, amount: amt, note: str(h.note, LIMITS.short) }] : []
      }).slice(-500)
    : []
  return {
    ...b, name, category: oneOf(r.category, GOAL_CATEGORIES) ?? 'other', targetAmount: target, currentAmount: dec(r.currentAmount) ?? '0', currency,
    targetDate: optDate(r.targetDate), description: str(r.description, LIMITS.field), priority: oneOf(r.priority, ['high', 'medium', 'low'] as const) ?? 'medium',
    history, achievedAt: optTs(r.achievedAt),
  }
}

export function cleanKnowledge(r: unknown): KnowledgeEntry | null {
  if (!isObj(r)) return null
  const b = base(r)
  const title = str(r.title, LIMITS.title).trim()
  if (!b || !title) return null
  return {
    ...b, title, category: oneOf(r.category, KNOWLEDGE_CATEGORIES) ?? 'concept', body: str(r.body, LIMITS.body), tags: cleanTags(r.tags),
    favorite: r.favorite === true, builtin: r.builtin === true,
  }
}

export function cleanRule(r: unknown): InvestmentRule | null {
  if (!isObj(r)) return null
  const b = base(r)
  const text = str(r.text, LIMITS.rule).trim()
  if (!b || !text) return null
  return { ...b, text, detail: str(r.detail, LIMITS.field), favorite: r.favorite === true, order: typeof r.order === 'number' && Number.isFinite(r.order) ? r.order : 0 }
}

export function cleanReflection(r: unknown): DailyReflection | null {
  if (!isObj(r)) return null
  const b = base(r)
  const d = date(r.date)
  if (!b || !d) return null
  const a = isObj(r.answers) ? r.answers : {}
  const answers = Object.fromEntries(REFLECTION_QUESTIONS.map(({ key }) => [key, yn(a[key])])) as DailyReflection['answers']
  return { ...b, date: d, answers, learnedNote: str(r.learnedNote, LIMITS.field), improveTomorrow: str(r.improveTomorrow, LIMITS.field), note: str(r.note, LIMITS.field) }
}

export function cleanWatch(r: unknown): WatchlistItem | null {
  if (!isObj(r)) return null
  const b = base(r)
  const name = str(r.name, LIMITS.name).trim()
  if (!b || !name) return null
  return {
    ...b, name, symbol: str(r.symbol, LIMITS.symbol).trim().toUpperCase(), category: oneOf(r.category, ASSET_CATEGORIES) ?? 'stocks',
    currency: cleanCurrency(r.currency) ?? 'IDR', estimatedPrice: optDec(r.estimatedPrice), targetPrice: optDec(r.targetPrice), priceUpdatedAt: optTs(r.priceUpdatedAt),
    reason: str(r.reason, LIMITS.field), notes: str(r.notes, LIMITS.notes),
  }
}

export function cleanIncome(r: unknown): PassiveIncomeRecord | null {
  if (!isObj(r)) return null
  const b = base(r)
  const amount = dec(r.amount)
  const currency = cleanCurrency(r.currency)
  const d = date(r.date)
  if (!b || !amount || amount === '0' || !currency || !d) return null
  return { ...b, type: oneOf(r.type, INCOME_TYPES) ?? 'other', source: str(r.source, LIMITS.name).trim(), amount, currency, date: d, notes: str(r.notes, LIMITS.field) }
}

export function cleanReading(r: unknown): ReadingItem | null {
  if (!isObj(r)) return null
  const b = base(r)
  const title = str(r.title, LIMITS.title).trim()
  if (!b || !title) return null
  return { ...b, title, author: str(r.author, LIMITS.name).trim(), status: oneOf(r.status, READING_STATUSES) ?? 'want', notes: str(r.notes, LIMITS.field), lessons: str(r.lessons, LIMITS.field) }
}

export function cleanMilestone(r: unknown): Milestone | null {
  if (!isObj(r)) return null
  const b = base(r)
  const title = str(r.title, LIMITS.title).trim()
  const d = date(r.date)
  if (!b || !title || !d) return null
  return { ...b, title, date: d, note: str(r.note, LIMITS.field) }
}

export function cleanLesson(r: unknown): LessonProgress | null {
  if (!isObj(r)) return null
  const b = base(r)
  const lessonId = id(r.lessonId)
  if (!b || !lessonId) return null
  return { ...b, lessonId, completedAt: optTs(r.completedAt), favorite: r.favorite === true, reflection: str(r.reflection, LIMITS.field) }
}

export function cleanRate(r: unknown): ExchangeRate | null {
  if (!isObj(r)) return null
  const b = base(r)
  const currency = cleanCurrency(r.currency)
  const rate = dec(r.rate)
  if (!b || !currency || !rate || rate === '0') return null
  return { ...b, currency, rate, date: date(r.date) ?? b.updatedAt.slice(0, 10) }
}

const CLEANERS: { [K in keyof AppData]: (r: unknown) => AppData[K][number] | null } = {
  assets: cleanAsset, transactions: cleanTx, snapshots: cleanSnapshot, journal: cleanJournal, decisions: cleanDecision, goals: cleanGoal,
  knowledge: cleanKnowledge, rules: cleanRule, reflections: cleanReflection, watchlist: cleanWatch, income: cleanIncome, reading: cleanReading,
  milestones: cleanMilestone, lessons: cleanLesson, rates: cleanRate,
}

/** Validate a whole data set. Returns clean data and how many records were dropped. */
export function sanitizeData(raw: unknown): { data: AppData; dropped: number; problems: string[] } {
  const data = emptyData()
  const problems: string[] = []
  let dropped = 0
  const src = isObj(raw) ? raw : {}
  for (const c of COLLECTIONS) {
    const list = Array.isArray(src[c]) ? (src[c] as unknown[]) : []
    const seen = new Set<string>()
    const out: unknown[] = []
    for (const r of list) {
      const v = (CLEANERS[c] as (r: unknown) => { id: string } | null)(r)
      if (!v || seen.has(v.id)) {
        dropped++
        continue
      }
      seen.add(v.id)
      out.push(v)
    }
    ;(data as unknown as Record<string, unknown[]>)[c] = out
  }
  // Relationships
  const assetIds = new Set(data.assets.map((a) => a.id))
  const before = data.transactions.length
  data.transactions = data.transactions.filter((t) => assetIds.has(t.assetId))
  if (data.transactions.length < before) {
    dropped += before - data.transactions.length
    problems.push(`${before - data.transactions.length} transaction(s) pointed at a missing asset.`)
  }
  // Ledger consistency: an asset whose history is impossible (negative units) keeps
  // its records but is reported, so nothing is silently rewritten.
  for (const a of data.assets) {
    const r = replay(data.transactions.filter((t) => t.assetId === a.id))
    if (!r.ok) problems.push(`${a.name}: ${r.error.message}`)
  }
  for (const j of data.journal) if (j.assetId && !assetIds.has(j.assetId)) j.assetId = ''
  for (const d of data.decisions) if (d.assetId && !assetIds.has(d.assetId)) d.assetId = ''
  // One reflection per day: keep the newest.
  const byDay = new Map<string, DailyReflection>()
  for (const r of data.reflections) {
    const cur = byDay.get(r.date)
    if (!cur || cur.updatedAt < r.updatedAt) byDay.set(r.date, r)
  }
  if (byDay.size < data.reflections.length) {
    dropped += data.reflections.length - byDay.size
    data.reflections = [...byDay.values()]
  }
  return { data, dropped, problems }
}
