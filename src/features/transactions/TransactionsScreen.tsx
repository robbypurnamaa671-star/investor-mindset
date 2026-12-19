import { ArrowLeftRight, Download, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Money, PnL } from '../../components/finance'
import { Button, Card, Empty, Fab, IconButton, Input, Label, Page, SearchField, Section, Segmented, Select, Sheet } from '../../components/ui'
import { TX_LABEL } from '../../constants/labels'
import { usePortfolio } from '../../hooks/usePortfolio'
import { exportTransactionsCSV } from '../../services/exporters'
import { useData } from '../../services/store'
import { toast } from '../../services/toast'
import { TX_TYPES, type TxType } from '../../types/models'
import { fmtMonthKey } from '../../utils/date'
import { monthlySummary } from '../../utils/portfolio'
import { TxRow } from './TxRow'

export default function TransactionsScreen() {
  const nav = useNavigate()
  const d = useData()
  const { currencies, base } = usePortfolio()
  const [q, setQ] = useState('')
  const [assetId, setAssetId] = useState('')
  const [type, setType] = useState<TxType | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [view, setView] = useState<'list' | 'monthly'>('list')
  const [cur, setCur] = useState(base)
  const [filters, setFilters] = useState(false)
  const names = useMemo(() => new Map(d.assets.map((a) => [a.id, `${a.name} ${a.symbol}`.toLowerCase()])), [d.assets])
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.transactions
      .filter((t) => (!assetId || t.assetId === assetId) && (!type || t.type === type) && (!from || t.date >= from) && (!to || t.date <= to))
      .filter((t) => !s || (names.get(t.assetId) ?? '').includes(s) || t.notes.toLowerCase().includes(s) || TX_LABEL[t.type].toLowerCase().includes(s))
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
  }, [d.transactions, q, assetId, type, from, to, names])
  const groups = useMemo(() => {
    const m = new Map<string, typeof list>()
    for (const t of list) {
      const k = t.date.slice(0, 7)
      m.set(k, [...(m.get(k) ?? []), t])
    }
    return [...m.entries()]
  }, [list])
  const filtered = list.filter((t) => !assetId || t.assetId === assetId)
  const months = useMemo(() => monthlySummary(d.assets.filter((a) => !assetId || a.id === assetId), filtered, cur), [d.assets, filtered, cur, assetId])
  const active = [assetId, type, from, to].filter(Boolean).length

  return (
    <Page
      title="Transactions"
      subtitle={`${d.transactions.length} recorded`}
      back
      actions={
        <>
          <IconButton label="Filters" onClick={() => setFilters(true)} active={active > 0}>
            <SlidersHorizontal size={20} />
          </IconButton>
          <IconButton
            label="Export CSV"
            disabled={!d.transactions.length}
            onClick={async () => toast(await exportTransactionsCSV(list))}
          >
            <Download size={20} />
          </IconButton>
        </>
      }
    >
      <Segmented
        className="mb-3"
        value={view}
        onChange={setView}
        options={[
          { value: 'list', label: 'History' },
          { value: 'monthly', label: 'Monthly summary' },
        ]}
      />
      {view === 'list' ? (
        <>
          <div className="mb-3">
            <SearchField value={q} onChange={setQ} placeholder="Search asset, type or notes" />
          </div>
          {active > 0 && (
            <div className="mb-3 flex items-center justify-between text-sm text-muted">
              <span>{list.length} matching · {active} filter{active > 1 ? 's' : ''}</span>
              <button type="button" className="min-h-9 font-medium text-accent-strong" onClick={() => (setAssetId(''), setType(''), setFrom(''), setTo(''))}>Clear filters</button>
            </div>
          )}
          {groups.length ? (
            groups.map(([m, txs]) => (
              <Section key={m} title={fmtMonthKey(m)}>
                <Card className="p-0">
                  {txs.map((t) => (
                    <TxRow key={t.id} tx={t} showAsset />
                  ))}
                </Card>
              </Section>
            ))
          ) : (
            <Empty icon={<ArrowLeftRight size={28} />} title={d.transactions.length ? 'No matching transactions' : 'No transactions yet'} text={d.transactions.length ? 'Try other filters or search words.' : 'Record a buy, sale, dividend or fee to build your history.'} />
          )}
        </>
      ) : (
        <>
          {currencies.length > 1 && <Segmented className="mb-3" value={cur} onChange={setCur} options={currencies.map((c) => ({ value: c, label: c }))} />}
          <p className="mb-3 text-xs text-muted">Totals per month in {cur}{assetId ? ' for the chosen asset' : ''}. Buys and deposits include their fees; sales are after fees.</p>
          {months.length ? (
            <div className="space-y-2">
              {months.map((m) => (
                <Card key={m.month}>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-semibold">{fmtMonthKey(m.month)}</h3>
                    <span className="text-xs text-muted">{m.count} transaction{m.count === 1 ? '' : 's'}</span>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                    <MonthItem label="Bought" v={<Money v={m.bought} cur={cur} />} />
                    <MonthItem label="Sold" v={<Money v={m.sold} cur={cur} />} />
                    <MonthItem label="Deposited" v={<Money v={m.deposited} cur={cur} />} />
                    <MonthItem label="Withdrawn (at cost)" v={<Money v={m.withdrawn} cur={cur} />} />
                    <MonthItem label="Income" v={<Money v={m.income} cur={cur} />} />
                    <MonthItem label="Fees" v={<Money v={m.fees} cur={cur} />} />
                    <MonthItem label="Realized P/L" v={<PnL v={m.realized} cur={cur} />} />
                  </dl>
                </Card>
              ))}
            </div>
          ) : (
            <Empty title="Nothing to summarise" text={`No ${cur} transactions in this view.`} />
          )}
        </>
      )}

      <Sheet open={filters} onClose={() => setFilters(false)} title="Filter transactions" footer={<Button variant="primary" className="flex-1" onClick={() => setFilters(false)}>Show {list.length} result{list.length === 1 ? '' : 's'}</Button>}>
        <Label label="Asset">
          <Select value={assetId} onChange={setAssetId} options={[{ value: '', label: 'All assets' }, ...d.assets.map((a) => ({ value: a.id, label: a.name }))]} />
        </Label>
        <Label label="Type">
          <Select<TxType | ''> value={type} onChange={setType} options={[{ value: '', label: 'All types' }, ...TX_TYPES.map((t) => ({ value: t, label: TX_LABEL[t] }))]} />
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label label="From">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Label>
          <Label label="To">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Label>
        </div>
        <Button variant="ghost" className="w-full" onClick={() => (setAssetId(''), setType(''), setFrom(''), setTo(''))}>Clear all filters</Button>
      </Sheet>
      {d.assets.length > 0 && <Fab label="Record" onClick={() => nav(assetId ? `/tx/new?asset=${assetId}` : '/tx/new')} />}
    </Page>
  )
}

function MonthItem({ label, v }: { label: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="num text-right font-medium">{v}</dd>
    </div>
  )
}
