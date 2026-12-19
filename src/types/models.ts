// Data models. Every money, price and quantity value is stored as a decimal
// string (e.g. "0.00125", "15250.5") and only ever calculated with big.js, so no
// binary floating-point rounding enters the records or the totals.

export type Dec = string

export interface BaseRecord {
  id: string
  createdAt: string
  updatedAt: string
}

export const ASSET_CATEGORIES = ['stocks', 'crypto', 'mutualFunds', 'gold', 'etfs', 'bonds', 'silver', 'realEstate', 'cash', 'other'] as const
export type AssetCategory = (typeof ASSET_CATEGORIES)[number]

export interface InvestmentAsset extends BaseRecord {
  name: string
  symbol: string
  category: AssetCategory
  currency: string
  /** Unit label shown next to quantities, e.g. "shares", "g", "BTC", "units". */
  unit: string
  /** Manually entered estimated price per unit; '' when never entered. */
  currentPrice: Dec
  /** ISO timestamp of the last manual price update. */
  priceUpdatedAt: string
  notes: string
  archived: boolean
}

export const TX_TYPES = ['buy', 'sell', 'deposit', 'withdrawal', 'dividend', 'interest', 'fee', 'adjustment'] as const
export type TxType = (typeof TX_TYPES)[number]

export interface InvestmentTransaction extends BaseRecord {
  assetId: string
  type: TxType
  /** Units. Buy/sell/deposit/withdrawal: > 0. Adjustment: signed change. Income/fee: '0'. */
  quantity: Dec
  /** Price per unit. Buy/sell/deposit: required. Withdrawal: optional (record only). */
  price: Dec
  /** Gross amount. Trades: quantity × price. Dividend/interest/fee: the amount entered. */
  amount: Dec
  /** Fee paid on this transaction (>= 0). */
  fee: Dec
  /** Calendar date YYYY-MM-DD. */
  date: string
  notes: string
}

export interface PortfolioSnapshot extends BaseRecord {
  date: string
  kind: 'auto' | 'manual'
  note: string
  /** Per-currency figures as of the snapshot. */
  values: Record<string, { value: Dec; costBasis: Dec; unrealized: Dec; realized: Dec; income: Dec; fees: Dec; assets: number }>
}

export const JOURNAL_CATEGORIES = ['thesis', 'observation', 'lesson', 'decision', 'mistake', 'strategy', 'economic', 'longTerm'] as const
export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number]

export interface InvestmentJournal extends BaseRecord {
  title: string
  body: string
  category: JournalCategory
  assetId: string
  tags: string[]
  date: string
  favorite: boolean
}

export const DECISION_TYPES = ['buy', 'sell', 'hold', 'watch'] as const
export type DecisionType = (typeof DECISION_TYPES)[number]
export const DECISION_STATUSES = ['pending', 'executed', 'review', 'completed', 'cancelled'] as const
export type DecisionStatus = (typeof DECISION_STATUSES)[number]

export interface DecisionReview {
  thesisCorrect: 'yes' | 'partly' | 'no' | ''
  whatHappened: string
  overlooked: string
  soundReasoning: 'yes' | 'partly' | 'no' | ''
  doDifferently: string
  reviewedAt: string
}

export interface InvestmentDecision extends BaseRecord {
  assetName: string
  assetId: string
  type: DecisionType
  date: string
  thesis: string
  expectedOutcome: string
  risks: string
  reason: string
  confidence: number
  reviewDate: string
  status: DecisionStatus
  rulesReviewed: boolean
  review: DecisionReview | null
}

export const GOAL_CATEGORIES = ['portfolio', 'emergency', 'gold', 'crypto', 'income', 'diversification', 'savings', 'other'] as const
export type GoalCategory = (typeof GOAL_CATEGORIES)[number]

export interface GoalProgress {
  id: string
  date: string
  amount: Dec
  note: string
}

export interface InvestmentGoal extends BaseRecord {
  name: string
  category: GoalCategory
  targetAmount: Dec
  currentAmount: Dec
  /** Currency code or a unit such as "g" or "BTC". */
  currency: string
  targetDate: string
  description: string
  priority: 'high' | 'medium' | 'low'
  history: GoalProgress[]
  achievedAt: string
}

