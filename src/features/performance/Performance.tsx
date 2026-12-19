import { Info, LineChart as LineIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bars, LineChart } from '../../components/charts'
import { Money, Pct, PnL, Row } from '../../components/finance'
import { Card, Empty, Notice, Section, Segmented } from '../../components/ui'
import { CATEGORY_LABEL, PRICE_NOTE } from '../../constants/labels'
import { usePortfolio } from '../../hooks/usePortfolio'
import { useData } from '../../services/store'
import { fmtMonthShort, fmtShort, todayISO } from '../../utils/date'
import { D, fmtMoney, toChartNumber, ZERO } from '../../utils/decimal'
import { capitalOverTime, CATEGORY_ORDER, monthlySummary, totalsIn } from '../../utils/portfolio'

export default function Performance() {
  const nav = useNavigate()
  const d = useData()
  const [cur, setCur] = useState<string | undefined>()
  const { sums, totals, currency, currencies, base, rates } = usePortfolio(cur)
  const own = useMemo(() => d.assets.filter((a) => a.currency === currency), [d.assets, currency])
  const months = useMemo(() => monthlySummary(own, d.transactions, currency).slice(0, 12).reverse(), [own, d.transactions, currency])
  const capital = useMemo(() => capitalOverTime(own, d.transactions, currency, todayISO()).slice(-24), [own, d.transactions, currency])
  const snaps = useMemo(
    () => [...d.snapshots].filter((s) => s.values[currency]).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)),
    [d.snapshots, currency],
  )
  const cats = useMemo(
    () =>
      CATEGORY_ORDER.flatMap((c) => {
        const list = sums.filter((s) => s.asset.category === c)
        if (!list.length) return []
        const t = totalsIn(list, currency, base, rates)
        return t.costBasis.gt(0) || t.realized.abs().gt(0) || t.income.gt(0) ? [{ c, t }] : []
      }),
    [sums, currency, base, rates],
  )
  const fmt = (v: number) => fmtMoney(String(v), currency, { compact: true })

  if (!d.transactions.length)
    return <Empty icon={<LineIcon size={28} />} title="Performance appears after your first transaction" text="Realized and unrealized results, income and fees are calculated from what you record." />

  const assetRows = sums.filter((s) => s.asset.currency === currency && s.h.txCount > 0).sort((a, b) => b.netResult.cmp(a.netResult))

  return (
    <>
      {currencies.length > 1 && <Segmented className="mb-3" value={currency} onChange={setCur} options={currencies.map((c) => ({ value: c, label: c }))} />}
      <Card className="mb-4">
        <p className="text-xs text-muted">Current estimated portfolio value</p>
        <p className="text-[1.75rem] font-bold leading-tight tracking-tight"><Money v={totals.value} cur={currency} /></p>
        <div className="mt-3">
          <Row label="Invested capital" hint="Cost of current holdings, purchase fees included"><Money v={totals.costBasis} cur={currency} /></Row>
          <Row label="Unrealized gain or loss" hint="On paper: estimated value − invested capital"><PnL v={totals.unrealized} cur={currency} pct={totals.unrealizedPct} /></Row>
          <Row label="Realized gain or loss" hint="Locked in by sales, after sale fees"><PnL v={totals.realized} cur={currency} /></Row>
          <Row label="Dividends &amp; interest" hint="Investment income, before withholding"><Money v={totals.income} cur={currency} /></Row>
          <Row label="Standalone fees &amp; withholding" hint="Costs not already inside a purchase or sale"><Money v={totals.expenses.times(-1)} cur={currency} /></Row>
          <Row label="Net investment result" hint="Unrealized + realized + income − standalone fees"><PnL v={totals.netResult} cur={currency} /></Row>
          <Row label="Overall return" hint="Net result ÷ money put in (simple return)"><Pct v={totals.simpleReturn} /></Row>
        </div>
      </Card>

      <Section title="Money in and out (not returns)">
        <Card>
          <Row label="Bought and deposited" hint="Including purchase fees"><Money v={totals.contributed} cur={currency} /></Row>
          <Row label="…of which deposits / transfers in"><Money v={totals.deposited} cur={currency} /></Row>
          <Row label="Received from sales" hint="After sale fees"><Money v={totals.proceeds} cur={currency} /></Row>
          <Row label="Withdrawn / transferred out" hint="At average cost"><Money v={totals.withdrawn} cur={currency} /></Row>
          <Row label="All fees paid" hint="Purchase, sale, income and standalone fees"><Money v={totals.feesTotal} cur={currency} /></Row>
        </Card>
        <Notice className="mt-3" icon={<Info size={18} />}>
          Deposits and withdrawals move money; they are never counted as gains or losses. The overall return is a simple return, not a time-weighted or money-weighted rate, so it does not account for when money was added.{' '}
          <button type="button" className="font-semibold underline" onClick={() => nav('/settings/calculations')}>How calculations work</button>
        </Notice>
      </Section>

      {snaps.length >= 2 ? (
        <Section title="Portfolio value over time">
          <Card>
            <LineChart
              title={`Portfolio value and invested capital over time, ${currency}`}
              labels={snaps.map((s) => fmtShort(s.date))}
              series={[
                { name: 'Value', color: 'var(--chart)', values: snaps.map((s) => toChartNumber(D(s.values[currency].value))) },
                { name: 'Capital', color: 'var(--chart-2)', values: snaps.map((s) => toChartNumber(D(s.values[currency].costBasis))), dashed: true },
              ]}
              format={fmt}
            />
            <p className="mt-2 text-xs text-muted">From daily snapshots of the prices you had entered at the time. Past values are never re-priced.</p>
          </Card>
        </Section>
      ) : (
        <Section title="Portfolio value over time">
          <Notice>The value chart builds up from snapshots: one is saved automatically each day you use the app, and you can add your own under Snapshots.</Notice>
        </Section>
      )}

      {capital.length >= 2 && (
        <Section title="Invested capital over time">
          <Card>
            <LineChart title={`Invested capital at each month end, ${currency}`} labels={capital.map((c) => fmtMonthShort(c.month))} series={[{ name: 'Capital', color: 'var(--chart)', values: capital.map((c) => toChartNumber(c.capital)) }]} format={fmt} />
          </Card>
        </Section>
      )}

      {months.length > 0 && (
        <>
          <Section title="Monthly contributions">
            <Card>
              <Bars title={`Money invested per month (buys and deposits), ${currency}`} labels={months.map((m) => fmtMonthShort(m.month))} values={months.map((m) => toChartNumber(m.bought.plus(m.deposited)))} format={fmt} />
            </Card>
          </Section>
          {months.some((m) => !m.realized.eq(0)) && (
            <Section title="Realized gain or loss by month">
              <Card>
                <Bars title={`Realized gain or loss per month, ${currency}`} labels={months.map((m) => fmtMonthShort(m.month))} values={months.map((m) => toChartNumber(m.realized))} format={fmt} />
              </Card>
            </Section>
          )}
        </>
      )}

      {cats.length > 0 && (
        <Section title="Performance by category">
          <Card className="p-0">
            {cats.map(({ c, t }) => (
              <div key={c} className="flex items-center gap-3 border-b border-line/60 px-4 py-2.5 last:border-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: `var(--cat-${c})` }} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{CATEGORY_LABEL[c]}</span>
                  <span className="block text-xs text-muted">Capital <Money v={t.costBasis} cur={currency} /> · Realized <Money v={t.realized} cur={currency} signed /></span>
                </span>
                <Pct v={t.unrealizedPct} className="text-sm" />
              </div>
            ))}
          </Card>
        </Section>
      )}

      <Section title="Asset-level performance">
        <Card className="p-0">
          {assetRows.map((s) => (
            <button key={s.asset.id} type="button" onClick={() => nav(`/asset/${s.asset.id}`)} className="w-full border-b border-line/60 px-4 py-2.5 text-left last:border-0 active:bg-surface-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{s.asset.name}</span>
                <PnL v={s.netResult} cur={currency} className="text-sm" />
              </div>
              <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
                <span>Unrealized {s.unrealizedPct ? <Pct v={s.unrealizedPct} className="text-xs" /> : '—'}</span>
                <span>Realized <Money v={s.h.realized} cur={currency} signed /></span>
                {s.h.income.gt(ZERO) && <span>Income <Money v={s.h.income} cur={currency} /></span>}
              </div>
            </button>
          ))}
        </Card>
        <p className="mt-2 text-xs text-muted">Net result per asset. {PRICE_NOTE}</p>
      </Section>
    </>
  )
}
