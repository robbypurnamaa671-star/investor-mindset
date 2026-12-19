import { Archive, ArchiveRestore, ArrowDownLeft, ArrowUpRight, ClipboardCheck, Coins, MoreVertical, NotebookPen, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { CategoryTag, DecimalField, Money, PnL, PriceAge, readDec, Row } from '../../components/finance'
import { ActionSheet, Button, Card, confirmDialog, Empty, FieldError, IconButton, Input, Label, Page, Section, Sheet } from '../../components/ui'
import { JOURNAL_LABEL, PRICE_NOTE, STATUS_LABEL } from '../../constants/labels'
import { deleteAsset, findById, saveAsset, updatePrice, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { InvestmentAsset } from '../../types/models'
import { fmtDate, todayISO } from '../../utils/date'
import { D, decToInput, fmtPrice, fmtQty } from '../../utils/decimal'
import { sortTx, summarizeAsset } from '../../utils/portfolio'
import { TxRow } from '../transactions/TxRow'

export default function AssetDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const d = useData()
  const a = findById('assets', id)
  const txs = useMemo(() => d.transactions.filter((t) => t.assetId === id), [d.transactions, id])
  const s = useMemo(() => (a ? summarizeAsset(a, txs) : null), [a, txs])
  const [menu, setMenu] = useState(false)
  const [priceOpen, setPriceOpen] = useState(false)
  if (!a || !s) return <Navigate to="/portfolio" replace />
  const cur = a.currency
  const isCash = a.category === 'cash'
  const held = s.h.quantity.gt(0)
  const journal = d.journal.filter((j) => j.assetId === a.id).sort((x, y) => y.date.localeCompare(x.date))
  const decisions = d.decisions.filter((x) => x.assetId === a.id).sort((x, y) => y.date.localeCompare(x.date))
  const sorted = [...txs].sort(sortTx).reverse()
  const go = (type: string) => nav(`/tx/new?asset=${a.id}&type=${type}`)

  async function remove() {
    const ok = await confirmDialog({
      title: `Delete ${a!.name}?`,
      text: `This deletes the asset and its ${txs.length} transaction${txs.length === 1 ? '' : 's'}. Journal entries and decisions about it are kept. To keep the history, archive it instead.`,
      confirm: 'Delete',
      danger: true,
    })
    if (!ok) return
    await deleteAsset(a!.id)
    toast('Asset deleted')
    nav('/portfolio', { replace: true })
  }

  return (
    <Page
      title={a.name}
      subtitle={[a.symbol, a.archived ? 'Archived' : ''].filter(Boolean).join(' · ') || undefined}
      back
      actions={
        <>
          <IconButton label="Edit asset" onClick={() => nav(`/asset/${a.id}/edit`)}>
            <Pencil size={20} />
          </IconButton>
          <IconButton label="More actions" onClick={() => setMenu(true)}>
            <MoreVertical size={20} />
          </IconButton>
        </>
      }
    >
      <Card className="mb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CategoryTag c={a.category} />
            <p className="mt-1 text-xs text-muted">Estimated value</p>
            <p className="text-[1.75rem] font-bold leading-tight tracking-tight"><Money v={s.value} cur={cur} /></p>
          </div>
          {held && <PnL v={s.unrealized} cur={cur} pct={s.unrealizedPct} className="mt-6 text-sm" />}
        </div>
        {!isCash && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-2 px-3 py-2">
            <div>
              <p className="text-xs text-muted">Current estimated price</p>
              <p className="num font-semibold">{s.price ? fmtPrice(s.price, cur) : 'Not entered'}</p>
              <PriceAge at={a.priceUpdatedAt} />
            </div>
            <Button size="sm" variant="primary" icon={<RefreshCw size={16} />} onClick={() => setPriceOpen(true)}>
              Update price
            </Button>
          </div>
        )}
        <div className="mt-3">
          {!isCash && (
            <>
              <Row label="Quantity held"><span>{fmtQty(s.h.quantity)} {a.unit}</span></Row>
              <Row label="Average purchase price" hint="Cost basis ÷ quantity, fees included">{s.h.avgCost ? fmtPrice(s.h.avgCost, cur) : '—'}</Row>
            </>
          )}
          <Row label="Invested capital" hint="Cost basis of what you hold"><Money v={s.h.costBasis} cur={cur} /></Row>
          <Row label="Unrealized P/L"><PnL v={s.unrealized} cur={cur} /></Row>
          <Row label="Realized P/L" hint="From sales, after fees"><PnL v={s.h.realized} cur={cur} /></Row>
          <Row label="Dividends &amp; interest"><Money v={s.h.income} cur={cur} /></Row>
          <Row label="All fees paid"><Money v={s.h.feesTotal} cur={cur} /></Row>
          <Row label="Net result" hint="Unrealized + realized + income − standalone fees"><PnL v={s.netResult} cur={cur} /></Row>
          {s.h.firstDate && <Row label="First transaction">{fmtDate(s.h.firstDate)}</Row>}
        </div>
        {s.error && <p className="mt-2 text-sm text-danger">These transactions are inconsistent: {s.error.message}</p>}
        <p className="mt-2 text-xs text-muted">{PRICE_NOTE}</p>
      </Card>

      <Section title="Record">
        <div className="grid grid-cols-3 gap-2">
          {isCash ? (
            <>
              <Button icon={<ArrowDownLeft size={16} />} onClick={() => go('deposit')}>Deposit</Button>
              <Button icon={<ArrowUpRight size={16} />} onClick={() => go('withdrawal')} disabled={!held}>Withdraw</Button>
              <Button icon={<Coins size={16} />} onClick={() => go('interest')}>Interest</Button>
            </>
          ) : (
            <>
              <Button icon={<ArrowDownLeft size={16} />} onClick={() => go('buy')}>Buy</Button>
              <Button icon={<ArrowUpRight size={16} />} onClick={() => go('sell')} disabled={!held}>Sell</Button>
              <Button icon={<Coins size={16} />} onClick={() => go(a.category === 'bonds' ? 'interest' : 'dividend')}>Income</Button>
            </>
          )}
        </div>
        <Button variant="ghost" size="sm" className="mt-1 w-full" icon={<Plus size={16} />} onClick={() => go('')}>
          Other transaction (fee, transfer, adjustment)
        </Button>
      </Section>

      <Section title={`Transactions (${txs.length})`}>
        {sorted.length ? (
          <Card className="p-0">
            {sorted.map((t) => (
              <TxRow key={t.id} tx={t} />
            ))}
          </Card>
        ) : (
          <Empty title="No transactions yet" text="Record a purchase to start tracking quantity, average price and returns." />
        )}
      </Section>

      <Section
        title="Thinking behind it"
        action={
          <Button size="sm" variant="ghost" icon={<NotebookPen size={16} />} onClick={() => nav(`/journal/new?asset=${a.id}&category=thesis`)}>
            Write
          </Button>
        }
      >
        {journal.length || decisions.length ? (
          <Card className="p-0">
            {decisions.map((x) => (
              <button key={x.id} type="button" onClick={() => nav(`/decisions/${x.id}`)} className="flex min-h-14 w-full items-center gap-3 border-b border-line/60 px-4 py-2.5 text-left last:border-0 active:bg-surface-2">
                <ClipboardCheck size={18} className="shrink-0 text-gold-ink" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">Decision: {x.type.toUpperCase()}</span>
                  <span className="block text-xs text-muted">{fmtDate(x.date)} · {STATUS_LABEL[x.status]}</span>
                </span>
              </button>
            ))}
            {journal.map((j) => (
              <button key={j.id} type="button" onClick={() => nav(`/journal/${j.id}`)} className="flex min-h-14 w-full items-center gap-3 border-b border-line/60 px-4 py-2.5 text-left last:border-0 active:bg-surface-2">
                <NotebookPen size={18} className="shrink-0 text-accent-strong" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{j.title || 'Untitled entry'}</span>
                  <span className="block text-xs text-muted">{fmtDate(j.date)} · {JOURNAL_LABEL[j.category]}</span>
                </span>
              </button>
            ))}
          </Card>
        ) : (
          <Empty title="No thesis written yet" text="Why do you own this? What would make you reconsider? Writing it down now helps you review it later." />
        )}
      </Section>

      {a.notes && (
        <Section title="Notes">
          <Card>
            <p className="whitespace-pre-wrap text-[0.9375rem] leading-relaxed">{a.notes}</p>
          </Card>
        </Section>
      )}

      <PriceSheet open={priceOpen} onClose={() => setPriceOpen(false)} asset={a} />
      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title={a.name}
        actions={[
          { label: 'New decision for this asset', icon: <ClipboardCheck size={18} />, onClick: () => nav(`/decisions/new?asset=${a.id}`) },
          a.archived
            ? { label: 'Restore from archive', icon: <ArchiveRestore size={18} />, onClick: () => saveAsset({ ...a, archived: false }).then(() => toast('Asset restored')) }
            : { label: 'Archive (hide, keep history)', icon: <Archive size={18} />, onClick: () => saveAsset({ ...a, archived: true }).then(() => toast('Asset archived')) },
          { label: 'Delete asset', icon: <Trash2 size={18} />, danger: true, onClick: remove },
        ]}
      />
    </Page>
  )
}

export function PriceSheet({ open, onClose, asset }: { open: boolean; onClose: () => void; asset: InvestmentAsset }) {
  const [raw, setRaw] = useState(decToInput(asset.currentPrice))
  const [date, setDate] = useState(todayISO())
  const [err, setErr] = useState('')
  async function save() {
    const v = readDec(raw)
    if (!v || D(v).lt(0)) return setErr('Enter a price, e.g. 1500 or 0.25.')
    if (date > todayISO()) return setErr('The date cannot be in the future.')
    const now = new Date()
    const at = date === todayISO() ? now.toISOString() : new Date(`${date}T12:00:00`).toISOString()
    await updatePrice(asset.id, v, at)
    toast('Price updated')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Update price · ${asset.name}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" className="flex-1" onClick={save}>Save price</Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">Enter the price you see from your broker, exchange or dealer. The app has no live prices, so this is your own estimate.</p>
      <Label label="Price per unit">
        <DecimalField value={raw} onChange={(v) => (setRaw(v), setErr(''))} unit={asset.currency} invalid={!!err} ariaLabel="Price per unit" />
      </Label>
      <Label label="Price as of">
        <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
      </Label>
      <FieldError msg={err} />
    </Sheet>
  )
}
