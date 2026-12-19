import { ChartPie, Scale } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Donut } from '../../components/charts'
import { Money, PnL } from '../../components/finance'
import { Card, Empty, Notice, Section, Segmented } from '../../components/ui'
import { CATEGORY_LABEL } from '../../constants/labels'
import { usePortfolio } from '../../hooks/usePortfolio'
import { usePrefs } from '../../services/store'
import type { AssetCategory } from '../../types/models'
import { fmtMoney, fmtNum } from '../../utils/decimal'
import { allocation, CATEGORY_ORDER, roundedPercents } from '../../utils/portfolio'

export default function Allocation() {
  const nav = useNavigate()
  const [cur, setCur] = useState<string | undefined>()
  const { sums, currency, currencies, base, rates } = usePortfolio(cur)
  const { hideValues } = usePrefs()
  const [basis, setBasis] = useState<'value' | 'capital'>('value')
  const byCat = useMemo(() => allocation(sums, 'category', basis, currency, base, rates, (s) => CATEGORY_LABEL[s.asset.category]), [sums, basis, currency, base, rates])
  const byAsset = useMemo(() => allocation(sums, 'asset', basis, currency, base, rates, (s) => s.asset.name), [sums, basis, currency, base, rates])
  const catPct = roundedPercents(byCat.slices.map((s) => s.share), 1)
  const assetPct = roundedPercents(byAsset.slices.map((s) => s.share), 1)
  const assetCat = new Map(sums.map((s) => [s.asset.id, s.asset.category]))
  // Capital vs value per category, for the comparison table.
  const compare = useMemo(() => {
    const cap = allocation(sums, 'category', 'capital', currency, base, rates, (s) => s.asset.category)
    const val = allocation(sums, 'category', 'value', currency, base, rates, (s) => s.asset.category)
    return CATEGORY_ORDER.flatMap((c) => {
      const a = cap.slices.find((s) => s.key === c)
      const b = val.slices.find((s) => s.key === c)
      if (!a && !b) return []
      const capital = a?.amount ?? b!.amount.times(0)
      const value = b?.amount ?? capital.times(0)
      return [{ c, capital, value, diff: value.minus(capital), pct: capital.gt(0) ? value.minus(capital).div(capital) : null }]
    })
  }, [sums, currency, base, rates])

  if (!sums.some((s) => s.h.quantity.gt(0)))
    return <Empty icon={<ChartPie size={28} />} title="No holdings to allocate yet" text="Once you record assets, you'll see how your capital and estimated value are spread across categories." />

  return (
    <>
      {currencies.length > 1 && <Segmented className="mb-3" value={currency} onChange={setCur} options={currencies.map((c) => ({ value: c, label: c }))} />}
      <Segmented
        className="mb-4"
        value={basis}
        onChange={setBasis}
        options={[
          { value: 'value', label: 'Estimated value' },
          { value: 'capital', label: 'Invested capital' },
        ]}
      />
      {byCat.excluded.length > 0 && (
        <Notice tone="warn" className="mb-4" icon={<Scale size={18} />}>
          {byCat.excluded.join(', ')} holdings are left out: they need a manual exchange rate to be shown in {currency}.{' '}
          <button type="button" className="font-semibold underline" onClick={() => nav('/settings/rates')}>Set rates</button>
        </Notice>
      )}
      <Section title="By category">
        <Card>
          <Donut
            title={`Allocation by category, ${basis === 'value' ? 'current estimated value' : 'invested capital'}, ${currency}`}
            slices={byCat.slices.map((s, i) => ({
              key: s.key, label: s.label, value: Number(s.share.toFixed(8)), color: `var(--cat-${s.key})`, pctText: `${fmtNum(catPct[i], 1, 1)}%`, amountText: fmtMoney(s.amount, currency),
            }))}
            center={
              <>
                <span className="text-xs text-muted">{basis === 'value' ? 'Est. value' : 'Capital'}</span>
                <Money v={byCat.total} cur={currency} compact className="text-base font-bold" />
              </>
            }
          />
        </Card>
      </Section>

      <Section title="Individual asset contribution">
        <Card className="space-y-3">
          {byAsset.slices.map((s, i) => (
            <div key={s.key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <button type="button" className="min-w-0 truncate text-left font-medium" onClick={() => nav(`/asset/${s.key}`)}>{s.label}</button>
                <span className="num shrink-0">
                  <b>{fmtNum(assetPct[i], 1, 1)}%</b>
                  <span className="ml-2 text-xs text-muted">{hideValues ? '••••' : fmtMoney(s.amount, currency)}</span>
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${Math.max(1, Number(s.share.times(100).toFixed(2)))}%`, background: `var(--cat-${assetCat.get(s.key) as AssetCategory})` }} />
              </div>
            </div>
          ))}
        </Card>
      </Section>

      <Section title="Capital vs estimated value">
        <Card className="p-0">
          <div className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-line px-4 py-2 text-xs text-muted">
            <span>Category</span>
            <span className="text-right">Capital → value</span>
          </div>
          {compare.map((r) => (
            <div key={r.c} className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-b border-line/60 px-4 py-2.5 last:border-0">
              <span className="flex items-center gap-2 text-sm font-medium">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `var(--cat-${r.c})` }} aria-hidden="true" />
                {CATEGORY_LABEL[r.c]}
              </span>
              <span className="text-right text-sm">
                <span className="num block"><Money v={r.capital} cur={currency} /> → <Money v={r.value} cur={currency} /></span>
                <PnL v={r.diff} cur={currency} pct={r.pct} className="text-xs" size={12} />
              </span>
            </div>
          ))}
        </Card>
      </Section>
      <p className="text-xs text-muted">Allocation shows your own records. It is not a recommendation for how to allocate.</p>
    </>
  )
}
