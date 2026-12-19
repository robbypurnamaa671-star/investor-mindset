import { Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { DecimalField, Money, PnL, readDec } from '../../components/finance'
import { Button, Card, Chip, FieldError, FormFooter, Input, Label, Notice, Page, Section, Select, TextArea, useLeaveGuard } from '../../components/ui'
import { CATEGORY_LABEL, TX_HINT, TX_LABEL } from '../../constants/labels'
import { assetTxs, deleteTx, findById, saveTx, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { TX_TYPES, type InvestmentTransaction, type TxType } from '../../types/models'
import { todayISO } from '../../utils/date'
import { D, decToInput, fmtPrice, fmtQty, toDec } from '../../utils/decimal'
import { replay } from '../../utils/portfolio'
import { uid } from '../../utils/util'

const CASH_TYPES: TxType[] = ['deposit', 'withdrawal', 'interest', 'fee', 'adjustment']

export default function TxForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const d = useData()
  const prev = findById('transactions', id)
  const newId = useRef(uid()).current
  const assets = d.assets.filter((a) => !a.archived || a.id === prev?.assetId || a.id === params.get('asset'))
  const startAsset = prev?.assetId ?? params.get('asset') ?? (assets.length === 1 ? assets[0].id : '')
  const startType = (prev?.type ?? (TX_TYPES.includes(params.get('type') as TxType) ? params.get('type') : '')) as TxType | ''
  const [f, setF] = useState(() => {
    const a = findById('assets', startAsset)
    const cashLike = a?.category === 'cash'
    return {
      assetId: startAsset,
      type: (startType || (cashLike ? 'deposit' : 'buy')) as TxType,
      qty: prev ? decToInput(prev.type === 'dividend' || prev.type === 'interest' || prev.type === 'fee' ? prev.amount : prev.quantity) : '',
      price: prev && prev.type !== 'adjustment' && !cashLike ? decToInput(prev.price === '0' && prev.type === 'withdrawal' ? '' : prev.price) : '',
      fee: prev && prev.fee !== '0' ? decToInput(prev.fee) : '',
      date: prev?.date ?? todayISO(),
      notes: prev?.notes ?? '',
    }
  })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const initial = useRef(JSON.stringify(f)).current
  const leave = useLeaveGuard(JSON.stringify(f) !== initial && !busy)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((x) => ({ ...x, [k]: v }))
    setErr({})
  }
  const asset = findById('assets', f.assetId)
  const isCash = asset?.category === 'cash'
  const cur = asset?.currency ?? ''
  const t = f.type
  const trade = t === 'buy' || t === 'sell' || t === 'deposit' || t === 'withdrawal'
  const amountOnly = t === 'dividend' || t === 'interest' || t === 'fee'
  const needsPrice = !isCash && (t === 'buy' || t === 'sell' || t === 'deposit')
  const types = isCash ? CASH_TYPES : TX_TYPES

  // What is held just before this transaction's date (excluding the record being edited).
  const others = useMemo(() => (asset ? assetTxs(asset.id).filter((x) => x.id !== prev?.id) : []), [asset, prev, d.transactions])
  const heldBefore = useMemo(() => {
    const r = replay(others, f.date)
    return r.ok ? r.h : null
  }, [others, f.date])

  function build(): InvestmentTransaction | null {
    const e: Record<string, string> = {}
    if (!asset) e.asset = 'Choose an asset.'
    const q = readDec(f.qty, { allowNegative: t === 'adjustment' })
    const p = isCash && trade ? '1' : readDec(f.price)
    const fee = readDec(f.fee)
    if (!q || (t !== 'adjustment' && D(q).lte(0)) || (t === 'adjustment' && D(q).eq(0))) e.qty = amountOnly || isCash ? 'Enter an amount above zero.' : t === 'adjustment' ? 'Enter the change in units, e.g. 10 or -2.' : 'Enter a quantity above zero.'
    if (needsPrice && (p === null || p === '')) e.price = 'Enter the price per unit.'
    if (!needsPrice && p === null) e.price = 'Enter a valid number or leave it empty.'
    if (fee === null) e.fee = 'Enter a valid fee or leave it empty.'
    if (!f.date) e.date = 'Choose a date.'
    else if (f.date > todayISO()) e.date = 'The date cannot be in the future.'
    setErr(e)
    if (Object.keys(e).length || !asset) return null
    const now = new Date().toISOString()
    const price = amountOnly || t === 'adjustment' ? '0' : p || '0'
    const quantity = amountOnly ? '0' : q!
    const amount = amountOnly ? q! : toDec(D(quantity).abs().times(D(price)))
    return {
      id: prev?.id ?? newId, assetId: asset.id, type: t, quantity, price, amount, fee: fee || '0', date: f.date, notes: f.notes.trim(),
      createdAt: prev?.createdAt ?? now, updatedAt: now,
    }
  }

  const preview = useMemo(() => {
    if (!asset) return null
    const q = readDec(f.qty, { allowNegative: t === 'adjustment' })
    const p = isCash && trade ? '1' : readDec(f.price)
    const fee = readDec(f.fee) || '0'
    if (!q) return null
    const gross = amountOnly ? D(q) : D(q).abs().times(D(p || '0'))
    let realized = null
    if (t === 'sell' && heldBefore && D(q).lte(heldBefore.quantity) && heldBefore.quantity.gt(0)) {
      const costOut = heldBefore.costBasis.times(D(q)).div(heldBefore.quantity)
      realized = gross.minus(D(fee)).minus(costOut)
    }
    return { gross, fee: D(fee), realized }
  }, [asset, f.qty, f.price, f.fee, t, isCash, trade, amountOnly, heldBefore])

  async function submit() {
    if (busy) return
    const tx = build()
    if (!tx) return
    setBusy(true)
    const e = await saveTx(tx)
    if (e) {
      setBusy(false)
      setErr({ form: e })
      return
    }
    toast(prev ? 'Transaction updated' : 'Transaction recorded')
    nav(-1)
  }

  async function remove() {
    if (!prev) return
    const e = await deleteTx(prev.id)
    if (e) return setErr({ form: e })
    nav(-1)
  }

  if (id && !prev) return <Navigate to="/transactions" replace />
  if (!d.assets.length)
    return (
      <Page title="Record transaction" back>
        <Notice title="Add an asset first">Transactions belong to an asset, such as a stock, a fund or a cash account.</Notice>
        <Button variant="primary" className="mt-4" onClick={() => nav('/asset/new', { replace: true })}>Add asset</Button>
      </Page>
    )

  const qtyLabel = amountOnly ? (t === 'fee' ? 'Fee amount' : 'Amount received (before tax/fees)') : isCash ? 'Amount' : t === 'adjustment' ? 'Change in units (use − to reduce)' : 'Quantity'

  return (
    <Page title={prev ? 'Edit transaction' : 'Record transaction'} back onBack={leave}>
      <Section>
        <Label label="Asset">
          <Select
            value={f.assetId}
            onChange={(v) => {
              const a = findById('assets', v)
              setF((x) => ({ ...x, assetId: v, type: a?.category === 'cash' && !CASH_TYPES.includes(x.type) ? 'deposit' : x.type }))
            }}
            options={[{ value: '', label: 'Choose an asset' }, ...assets.map((a) => ({ value: a.id, label: `${a.name}${a.symbol ? ` (${a.symbol})` : ''} · ${a.currency}` }))]}
          />
          <FieldError msg={err.asset} />
        </Label>
        {asset && (
          <p className="-mt-2 mb-4 text-xs text-muted">
            {CATEGORY_LABEL[asset.category]}
            {heldBefore && !isCash && ` · Held on ${f.date}: ${fmtQty(heldBefore.quantity)} ${asset.unit}`}
            {heldBefore && isCash && <> · Balance on {f.date}: <Money v={heldBefore.quantity} cur={cur} /></>}
            {heldBefore?.avgCost && !isCash && ` · avg ${fmtPrice(heldBefore.avgCost, cur)}`}
          </p>
        )}
        <div className="mb-1 text-sm font-medium">Type</div>
        <div className="mb-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Transaction type">
          {types.map((x) => (
            <Chip key={x} active={t === x} onClick={() => set('type', x)}>
              {TX_LABEL[x]}
            </Chip>
          ))}
        </div>
        <p className="mb-4 text-xs text-muted">{TX_HINT[t]}</p>

        <div className="grid grid-cols-2 gap-3">
          <Label label={qtyLabel}>
            <DecimalField value={f.qty} onChange={(v) => set('qty', v)} unit={amountOnly || isCash ? cur : asset?.unit} invalid={!!err.qty} negative={t === 'adjustment'} ariaLabel={qtyLabel} />
            <FieldError msg={err.qty} />
            {(t === 'sell' || t === 'withdrawal') && heldBefore && heldBefore.quantity.gt(0) && (
              <button type="button" className="mt-1 text-xs font-medium text-accent-strong underline" onClick={() => set('qty', decToInput(toDec(heldBefore.quantity)))}>
                Use all ({fmtQty(heldBefore.quantity)})
              </button>
            )}
          </Label>
          {!amountOnly && t !== 'adjustment' && !isCash && (
            <Label label={t === 'withdrawal' ? 'Value per unit (optional)' : 'Price per unit'}>
              <DecimalField value={f.price} onChange={(v) => set('price', v)} unit={cur} invalid={!!err.price} ariaLabel="Price per unit" />
              <FieldError msg={err.price} />
            </Label>
          )}
          <Label label={t === 'dividend' || t === 'interest' ? 'Tax or fees withheld' : t === 'fee' ? 'Extra charges (optional)' : 'Fees (optional)'}>
            <DecimalField value={f.fee} onChange={(v) => set('fee', v)} unit={cur} invalid={!!err.fee} ariaLabel="Fees" />
            <FieldError msg={err.fee} />
          </Label>
          <Label label="Date">
            <Input type="date" value={f.date} max={todayISO()} onChange={(e) => set('date', e.target.value)} />
            <FieldError msg={err.date} />
          </Label>
        </div>

        {preview && cur && (
          <Card className="mb-4 bg-surface-2">
            {trade && !isCash && (
              <p className="flex justify-between text-sm">
                <span className="text-muted">Total transaction amount</span>
                <Money v={preview.gross} cur={cur} className="font-semibold" />
              </p>
            )}
            {(t === 'buy' || t === 'deposit') && (
              <p className="mt-1 flex justify-between text-sm">
                <span className="text-muted">Total cost incl. fees</span>
                <Money v={preview.gross.plus(preview.fee)} cur={cur} className="font-semibold" />
              </p>
            )}
            {t === 'sell' && (
              <p className="mt-1 flex justify-between text-sm">
                <span className="text-muted">You receive after fees</span>
                <Money v={preview.gross.minus(preview.fee)} cur={cur} className="font-semibold" />
              </p>
            )}
            {preview.realized && (
              <p className="mt-1 flex justify-between text-sm">
                <span className="text-muted">Realized P/L (average cost)</span>
                <PnL v={preview.realized} cur={cur} />
              </p>
            )}
            {amountOnly && (
              <p className="flex justify-between text-sm">
                <span className="text-muted">{t === 'fee' ? 'Total cost' : 'Net received'}</span>
                <Money v={t === 'fee' ? preview.gross.plus(preview.fee) : preview.gross.minus(preview.fee)} cur={cur} className="font-semibold" />
              </p>
            )}
            {(isCash && trade) && (
              <p className="flex justify-between text-sm">
                <span className="text-muted">{t === 'deposit' ? 'Added to balance' : 'Taken from balance'}</span>
                <Money v={preview.gross} cur={cur} className="font-semibold" />
              </p>
            )}
          </Card>
        )}

        <Label label="Notes (optional)">
          <TextArea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={3} placeholder="Broker, reason, reference number…" maxLength={5000} />
        </Label>
        {err.form && (
          <Notice tone="danger" className="mb-4">{err.form}</Notice>
        )}
        {prev && (
          <Button variant="danger" icon={<Trash2 size={16} />} onClick={remove} className="w-full">
            Delete transaction
          </Button>
        )}
      </Section>
      <FormFooter>
        <Button variant="ghost" onClick={leave}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={submit} disabled={busy}>
          {prev ? 'Save changes' : `Record ${TX_LABEL[t].toLowerCase()}`}
        </Button>
      </FormFooter>
    </Page>
  )
}
