import { useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CurrencySelect, DecimalField, Money, readDec, validCurrency } from '../../components/finance'
import { Button, Card, FieldError, FormFooter, Input, Label, Notice, Page, Section, Segmented, Select, TextArea, Toggle, useLeaveGuard } from '../../components/ui'
import { CATEGORY_LABEL, CATEGORY_UNIT } from '../../constants/labels'
import { assetTxs, findById, saveAsset, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { ASSET_CATEGORIES, type AssetCategory } from '../../types/models'
import { todayISO } from '../../utils/date'
import { D, decToInput, toDec } from '../../utils/decimal'
import { uid } from '../../utils/util'

export default function AssetForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const prefs = usePrefs()
  const prev = findById('assets', id)
  const locked = !!prev && assetTxs(prev.id).length > 0
  const newId = useRef(uid()).current
  const [f, setF] = useState(() => ({
    name: prev?.name ?? '',
    symbol: prev?.symbol ?? '',
    category: (prev?.category ?? 'stocks') as AssetCategory,
    currency: prev?.currency ?? prefs.baseCurrency,
    unit: prev?.unit ?? CATEGORY_UNIT.stocks,
    price: decToInput(prev?.currentPrice ?? ''),
    notes: prev?.notes ?? '',
    own: true,
    firstType: 'buy' as 'buy' | 'deposit',
    qty: '',
    buyPrice: '',
    fee: '',
    date: todayISO(),
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const initial = useRef(JSON.stringify(f)).current
  const leave = useLeaveGuard(JSON.stringify(f) !== initial && !busy)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  const isCash = f.category === 'cash'

  const total = useMemo(() => {
    const q = readDec(f.qty)
    const p = isCash ? '1' : readDec(f.buyPrice)
    const fee = readDec(f.fee) ?? ''
    if (!q || !p) return null
    return D(q).times(D(p)).plus(D(fee || '0'))
  }, [f.qty, f.buyPrice, f.fee, isCash])

  const changeCategory = (c: AssetCategory) =>
    setF((x) => ({ ...x, category: c, unit: x.unit === CATEGORY_UNIT[x.category] || !x.unit ? CATEGORY_UNIT[c] : x.unit, qty: c === 'realEstate' && !x.qty ? '1' : x.qty }))

  async function submit() {
    if (busy) return
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Give the asset a name.'
    if (!validCurrency(f.currency)) e.currency = 'Use a currency code of 2 to 6 letters, e.g. IDR.'
    const price = isCash ? '1' : readDec(f.price)
    if (price === null) e.price = 'Enter a valid price, e.g. 1500 or 0.25.'
    let first: Parameters<typeof saveAsset>[1]
    if (!prev && f.own) {
      const q = readDec(f.qty)
      const p = isCash ? '1' : readDec(f.buyPrice)
      const fee = readDec(f.fee)
      if (!q || D(q).lte(0)) e.qty = isCash ? 'Enter the amount.' : 'Enter a quantity above zero.'
      if (!isCash && (p === null || p === '')) e.buyPrice = 'Enter the price per unit you paid.'
      if (fee === null) e.fee = 'Enter a valid fee or leave it empty.'
      if (!f.date || f.date > todayISO()) e.date = 'Choose a date that is not in the future.'
      if (!e.qty && !e.buyPrice && !e.fee && !e.date) {
        first = { type: f.firstType, quantity: q!, price: p!, amount: toDec(D(q!).times(D(p!))), fee: fee || '0', date: f.date, notes: 'Initial position' }
      }
    }
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    const currentPrice = price || (first ? first.price : '')
    const a = await saveAsset(
      {
        id: prev?.id ?? newId,
        name: f.name.trim(),
        symbol: f.symbol.trim().toUpperCase(),
        category: f.category,
        currency: f.currency.trim().toUpperCase(),
        unit: isCash ? '' : f.unit.trim(),
        currentPrice,
        priceUpdatedAt: prev ? prev.priceUpdatedAt : currentPrice ? new Date().toISOString() : '',
        notes: f.notes,
        archived: prev?.archived ?? false,
      },
      first,
    )
    toast(prev ? 'Asset updated' : 'Asset added')
    if (prev) nav(-1)
    else nav(`/asset/${a.id}`, { replace: true })
  }

  return (
    <Page title={prev ? 'Edit asset' : 'Add asset'} back onBack={leave}>
      <Section>
        <Label label="Asset name">
          <Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Bank Central Asia, Bitcoin, Antam gold" maxLength={120} autoFocus={!prev} />
          <FieldError msg={errors.name} />
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label label="Ticker or symbol (optional)">
            <Input value={f.symbol} onChange={(e) => set('symbol', e.target.value.toUpperCase())} placeholder="e.g. BBCA" maxLength={20} />
          </Label>
          <Label label="Category">
            <Select<AssetCategory> value={f.category} onChange={changeCategory} options={ASSET_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
          </Label>
        </div>
        <Label label="Currency" group hint={locked ? 'Fixed because transactions are recorded in this currency.' : undefined}>
          {locked ? <Input value={f.currency} disabled /> : <CurrencySelect value={f.currency} onChange={(v) => set('currency', v)} />}
          <FieldError msg={errors.currency} />
        </Label>
        {!isCash && (
          <div className="grid grid-cols-2 gap-3">
            <Label label="Unit label" hint="Shown next to quantities">
              <Input value={f.unit} onChange={(e) => set('unit', e.target.value)} placeholder="shares, g, units" maxLength={20} />
            </Label>
            <Label label="Current estimated price" hint="Per unit. Leave empty to use your purchase price.">
              <DecimalField value={f.price} onChange={(v) => set('price', v)} unit={f.currency} invalid={!!errors.price} ariaLabel="Current estimated price per unit" />
              <FieldError msg={errors.price} />
            </Label>
          </div>
        )}
        {isCash && <Notice className="mb-4">Cash is tracked as an amount. Deposits and withdrawals change the balance; interest counts as income.</Notice>}
      </Section>

      {!prev && (
        <Section title="Starting position">
          <Card>
            <Toggle checked={f.own} onChange={(v) => set('own', v)} label={isCash ? 'Record the current balance' : 'I already own this asset'} hint="Off: add it now and record transactions later." />
            {f.own && (
              <div className="mt-2">
                {!isCash && (
                  <Label label="How did you get it?" group>
                    <Segmented
                      value={f.firstType}
                      onChange={(v) => set('firstType', v)}
                      options={[
                        { value: 'buy', label: 'Bought it' },
                        { value: 'deposit', label: 'Transferred in' },
                      ]}
                    />
                  </Label>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Label label={isCash ? 'Amount' : 'Quantity'}>
                    <DecimalField value={f.qty} onChange={(v) => set('qty', v)} unit={isCash ? f.currency : f.unit} invalid={!!errors.qty} ariaLabel={isCash ? 'Amount' : 'Quantity'} />
                    <FieldError msg={errors.qty} />
                  </Label>
                  {!isCash && (
                    <Label label="Price paid per unit">
                      <DecimalField value={f.buyPrice} onChange={(v) => set('buyPrice', v)} unit={f.currency} invalid={!!errors.buyPrice} ariaLabel="Price paid per unit" />
                      <FieldError msg={errors.buyPrice} />
                    </Label>
                  )}
                  <Label label="Fees (optional)">
                    <DecimalField value={f.fee} onChange={(v) => set('fee', v)} unit={f.currency} invalid={!!errors.fee} ariaLabel="Fees" />
                    <FieldError msg={errors.fee} />
                  </Label>
                  <Label label="Purchase date">
                    <Input type="date" value={f.date} max={todayISO()} onChange={(e) => set('date', e.target.value)} />
                    <FieldError msg={errors.date} />
                  </Label>
                </div>
                {total && validCurrency(f.currency) && (
                  <p className="text-sm text-muted">
                    Total cost: <Money v={total} cur={f.currency} className="font-semibold text-ink" /> (fees included in your average price)
                  </p>
                )}
                <p className="mt-2 text-xs text-muted">Bought in several lots? Record the first one here, then add the others as Buy transactions with their own dates and prices.</p>
              </div>
            )}
          </Card>
        </Section>
      )}

      <Section title="Notes">
        <TextArea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={4} placeholder="Why you own it, where it is held, anything you want to remember" maxLength={5000} />
      </Section>

      <FormFooter>
        <Button variant="ghost" onClick={leave}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={submit} disabled={busy}>
          {prev ? 'Save changes' : 'Add asset'}
        </Button>
      </FormFooter>
    </Page>
  )
}
