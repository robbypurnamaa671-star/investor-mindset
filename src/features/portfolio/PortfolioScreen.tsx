import { ArrowLeftRight, ChartPie, ChevronRight, Scale, WalletCards } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { CategoryTag, Money, PnL, PriceAge, Row } from '../../components/finance'
import { Card, Chip, ChipRow, Empty, Fab, IconButton, Notice, Page, Section, Segmented, Select } from '../../components/ui'
import { CATEGORY_LABEL, PRICE_NOTE } from '../../constants/labels'
import { usePortfolio } from '../../hooks/usePortfolio'
import type { AssetCategory } from '../../types/models'
import { fmtPrice, fmtQty } from '../../utils/decimal'
import { CATEGORY_ORDER, type AssetSummary } from '../../utils/portfolio'
import { cx } from '../../utils/util'

type Sort = 'value' | 'name' | 'return' | 'category'

export default function PortfolioScreen() {
  const nav = useNavigate()
  const [cur, setCur] = useState<string | undefined>()
  const { sums, totals, currency, currencies } = usePortfolio(cur)
  const [cat, setCat] = useState<AssetCategory | 'all'>('all')
  const [showClosed, setShowClosed] = useState(false)
  const [sort, setSort] = useState<Sort>('value')
  const cats = CATEGORY_ORDER.filter((c) => sums.some((s) => s.asset.category === c))
  const list = useMemo(() => {
    const l = sums.filter((s) => (cat === 'all' || s.asset.category === cat) && (showClosed ? true : s.h.quantity.gt(0) || s.h.txCount === 0) && !(s.asset.archived && !showClosed))
    const by: Record<Sort, (a: AssetSummary, b: AssetSummary) => number> = {
      value: (a, b) => (a.asset.currency === b.asset.currency ? b.value.cmp(a.value) : a.asset.currency.localeCompare(b.asset.currency)),
      name: (a, b) => a.asset.name.localeCompare(b.asset.name),
      return: (a, b) => (b.unrealizedPct ?? b.value.times(0)).cmp(a.unrealizedPct ?? a.value.times(0)),
      category: (a, b) => CATEGORY_ORDER.indexOf(a.asset.category) - CATEGORY_ORDER.indexOf(b.asset.category) || a.asset.name.localeCompare(b.asset.name),
    }
    return l.sort(by[sort])
  }, [sums, cat, showClosed, sort])
  const closed = sums.filter((s) => (s.h.quantity.eq(0) && s.h.txCount > 0) || s.asset.archived).length

  return (
    <Page
      title="Portfolio"
      subtitle={sums.length ? `${totals.assets} holding${totals.assets === 1 ? '' : 's'} · prices entered by you` : undefined}
      actions={
        <>
          <IconButton label="Transactions" onClick={() => nav('/transactions')}>
            <ArrowLeftRight size={20} />
          </IconButton>
          <IconButton label="Allocation" onClick={() => nav('/insights?tab=allocation')}>
            <ChartPie size={20} />
          </IconButton>
        </>
      }
    >
      {!sums.length ? (
        <Empty
          icon={<WalletCards size={32} />}
          title="Your investment journey starts with your first recorded asset."
          text="Add a stock, fund, gold, crypto, cash or any other investment. You enter the quantity and prices yourself."
        />
      ) : (
        <>
          {currencies.length > 1 && (
            <Segmented className="mb-3" value={currency} onChange={(v) => setCur(v)} options={currencies.map((c) => ({ value: c, label: c }))} />
          )}
          <Card className="mb-4">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted">Estimated value ({currency})</p>
                <p className="text-2xl font-bold tracking-tight"><Money v={totals.value} cur={currency} /></p>
              </div>
              <PnL v={totals.unrealized} cur={currency} pct={totals.unrealizedPct} className="text-sm" />
            </div>
            <div className="mt-3">
              <Row label="Invested capital" hint="Cost of what you hold now, fees included">
                <Money v={totals.costBasis} cur={currency} />
              </Row>
              <Row label="Unrealized P/L" hint="Value minus invested capital">
                <PnL v={totals.unrealized} cur={currency} />
              </Row>
              <Row label="Realized P/L" hint="From sales, after fees">
                <PnL v={totals.realized} cur={currency} />
              </Row>
            </div>
            {totals.converted.length > 0 && <p className="mt-2 text-xs text-muted">Includes {totals.converted.join(', ')} converted with your manual exchange rates.</p>}
          </Card>
          {totals.excluded.length > 0 && (
            <Notice tone="warn" className="mb-4" icon={<Scale size={18} />}>
              {totals.excluded.join(', ')} assets are not in the {currency} total. Switch currency above, or{' '}
              <button type="button" className="font-semibold underline" onClick={() => nav('/settings/rates')}>enter an exchange rate</button>.
            </Notice>
          )}

          <ChipRow label="Filter by category">
            <Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>
            {cats.map((c) => (
              <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
                <span className="h-2 w-2 rounded-full" style={{ background: `var(--cat-${c})` }} aria-hidden="true" />
                {CATEGORY_LABEL[c]}
              </Chip>
            ))}
          </ChipRow>
          <div className="mb-3 flex items-center gap-2">
            <Select<Sort>
              value={sort}
              onChange={setSort}
              className="!min-h-10 flex-1 text-sm"
              options={[
                { value: 'value', label: 'Sort: value' },
                { value: 'return', label: 'Sort: return' },
                { value: 'name', label: 'Sort: name' },
                { value: 'category', label: 'Sort: category' },
              ]}
            />
            {closed > 0 && (
              <Chip active={showClosed} onClick={() => setShowClosed(!showClosed)}>
                Closed &amp; archived ({closed})
              </Chip>
            )}
          </div>

          <Section>
            {list.length ? (
              <div className="space-y-2">
                {list.map((s) => (
                  <AssetCard key={s.asset.id} s={s} onClick={() => nav(`/asset/${s.asset.id}`)} />
                ))}
              </div>
            ) : (
              <Empty title="Nothing in this view" text="Try another category, or show closed positions." />
            )}
          </Section>
          <p className="px-1 text-xs text-muted">{PRICE_NOTE}</p>
        </>
      )}
      <Fab label="Add asset" onClick={() => nav('/asset/new')} />
    </Page>
  )
}

