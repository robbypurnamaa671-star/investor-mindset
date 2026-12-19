import {
  ArrowLeftRight, CalendarCheck, ChevronRight, ClipboardCheck, Eye, EyeOff, LayoutGrid, NotebookPen, Plus, Quote, Scale, Settings, Sparkles, Target, WalletCards,
} from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { ShareBar } from '../../components/charts'
import { Money, PnL } from '../../components/finance'
import { Logo } from '../../components/Logo'
import { Badge, Button, Card, Empty, IconButton, Notice, ProgressBar, Section } from '../../components/ui'
import { CATEGORY_LABEL, MINDSET_REMINDERS, PRICE_NOTE } from '../../constants/labels'
import { usePortfolio } from '../../hooks/usePortfolio'
import { setPrefs, useData, usePrefs } from '../../services/store'
import { daysBetween, fmtDate, fmtLong, todayISO } from '../../utils/date'
import { fmtNum, fmtPct, type Big } from '../../utils/decimal'
import { allocation, roundedPercents } from '../../utils/portfolio'
import { goalProgress } from '../../utils/goals'
import { TxRow } from '../transactions/TxRow'

function greeting(h = new Date().getHours()) {
  if (h < 11) return 'Good morning'
  if (h < 15) return 'Good afternoon'
  if (h < 19) return 'Good evening'
  return 'Good night'
}

export function dailyReminder(today = todayISO()) {
  const n = Math.abs(daysBetween('2026-01-01', today))
  return MINDSET_REMINDERS[n % MINDSET_REMINDERS.length]
}

