import { Coins, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Bars } from '../../components/charts'
import { CurrencySelect, DecimalField, Money, readDec, validCurrency } from '../../components/finance'
import { Button, Card, Empty, Fab, FieldError, IconButton, Input, Label, Notice, Page, Section, Segmented, Select, Sheet, TextArea } from '../../components/ui'
import { INCOME_LABEL } from '../../constants/labels'
import { removeRecord, saveRecord, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { INCOME_TYPES, type IncomeType, type PassiveIncomeRecord } from '../../types/models'
import { fmtDate, fmtMonthShort, plusMonths, todayISO } from '../../utils/date'
import { Big, D, decToInput, fmtMoney, toChartNumber, ZERO } from '../../utils/decimal'
import { uid } from '../../utils/util'

interface Item {
  id: string
  date: string
  source: string
  label: string
  amount: Big
  currency: string
  record?: PassiveIncomeRecord
}

export default function IncomeScreen() {
  const d = useData()
  const prefs = usePrefs()
  const [edit, setEdit] = useState<PassiveIncomeRecord | 'new' | null>(null)
  const items = useMemo<Item[]>(() => {
    const assets = new Map(d.assets.map((a) => [a.id, a]))
    const fromTx = d.transactions
      .filter((t) => t.type === 'dividend' || t.type === 'interest')
      .flatMap((t) => {
        const a = assets.get(t.assetId)
        return a ? [{ id: t.id, date: t.date, source: a.name, label: t.type === 'dividend' ? 'Dividend' : 'Interest', amount: D(t.amount), currency: a.currency }] : []
      })
    const fromRec = d.income.map((r) => ({ id: r.id, date: r.date, source: r.source || INCOME_LABEL[r.type], label: INCOME_LABEL[r.type], amount: D(r.amount), currency: r.currency, record: r }))
    return [...fromTx, ...fromRec].sort((a, b) => b.date.localeCompare(a.date))
  }, [d.transactions, d.assets, d.income])
  const currencies = [...new Set([prefs.baseCurrency, ...items.map((i) => i.currency)])]
  const [cur, setCur] = useState(prefs.baseCurrency)
  const mine = items.filter((i) => i.currency === cur)
  const today = todayISO()
  const sum = (l: Item[]) => l.reduce((a, i) => a.plus(i.amount), ZERO)
  const thisMonth = sum(mine.filter((i) => i.date.slice(0, 7) === today.slice(0, 7)))
  const thisYear = sum(mine.filter((i) => i.date.slice(0, 4) === today.slice(0, 4)))
  const last12 = Array.from({ length: 12 }, (_, k) => plusMonths(today.slice(0, 8) + '01', k - 11).slice(0, 7))
  const byMonth = last12.map((m) => sum(mine.filter((i) => i.date.slice(0, 7) === m)))
  const bySource = [...mine.reduce((m, i) => m.set(i.source, (m.get(i.source) ?? ZERO).plus(i.amount)), new Map<string, Big>())].sort((a, b) => b[1].cmp(a[1]))

  return (
    <Page title="Passive Income" subtitle="Dividends, interest, rent and other income" back>
      {items.length ? (
        <>
          {currencies.length > 1 && <Segmented className="mb-3" value={cur} onChange={setCur} options={currencies.map((c) => ({ value: c, label: c }))} />}
          <div className="mb-4 grid grid-cols-3 gap-2">
            <Tile label="All time" v={<Money v={sum(mine)} cur={cur} compact />} />
            <Tile label="This year" v={<Money v={thisYear} cur={cur} compact />} />
            <Tile label="This month" v={<Money v={thisMonth} cur={cur} compact />} />
          </div>
          {byMonth.some((v) => v.gt(0)) && (
            <Section title="Monthly income, last 12 months">
              <Card>
                <Bars title={`Investment income per month, ${cur}`} labels={last12.map(fmtMonthShort)} values={byMonth.map(toChartNumber)} format={(v) => fmtMoney(String(v), cur, { compact: true })} color="var(--chart-2)" />
              </Card>
            </Section>
          )}
          {bySource.length > 0 && (
            <Section title="Income by asset or source">
              <Card className="p-0">
                {bySource.map(([s, v]) => (
                  <div key={s} className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-2.5 last:border-0">
                    <span className="truncate text-sm font-medium">{s}</span>
                    <Money v={v} cur={cur} className="text-sm font-semibold" />
                  </div>
                ))}
              </Card>
            </Section>
          )}
          <Section title="Records">
            <Card className="p-0">
              {mine.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  disabled={!i.record}
                  onClick={() => i.record && setEdit(i.record)}
                  className="flex min-h-14 w-full items-center gap-3 border-b border-line/60 px-4 py-2.5 text-left last:border-0 enabled:active:bg-surface-2"
                >
                  <Coins size={18} className="shrink-0 text-gold-ink" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{i.source}</span>
                    <span className="block text-xs text-muted">{fmtDate(i.date)} · {i.label}{i.record ? '' : ' · from transactions'}</span>
                  </span>
                  <Money v={i.amount} cur={i.currency} className="text-sm font-semibold text-good" signed />
                </button>
              ))}
            </Card>
          </Section>
        </>
      ) : (
        <Empty icon={<Coins size={32} />} title="No income recorded yet" text="Dividends and interest recorded on your assets show up here automatically. Add savings interest, rent or other income below." action={<Button variant="primary" icon={<Plus size={18} />} onClick={() => setEdit('new')}>Record income</Button>} />
      )}
      <Notice className="mt-2">Dividends and interest recorded as asset transactions are included automatically. Only add income here that is not already recorded on an asset, so nothing is counted twice.</Notice>
      {items.length > 0 && <Fab label="Record income" onClick={() => setEdit('new')} />}
      {edit && <IncomeSheet rec={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function Tile({ label, v }: { label: string; v: React.ReactNode }) {
  return (
    <div className="card-shadow rounded-2xl border border-line bg-surface p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 truncate text-base font-bold">{v}</div>
    </div>
  )
}

function IncomeSheet({ rec, onClose }: { rec: PassiveIncomeRecord | null; onClose: () => void }) {
  const prefs = usePrefs()
  const id = useRef(rec?.id ?? uid()).current
  const [f, setF] = useState({ type: (rec?.type ?? 'savingsInterest') as IncomeType, source: rec?.source ?? '', amount: decToInput(rec?.amount ?? ''), currency: rec?.currency ?? prefs.baseCurrency, date: rec?.date ?? todayISO(), notes: rec?.notes ?? '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  async function save() {
    const e: Record<string, string> = {}
    const amount = readDec(f.amount)
    if (!amount || D(amount).lte(0)) e.amount = 'Enter an amount above zero.'
    if (!validCurrency(f.currency)) e.currency = 'Use a currency code, e.g. IDR.'
    if (!f.date || f.date > todayISO()) e.date = 'Choose a date that is not in the future.'
    setErr(e)
    if (Object.keys(e).length) return
    await saveRecord('income', { id, type: f.type, source: f.source.trim(), amount: amount!, currency: f.currency, date: f.date, notes: f.notes.trim() })
    toast(rec ? 'Income updated' : 'Income recorded')
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={rec ? 'Edit income' : 'Record income'}
      footer={
        <>
          {rec && (
            <IconButton label="Delete income record" className="text-danger" onClick={async () => (await removeRecord('income', rec.id, 'Income deleted'), onClose())}>
              <Trash2 size={20} />
            </IconButton>
          )}
          <Button variant="primary" className="flex-1" onClick={save}>Save</Button>
        </>
      }
    >
      <Label label="Type">
        <Select<IncomeType> value={f.type} onChange={(v) => set('type', v)} options={INCOME_TYPES.map((t) => ({ value: t, label: INCOME_LABEL[t] }))} />
      </Label>
      <Label label="Source">
        <Input value={f.source} onChange={(e) => set('source', e.target.value)} maxLength={120} placeholder="e.g. Savings account, Apartment rent" />
      </Label>
      <Label label="Currency" group>
        <CurrencySelect value={f.currency} onChange={(v) => set('currency', v)} />
        <FieldError msg={err.currency} />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Amount received">
          <DecimalField value={f.amount} onChange={(v) => set('amount', v)} unit={f.currency} invalid={!!err.amount} ariaLabel="Amount received" />
          <FieldError msg={err.amount} />
        </Label>
        <Label label="Date">
          <Input type="date" value={f.date} max={todayISO()} onChange={(e) => set('date', e.target.value)} />
          <FieldError msg={err.date} />
        </Label>
      </div>
      <Label label="Notes">
        <TextArea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={2} maxLength={4000} />
      </Label>
    </Sheet>
  )
}
