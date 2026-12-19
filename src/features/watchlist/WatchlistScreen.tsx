import { Eye, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { CategoryTag, CurrencySelect, DecimalField, PriceAge, readDec, validCurrency } from '../../components/finance'
import { Button, Card, Empty, FieldError, Fab, IconButton, Input, Label, Page, Select, Sheet, TextArea } from '../../components/ui'
import { CATEGORY_LABEL } from '../../constants/labels'
import { removeRecord, saveRecord, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { ASSET_CATEGORIES, type AssetCategory, type WatchlistItem } from '../../types/models'
import { D, decToInput, fmtPct, fmtPrice } from '../../utils/decimal'
import { uid } from '../../utils/util'

export default function WatchlistScreen() {
  const d = useData()
  const [edit, setEdit] = useState<WatchlistItem | 'new' | null>(null)
  const list = [...d.watchlist].sort((a, b) => a.name.localeCompare(b.name))
  return (
    <Page title="Watchlist" subtitle="Assets you are studying, not owning" back>
      {list.length ? (
        <div className="space-y-2">
          {list.map((w) => {
            const est = w.estimatedPrice ? D(w.estimatedPrice) : null
            const tgt = w.targetPrice ? D(w.targetPrice) : null
            const gap = est && tgt && tgt.gt(0) ? est.minus(tgt).div(tgt) : null
            return (
              <Card key={w.id} onClick={() => setEdit(w)}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold">{w.name}</span>
                      {w.symbol && <span className="rounded-md bg-surface-2 px-1.5 text-[0.6875rem] font-medium text-muted">{w.symbol}</span>}
                    </div>
                    <CategoryTag c={w.category} />
                  </div>
                  <div className="num text-right text-sm">
                    <div>{est ? fmtPrice(est, w.currency) : '—'}</div>
                    {tgt && <div className="text-xs text-muted">watching at {fmtPrice(tgt, w.currency)}</div>}
                  </div>
                </div>
                {gap && <p className="mt-1.5 text-xs text-muted">Your estimate is {fmtPct(gap.abs(), { dp: 1 })} {gap.gte(0) ? 'above' : 'below'} your observation price.</p>}
                {w.reason && <p className="mt-1.5 line-clamp-2 text-sm text-ink/85">{w.reason}</p>}
                {est && <PriceAge at={w.priceUpdatedAt} className="mt-1" />}
              </Card>
            )
          })}
        </div>
      ) : (
        <Empty icon={<Eye size={32} />} title="Nothing on your watchlist" text="Keep assets you're researching here, with the reason you're interested and a price you'd like to look at again. No live prices, no alerts, no pressure." action={<Button variant="primary" icon={<Plus size={18} />} onClick={() => setEdit('new')}>Add to watchlist</Button>} />
      )}
      <p className="mt-4 text-xs text-muted">Prices here are your own estimates. An observation price is a note to yourself, not a buy or sell signal.</p>
      {list.length > 0 && <Fab label="Add" onClick={() => setEdit('new')} />}
      {edit && <WatchSheet item={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function WatchSheet({ item, onClose }: { item: WatchlistItem | null; onClose: () => void }) {
  const prefs = usePrefs()
  const id = useRef(item?.id ?? uid()).current
  const [f, setF] = useState({
    name: item?.name ?? '', symbol: item?.symbol ?? '', category: (item?.category ?? 'stocks') as AssetCategory, currency: item?.currency ?? prefs.baseCurrency,
    est: decToInput(item?.estimatedPrice ?? ''), tgt: decToInput(item?.targetPrice ?? ''), reason: item?.reason ?? '', notes: item?.notes ?? '',
  })
  const [err, setErr] = useState<Record<string, string>>({})
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  async function save() {
    const e: Record<string, string> = {}
    const est = readDec(f.est)
    const tgt = readDec(f.tgt)
    if (!f.name.trim()) e.name = 'Name the asset.'
    if (est === null) e.est = 'Enter a valid price or leave it empty.'
    if (tgt === null) e.tgt = 'Enter a valid price or leave it empty.'
    if (!validCurrency(f.currency)) e.currency = 'Use a currency code, e.g. IDR.'
    setErr(e)
    if (Object.keys(e).length) return
    const changed = est !== (item?.estimatedPrice ?? '')
    await saveRecord('watchlist', {
      id, name: f.name.trim(), symbol: f.symbol.trim().toUpperCase(), category: f.category, currency: f.currency, estimatedPrice: est!, targetPrice: tgt!,
      priceUpdatedAt: changed ? (est ? new Date().toISOString() : '') : item?.priceUpdatedAt ?? '', reason: f.reason.trim(), notes: f.notes.trim(),
    })
    toast(item ? 'Watchlist updated' : 'Added to watchlist')
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? 'Edit watchlist item' : 'Add to watchlist'}
      footer={
        <>
          {item && (
            <IconButton label="Remove from watchlist" className="text-danger" onClick={async () => (await removeRecord('watchlist', item.id, 'Removed from watchlist'), onClose())}>
              <Trash2 size={20} />
            </IconButton>
          )}
          <Button variant="primary" className="flex-1" onClick={save}>Save</Button>
        </>
      }
    >
      <Label label="Asset name">
        <Input value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={120} />
        <FieldError msg={err.name} />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Symbol">
          <Input value={f.symbol} onChange={(e) => set('symbol', e.target.value.toUpperCase())} maxLength={20} />
        </Label>
        <Label label="Category">
          <Select<AssetCategory> value={f.category} onChange={(v) => set('category', v)} options={ASSET_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
        </Label>
      </div>
      <Label label="Currency" group>
        <CurrencySelect value={f.currency} onChange={(v) => set('currency', v)} />
        <FieldError msg={err.currency} />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Estimated price">
          <DecimalField value={f.est} onChange={(v) => set('est', v)} unit={f.currency} invalid={!!err.est} ariaLabel="Estimated price" />
          <FieldError msg={err.est} />
        </Label>
        <Label label="Observation price">
          <DecimalField value={f.tgt} onChange={(v) => set('tgt', v)} unit={f.currency} invalid={!!err.tgt} ariaLabel="Target observation price" />
          <FieldError msg={err.tgt} />
        </Label>
      </div>
      <Label label="Reason for watching">
        <TextArea value={f.reason} onChange={(e) => set('reason', e.target.value)} rows={3} maxLength={4000} />
      </Label>
      <Label label="Personal notes">
        <TextArea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={3} maxLength={5000} />
      </Label>
    </Sheet>
  )
}
