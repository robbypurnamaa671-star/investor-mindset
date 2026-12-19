// File exports: JSON backup, CSV transaction history, CSV portfolio summary and
// a Markdown export of the investment journal. Numbers in CSV files use a plain
// "1234.56" format (no grouping) so spreadsheets read them as numbers.
import { CATEGORY_LABEL, DECISION_LABEL, JOURNAL_LABEL, STATUS_LABEL, TX_LABEL } from '../constants/labels'
import { backupFilename, buildBackup, dateStamp } from '../database/backup'
import type { AppData, InvestmentTransaction, UserPreferences } from '../types/models'
import { toCSV } from '../utils/csv'
import { fmtDate } from '../utils/date'
import { D, toDec, type Big } from '../utils/decimal'
import { groupTx, replay, sortTx, summarizeAll } from '../utils/portfolio'
import { exportFile } from './share'
import { getData, getPrefs } from './store'

const fix = (v: Big, dp = 8) => toDec(v.round(dp))

export function transactionsCSV(d: AppData, list: InvestmentTransaction[] = d.transactions): string {
  const assets = new Map(d.assets.map((a) => [a.id, a]))
  const effects = new Map<string, { realized: string; qtyAfter: string }>()
  for (const [, txs] of groupTx(d.transactions)) {
    const r = replay(txs)
    if (r.ok) for (const [id, e] of r.h.effects) effects.set(id, { realized: fix(e.realized, 2), qtyAfter: toDec(e.quantityAfter) })
  }
  const header = ['Date', 'Asset', 'Symbol', 'Category', 'Type', 'Quantity', 'Price per unit', 'Total amount', 'Fee', 'Currency', 'Realized P/L', 'Quantity after', 'Notes']
  const rows = [...list].sort(sortTx).map((t) => {
    const a = assets.get(t.assetId)
    const e = effects.get(t.id)
    return [
      t.date, a?.name ?? '', a?.symbol ?? '', a ? CATEGORY_LABEL[a.category] : '', TX_LABEL[t.type], t.quantity, t.price, t.amount, t.fee, a?.currency ?? '',
      t.type === 'sell' || (t.type === 'adjustment' && e && e.realized !== '0') ? e?.realized ?? '' : '', e?.qtyAfter ?? '', t.notes,
    ]
  })
  return toCSV([header, ...rows])
}

export function portfolioCSV(d: AppData): string {
  const sums = summarizeAll(d.assets, d.transactions)
  const header = [
    'Asset', 'Symbol', 'Category', 'Currency', 'Quantity', 'Unit', 'Average purchase price', 'Current estimated price', 'Price updated', 'Invested capital',
    'Estimated value', 'Unrealized P/L', 'Unrealized %', 'Realized P/L', 'Dividends & interest', 'Fees paid', 'Net result', 'Archived',
  ]
  const rows = sums.map((s) => [
    s.asset.name, s.asset.symbol, CATEGORY_LABEL[s.asset.category], s.asset.currency, toDec(s.h.quantity), s.asset.unit, s.h.avgCost ? fix(s.h.avgCost) : '',
    s.asset.currentPrice, s.asset.priceUpdatedAt ? s.asset.priceUpdatedAt.slice(0, 10) : '', fix(s.h.costBasis, 2), fix(s.value, 2), fix(s.unrealized, 2),
    s.unrealizedPct ? fix(s.unrealizedPct.times(100), 2) : '', fix(s.h.realized, 2), fix(s.h.income, 2), fix(s.h.feesTotal, 2), fix(s.netResult, 2), s.asset.archived ? 'Yes' : 'No',
  ])
  return toCSV([header, ...rows, [], ['Values use prices entered manually in Investor Mindset and may not reflect market prices.']])
}

export function journalMarkdown(d: AppData): string {
  const assets = new Map(d.assets.map((a) => [a.id, a.name]))
  const out: string[] = ['# Investor Mindset · Investment Journal', '', `Exported ${fmtDate(dateStamp())}`, '']
  for (const j of [...d.journal].sort((a, b) => a.date.localeCompare(b.date))) {
    out.push(`## ${j.title || 'Untitled entry'}`, '')
    const meta = [fmtDate(j.date), JOURNAL_LABEL[j.category], j.assetId ? `Asset: ${assets.get(j.assetId) ?? ''}` : '', j.tags.length ? j.tags.map((t) => `#${t}`).join(' ') : '', j.favorite ? '★' : '']
    out.push(`_${meta.filter(Boolean).join(' · ')}_`, '', j.body.trim(), '')
  }
  if (d.decisions.length) {
    out.push('# Investment Decisions', '')
    for (const x of [...d.decisions].sort((a, b) => a.date.localeCompare(b.date))) {
      out.push(`## ${DECISION_LABEL[x.type]}: ${x.assetName}`, '', `_${fmtDate(x.date)} · ${STATUS_LABEL[x.status]} · Confidence ${x.confidence}/5_`, '')
      for (const [k, v] of [['Thesis', x.thesis], ['Reason', x.reason], ['Expected outcome', x.expectedOutcome], ['Risks', x.risks]] as const) if (v.trim()) out.push(`**${k}:** ${v.trim()}`, '')
      if (x.review) {
        const r = x.review
        out.push('**Review**', '')
        for (const [k, v] of [['Thesis correct', r.thesisCorrect], ['What happened', r.whatHappened], ['Overlooked', r.overlooked], ['Sound reasoning', r.soundReasoning], ['Next time', r.doDifferently]] as const) if (v.trim()) out.push(`- ${k}: ${v.trim()}`)
        out.push('')
      }
    }
  }
  if (d.reflections.length) {
    out.push('# Daily Reflections', '')
    for (const r of [...d.reflections].sort((a, b) => a.date.localeCompare(b.date))) {
      out.push(`## ${fmtDate(r.date)}`, '')
      const lines = [r.learnedNote && `Learned: ${r.learnedNote}`, r.improveTomorrow && `Improve tomorrow: ${r.improveTomorrow}`, r.note].filter(Boolean)
      out.push(...lines.map((l) => `- ${l}`), '')
    }
  }
  return out.join('\n')
}

export const exportBackup = (d: AppData = getData(), p: UserPreferences = getPrefs()) =>
  exportFile(backupFilename(), JSON.stringify(buildBackup(d, p), null, 1), 'application/json')

export const exportTransactionsCSV = (list?: InvestmentTransaction[]) =>
  exportFile(`investor-mindset-transactions-${dateStamp()}.csv`, transactionsCSV(getData(), list), 'text/csv')

export const exportPortfolioCSV = () => exportFile(`investor-mindset-portfolio-${dateStamp()}.csv`, portfolioCSV(getData()), 'text/csv')

export const exportJournal = () => exportFile(`investor-mindset-journal-${dateStamp()}.md`, journalMarkdown(getData()), 'text/markdown')

export { D }