export default function HomeScreen() {
  const nav = useNavigate()
  const d = useData()
  const prefs = usePrefs()
  const { sums, totals, currency, base, rates } = usePortfolio()
  const today = todayISO()
  const hasAssets = d.assets.length > 0
  const alloc = useMemo(() => allocation(sums, 'category', 'value', currency, base, rates, (s) => CATEGORY_LABEL[s.asset.category]), [sums, currency, base, rates])
  const pcts = roundedPercents(alloc.slices.map((s) => s.share), 1)
  const due = d.decisions.filter((x) => x.reviewDate && x.reviewDate <= today && (x.status === 'pending' || x.status === 'executed' || x.status === 'review'))
  const goals = [...d.goals].filter((g) => !g.achievedAt).sort((a, b) => ['high', 'medium', 'low'].indexOf(a.priority) - ['high', 'medium', 'low'].indexOf(b.priority)).slice(0, 3)
  const recent = [...d.transactions].sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date))).slice(0, 5)
  const reflected = d.reflections.some((r) => r.date === today)
  const stale = sums.filter((s) => s.h.quantity.gt(0) && s.asset.category !== 'cash' && (!s.asset.priceUpdatedAt || daysBetween(s.asset.priceUpdatedAt.slice(0, 10), today) > 30)).length

  return (
    <div className="min-h-full">
      <header className="pt-safe">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pb-2 pt-4">
          <Logo size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">{fmtLong()}</p>
            <h1 className="line-clamp-2 text-lg font-semibold leading-tight tracking-tight">
              {greeting()}
              {prefs.name ? `, ${prefs.name}` : ''}
            </h1>
          </div>
          <IconButton label="All tools" onClick={() => nav('/more')}>
            <LayoutGrid size={20} />
          </IconButton>
          <IconButton label="Settings" onClick={() => nav('/settings')}>
            <Settings size={20} />
          </IconButton>
        </div>
      </header>
      <main className="anim-page mx-auto max-w-3xl px-4 pb-32 pt-2">
        <section className="hero mb-5 rounded-[28px] p-5 shadow-lg" aria-labelledby="journey">
          <div className="flex items-center justify-between">
            <h2 id="journey" className="text-sm font-medium text-white/80">My Investment Journey</h2>
            {hasAssets && (
              <span className="flex items-center gap-1 text-xs text-white/70">
                {totals.assets} asset{totals.assets === 1 ? '' : 's'} held
                <button
                  type="button"
                  aria-label={prefs.hideValues ? 'Show values' : 'Hide values'}
                  onClick={() => setPrefs({ hideValues: !prefs.hideValues })}
                  className="-mr-2 flex h-10 w-10 items-center justify-center rounded-xl text-white/85 active:bg-white/10"
                >
                  {prefs.hideValues ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            )}
          </div>
          {hasAssets ? (
            <>
              <p className="mt-3 text-xs text-white/70">Total estimated value</p>
              <p className="mt-0.5 text-[2rem] font-bold leading-tight tracking-tight">
                <Money v={totals.value} cur={currency} />
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-white/70">Invested capital</p>
                  <p className="font-semibold"><Money v={totals.costBasis} cur={currency} /></p>
                </div>
                <div>
                  <p className="text-xs text-white/70">Unrealized P/L</p>
                  <HeroPnL v={totals.unrealized} cur={currency} pct={totals.unrealizedPct} />
                </div>
                <div>
                  <p className="text-xs text-white/70">Realized P/L</p>
                  <HeroPnL v={totals.realized} cur={currency} />
                </div>
                <div>
                  <p className="text-xs text-white/70">Dividends &amp; interest</p>
                  <p className="font-semibold"><Money v={totals.income} cur={currency} /></p>
                </div>
              </div>
              <p className="mt-4 text-[0.6875rem] leading-snug text-white/65">{PRICE_NOTE}</p>
            </>
          ) : (
            <div className="py-3">
              <p className="mt-2 text-lg font-semibold">Your investment journey starts with your first recorded asset.</p>
              <p className="mt-1 text-sm text-white/75">Add what you own, with the price you paid. Everything stays on this device.</p>
              <Button variant="secondary" className="mt-4 border-0 bg-white text-[#173b32]" icon={<Plus size={18} />} onClick={() => nav('/asset/new')}>
                Add your first asset
              </Button>
            </div>
          )}
        </section>

        {totals.excluded.length > 0 && (
          <Notice tone="warn" className="mb-5" icon={<Scale size={18} />} title="Some assets are not in this total">
            {totals.excluded.join(', ')} assets need a manual exchange rate to be combined with {currency}.{' '}
            <button type="button" className="font-semibold underline" onClick={() => nav('/settings/rates')}>Set exchange rates</button>
          </Notice>
        )}

        <Card className="mb-5 flex gap-3">
          <Quote size={20} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Today&rsquo;s mindset</p>
            <p className="serif mt-1 text-[1.0625rem] leading-snug">{dailyReminder(today)}</p>
          </div>
        </Card>

        <Section title="Quick actions">
          <div className="grid grid-cols-4 gap-2">
            {[
              { icon: WalletCards, label: 'Add asset', to: '/asset/new' },
              { icon: ArrowLeftRight, label: 'Record', to: '/tx/new' },
              { icon: NotebookPen, label: 'Journal', to: '/journal/new' },
              { icon: ClipboardCheck, label: 'Decision', to: '/decisions/new' },
            ].map((a) => (
              <button
                key={a.to}
                type="button"
                onClick={() => nav(a.to)}
                disabled={a.to === '/tx/new' && !hasAssets}
                className="card-shadow flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line/70 bg-surface px-1 text-xs font-medium transition active:scale-95 disabled:opacity-40"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
                  <a.icon size={18} />
                </span>
                {a.label}
              </button>
            ))}
          </div>
        </Section>

        {stale > 0 && (
          <Notice tone="tip" className="mb-5" icon={<Sparkles size={18} />}>
            {stale} holding{stale === 1 ? ' has a price' : 's have prices'} older than 30 days. Update them when you review your portfolio, not every day.
          </Notice>
        )}

        {due.length > 0 && (
          <Section title="Decisions ready for review">
            <Card className="p-0">
              {due.slice(0, 3).map((x) => (
                <button key={x.id} type="button" onClick={() => nav(`/decisions/${x.id}`)} className="flex min-h-14 w-full items-center gap-3 border-b border-line/60 px-4 py-3 text-left last:border-0 active:bg-surface-2">
                  <CalendarCheck size={18} className="shrink-0 text-gold-ink" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{x.assetName}</span>
                    <span className="block text-xs text-muted">Review planned for {fmtDate(x.reviewDate)}</span>
                  </span>
                  <ChevronRight size={18} className="text-muted" />
                </button>
              ))}
            </Card>
          </Section>
        )}

        {alloc.slices.length > 0 && (
          <Section title="Portfolio allocation" action={<LinkBtn onClick={() => nav('/insights?tab=allocation')}>Details</LinkBtn>}>
            <Card>
              <ShareBar parts={alloc.slices.map((s) => ({ key: s.key, share: Number(s.share.toFixed(6)), color: `var(--cat-${s.key})`, label: s.label }))} />
              <ul className="mt-3 grid grid-cols-1 gap-y-1.5 text-sm min-[440px]:grid-cols-2 min-[440px]:gap-x-4">
                {alloc.slices.slice(0, 6).map((s, i) => (
                  <li key={s.key} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: `var(--cat-${s.key})` }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    <span className="num font-medium">{fmtNum(pcts[i], 1, 1)}%</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">By current estimated value in {currency}.</p>
            </Card>
          </Section>
        )}

        <Section title="Current goals" action={<LinkBtn onClick={() => nav('/goals')}>{d.goals.length ? 'All goals' : 'Set a goal'}</LinkBtn>}>
          {goals.length ? (
            <div className="space-y-2">
              {goals.map((g) => {
                const p = goalProgress(g)
                return (
                  <Card key={g.id} onClick={() => nav(`/goals/${g.id}`)}>
                    <div className="mb-2 flex items-center gap-2">
                      <Target size={16} className="shrink-0 text-gold-ink" />
                      <span className="min-w-0 flex-1 truncate font-medium">{g.name}</span>
                      <span className="num text-sm font-semibold">{p.pctText}</span>
                    </div>
                    <ProgressBar pct={p.pctNumber} />
                  </Card>
                )
              })}
            </div>
          ) : (
            <Empty icon={<Target size={28} />} title="No active goals" text="A clear target, like an emergency fund or a portfolio size, makes progress visible." />
          )}
        </Section>

        <Section title="Recent activity" action={d.transactions.length > 0 && <LinkBtn onClick={() => nav('/transactions')}>All transactions</LinkBtn>}>
          {recent.length ? (
            <Card className="p-0">
              {recent.map((t) => (
                <TxRow key={t.id} tx={t} showAsset />
              ))}
            </Card>
          ) : (
            <Empty icon={<ArrowLeftRight size={28} />} title="No transactions yet" text="Purchases, sales, dividends and fees you record will appear here." />
          )}
        </Section>

        <Section title="Daily reflection">
          <Card onClick={() => nav('/reflection')} className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-ink">
              <Sparkles size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{reflected ? 'Reflection saved for today' : 'Reflect on today'}</span>
              <span className="block text-xs text-muted">{reflected ? 'You can still add to it.' : 'Five quick questions. Optional, never required.'}</span>
            </span>
            {reflected ? <Badge tone="good">Done</Badge> : <ChevronRight size={18} className="text-muted" />}
          </Card>
        </Section>
      </main>
    </div>
  )
}

function HeroPnL({ v, cur, pct }: { v: Big; cur: string; pct?: Big | null }) {
  return (
    <span className="block font-semibold text-white">
      <PnL v={v} cur={cur} className="!text-white" />
      {pct !== undefined && pct !== null && <span className="num ml-1 text-xs text-white/75">{fmtPct(pct, { signed: true })}</span>}
    </span>
  )
}

export function LinkBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="min-h-9 rounded-lg px-2 text-sm font-medium text-accent-strong active:bg-surface-2">
      {children}
    </button>
  )
}
