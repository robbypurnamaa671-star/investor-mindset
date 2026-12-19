import type {
  AssetCategory, DecisionStatus, DecisionType, GoalCategory, IncomeType, JournalCategory, KnowledgeCategory, ReadingStatus, TxType,
} from '../types/models'

export const CATEGORY_LABEL: Record<AssetCategory, string> = {
  stocks: 'Stocks', crypto: 'Cryptocurrency', mutualFunds: 'Mutual Funds', gold: 'Gold', etfs: 'ETFs', bonds: 'Bonds',
  silver: 'Silver', realEstate: 'Real Estate', cash: 'Cash', other: 'Other',
}

/** Default unit label per category (editable on each asset). */
export const CATEGORY_UNIT: Record<AssetCategory, string> = {
  stocks: 'shares', crypto: 'units', mutualFunds: 'units', gold: 'g', etfs: 'units', bonds: 'units', silver: 'g', realEstate: 'property', cash: '', other: 'units',
}

/** Categorical colors in a fixed order (validated for colour-vision deficiency on both surfaces). Cash and Other are neutral greys. */
export const CATEGORY_COLOR: Record<AssetCategory, { light: string; dark: string }> = {
  stocks: { light: '#257de0', dark: '#338ced' },
  crypto: { light: '#f47230', dark: '#e76624' },
  mutualFunds: { light: '#00b894', dark: '#00a888' },
  gold: { light: '#f2a600', dark: '#d28e05' },
  etfs: { light: '#ee7fac', dark: '#e24d8b' },
  bonds: { light: '#008a17', dark: '#0aac23' },
  silver: { light: '#6a4ce2', dark: '#9887ef' },
  realEstate: { light: '#ec4647', dark: '#eb6263' },
  cash: { light: '#87918c', dark: '#8f9a95' },
  other: { light: '#c3c8c3', dark: '#5f6a65' },
}

export const TX_LABEL: Record<TxType, string> = {
  buy: 'Buy', sell: 'Sell', deposit: 'Deposit', withdrawal: 'Withdrawal', dividend: 'Dividend', interest: 'Interest', fee: 'Fee', adjustment: 'Adjustment',
}

export const TX_HINT: Record<TxType, string> = {
  buy: 'You bought units at a price. Adds units and cost.',
  sell: 'You sold units. Realized profit or loss is calculated from your average cost.',
  deposit: 'Money or units moved in without a market purchase (e.g. adding cash, transferring in). Adds units at the cost you enter.',
  withdrawal: 'Money or units moved out (e.g. cash taken out, transfer to another account). Removes units at average cost; not a gain or loss.',
  dividend: 'A dividend paid to you. Counted as investment income.',
  interest: 'Interest paid to you (bonds, savings, deposits). Counted as investment income.',
  fee: 'A standalone cost such as custody, admin or platform fees.',
  adjustment: 'Change the unit count without money: splits, bonus units, corrections. Cost stays the same.',
}

export const JOURNAL_LABEL: Record<JournalCategory, string> = {
  thesis: 'Investment Thesis', observation: 'Market Observation', lesson: 'Financial Lesson', decision: 'Investment Decision',
  mistake: 'Mistake and Reflection', strategy: 'Personal Strategy', economic: 'Economic Observation', longTerm: 'Long-Term Goals',
}

export const JOURNAL_PROMPTS = [
  'Why am I interested in this investment?',
  'What is my investment thesis?',
  'What could make my investment thesis wrong?',
  'Am I making this decision based on research or emotion?',
  'What risks am I overlooking?',
  'Would I still believe in this investment five years from now?',
  'What did I learn from my latest investment decision?',
  'Am I reacting to short-term market movements?',
  'What would make me reconsider my position?',
]

export const DECISION_LABEL: Record<DecisionType, string> = { buy: 'Buy', sell: 'Sell', hold: 'Hold', watch: 'Watch' }
export const STATUS_LABEL: Record<DecisionStatus, string> = {
  pending: 'Pending', executed: 'Executed', review: 'Under Review', completed: 'Completed', cancelled: 'Cancelled',
}

export const GOAL_LABEL: Record<GoalCategory, string> = {
  portfolio: 'Portfolio size', emergency: 'Emergency fund', gold: 'Gold / precious metals', crypto: 'Crypto holding', income: 'Passive income',
  diversification: 'Diversification', savings: 'Savings', other: 'Other',
}

export const KNOWLEDGE_LABEL: Record<KnowledgeCategory, string> = {
  concept: 'Investment concept', definition: 'Financial definition', economic: 'Economic term', strategy: 'Personal strategy',
  book: 'Book notes', investor: 'Lessons from investors', principle: 'Financial principle',
}

export const INCOME_LABEL: Record<IncomeType, string> = {
  dividend: 'Dividend', bondInterest: 'Bond interest', savingsInterest: 'Savings interest', rental: 'Rental income', other: 'Other income',
}

export const READING_LABEL: Record<ReadingStatus, string> = { want: 'Want to read', reading: 'Reading', finished: 'Finished' }

export const COMMON_CURRENCIES = ['IDR', 'USD', 'EUR', 'SGD', 'GBP', 'JPY', 'AUD', 'MYR']

export const MINDSET_REMINDERS = [
  'Time in the market is built one patient decision at a time.',
  'Price is what you pay. Value is what you understand.',
  'If you cannot explain why you own it, you do not yet own it with conviction.',
  'A plan written on a calm day protects you on a volatile one.',
  'Risk first, return second.',
  'You do not need to act on every market move. Doing nothing is a decision too.',
  'Diversification is admitting you cannot predict everything.',
  'Your best investment tool is a record of why you decided.',
  'Compounding rewards consistency far more than brilliance.',
  'Never invest money you will need in the next few years.',
  'Your edge is patience, not speed.',
  'Separate the quality of a decision from the luck of its outcome.',
  'Fear and greed are loud. Your rules should be louder.',
  'Write down what would prove you wrong before you buy.',
  'A missed opportunity costs nothing. A misunderstood risk can cost a lot.',
  'Review your thesis, not just your price.',
  'Learn from mistakes while they are small.',
  'Wealth is built slowly and lost quickly. Protect the downside.',
  'Read more than you trade.',
  'The market is open every day. You do not have to be.',
]

export const SUGGESTED_RULES = [
  'Never invest in something I do not understand.',
  'Always evaluate downside risk.',
  'Never make investment decisions based solely on social media.',
  'Avoid investing money needed for immediate expenses.',
  'Research before purchasing.',
  'Keep an emergency fund separate from investments.',
  'Do not let short-term market volatility dictate long-term decisions.',
  'Review investment theses periodically.',
]

export const SUGGESTED_MILESTONES = [
  'First investment',
  'First completed investment thesis',
  'First profitable investment',
  'First dividend received',
  'First Rp10 million portfolio',
  'First completed investment book',
  'First full year of consistent investing',
  'Emergency fund completed',
]

export const DISCLAIMER =
  'Investor Mindset is a personal investment tracking and financial education tool. It does not provide financial, investment, tax, or legal advice. All investment decisions and associated risks remain the responsibility of the user.'

export const PRICE_NOTE = 'Values are based on prices you entered yourself and may not reflect actual market prices.'