export const KNOWLEDGE_CATEGORIES = ['concept', 'definition', 'economic', 'strategy', 'book', 'investor', 'principle'] as const
export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number]

export interface KnowledgeEntry extends BaseRecord {
  title: string
  category: KnowledgeCategory
  body: string
  tags: string[]
  favorite: boolean
  builtin: boolean
}

export interface InvestmentRule extends BaseRecord {
  text: string
  detail: string
  favorite: boolean
  order: number
}

export const REFLECTION_QUESTIONS = [
  { key: 'learned', q: 'Did I learn something about investing today?' },
  { key: 'emotional', q: 'Did I make an emotional financial decision?' },
  { key: 'followedStrategy', q: 'Did I follow my investment strategy?' },
  { key: 'researched', q: 'Did I spend enough time researching?' },
  { key: 'avoidedSpeculation', q: 'Did I avoid unnecessary speculation?' },
] as const
export type ReflectionKey = (typeof REFLECTION_QUESTIONS)[number]['key']
export type YesNo = 'yes' | 'no' | ''

export interface DailyReflection extends BaseRecord {
  date: string
  answers: Record<ReflectionKey, YesNo>
  learnedNote: string
  improveTomorrow: string
  note: string
}

export interface WatchlistItem extends BaseRecord {
  name: string
  symbol: string
  category: AssetCategory
  currency: string
  estimatedPrice: Dec
  targetPrice: Dec
  priceUpdatedAt: string
  reason: string
  notes: string
}

export const INCOME_TYPES = ['dividend', 'bondInterest', 'savingsInterest', 'rental', 'other'] as const
export type IncomeType = (typeof INCOME_TYPES)[number]

export interface PassiveIncomeRecord extends BaseRecord {
  type: IncomeType
  source: string
  amount: Dec
  currency: string
  date: string
  notes: string
}

export const READING_STATUSES = ['want', 'reading', 'finished'] as const
export type ReadingStatus = (typeof READING_STATUSES)[number]

export interface ReadingItem extends BaseRecord {
  title: string
  author: string
  status: ReadingStatus
  notes: string
  lessons: string
}

export interface Milestone extends BaseRecord {
  title: string
  date: string
  note: string
}

export interface LessonProgress extends BaseRecord {
  lessonId: string
  completedAt: string
  favorite: boolean
  reflection: string
}

/** A manually entered exchange rate: 1 unit of `currency` = `rate` units of the base currency. */
export interface ExchangeRate extends BaseRecord {
  currency: string
  rate: Dec
  date: string
}

export const COLLECTIONS = [
  'assets', 'transactions', 'snapshots', 'journal', 'decisions', 'goals', 'knowledge', 'rules', 'reflections',
  'watchlist', 'income', 'reading', 'milestones', 'lessons', 'rates',
] as const
export type CollectionName = (typeof COLLECTIONS)[number]

export interface AppData {
  assets: InvestmentAsset[]
  transactions: InvestmentTransaction[]
  snapshots: PortfolioSnapshot[]
  journal: InvestmentJournal[]
  decisions: InvestmentDecision[]
  goals: InvestmentGoal[]
  knowledge: KnowledgeEntry[]
  rules: InvestmentRule[]
  reflections: DailyReflection[]
  watchlist: WatchlistItem[]
  income: PassiveIncomeRecord[]
  reading: ReadingItem[]
  milestones: Milestone[]
  lessons: LessonProgress[]
  rates: ExchangeRate[]
}

export interface UserPreferences {
  theme: 'system' | 'light' | 'dark'
  fontSize: 'small' | 'default' | 'large' | 'xlarge'
  reducedMotion: boolean
  onboarded: boolean
  name: string
  baseCurrency: string
  /** 'id' = 1.234.567,89 · 'en' = 1,234,567.89 */
  numberStyle: 'id' | 'en'
  hideValues: boolean
  seeded: boolean
  disclaimerAccepted: boolean
}