export function AssetCard({ s, onClick }: { s: AssetSummary; onClick: () => void }) {
  const a = s.asset
  const cur = a.currency
  const held = s.h.quantity.gt(0)
  return (
    <Card onClick={onClick} className={cx('p-3.5', a.archived && 'opacity-70')}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{a.name}</span>
            {a.symbol && <span className="shrink-0 rounded-md bg-surface-2 px-1.5 text-[0.6875rem] font-medium text-muted">{a.symbol}</span>}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2">
            <CategoryTag c={a.category} />
            {held && a.category !== 'cash' && (
              <span className="num text-xs text-muted">
                {fmtQty(s.h.quantity)} {a.unit} · {s.price ? fmtPrice(s.price, cur) : 'no price'}
              </span>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="font-semibold"><Money v={s.value} cur={cur} /></div>
          {held ? <PnL v={s.unrealized} cur={cur} pct={s.unrealizedPct} className="text-xs" size={12} /> : <span className="text-xs text-muted">{s.h.txCount ? 'Closed position' : 'No transactions'}</span>}
        </div>
        <ChevronRight size={18} className="mt-1 shrink-0 text-muted" />
      </div>
      {held && a.category !== 'cash' && <PriceAge at={a.priceUpdatedAt} className="mt-1.5" />}
      {s.error && <p className="mt-1.5 text-xs text-danger">Check transactions: {s.error.message}</p>}
    </Card>
  )
}
