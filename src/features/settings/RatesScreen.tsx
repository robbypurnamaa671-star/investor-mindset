import { Scale, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { DecimalField, readDec } from '../../components/finance'
import { Button, Card, Empty, FieldError, IconButton, Label, Notice, Page, Section } from '../../components/ui'
import { setRate, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { fmtDate } from '../../utils/date'
import { D, decToInput, fmtPrice } from '../../utils/decimal'

export default function RatesScreen() {
  const d = useData()
  const { baseCurrency } = usePrefs()
  const used = [...new Set([...d.assets.map((a) => a.currency), ...d.rates.map((r) => r.currency)])].filter((c) => c !== baseCurrency).sort()
  return (
    <Page title="Exchange rates" subtitle={`Converted into ${baseCurrency}`} back>
      <Notice className="mb-4" icon={<Scale size={18} />}>
        The app never converts currencies on its own. Enter a rate only if you want assets in other currencies combined with your {baseCurrency} totals. Rates are not updated automatically; each one shows when you last set it.
      </Notice>
      {used.length ? (
        <Section>
          <div className="space-y-2">
            {used.map((c) => (
              <RateRow key={c} cur={c} base={baseCurrency} />
            ))}
          </div>
        </Section>
      ) : (
        <Empty title="All your assets use one currency" text={`Assets in another currency will appear here, so you can choose whether to convert them into ${baseCurrency}.`} />
      )}
    </Page>
  )
}

function RateRow({ cur, base }: { cur: string; base: string }) {
  const d = useData()
  const r = d.rates.find((x) => x.currency === cur)
  const [raw, setRaw] = useState(decToInput(r?.rate ?? ''))
  const [err, setErr] = useState('')
  async function save() {
    const v = readDec(raw)
    if (!v || D(v).lte(0)) return setErr('Enter a rate above zero.')
    await setRate(cur, v)
    toast(`${cur} rate saved`)
  }
  return (
    <Card>
      <Label label={`1 ${cur} =`} hint={r ? `Set ${fmtDate(r.date)} · 1 ${cur} = ${fmtPrice(r.rate, base)}` : 'No rate: kept separate'}>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <DecimalField value={raw} onChange={(v) => (setRaw(v), setErr(''))} unit={base} invalid={!!err} ariaLabel={`Value of 1 ${cur} in ${base}`} />
          </div>
          <Button variant="primary" size="sm" onClick={save} disabled={raw === decToInput(r?.rate ?? '')}>Save</Button>
          {r && (
            <IconButton label={`Remove ${cur} rate`} onClick={() => (setRate(cur, null), setRaw(''), toast(`${cur} rate removed`))}>
              <Trash2 size={18} />
            </IconButton>
          )}
        </div>
        <FieldError msg={err} />
      </Label>
    </Card>
  )
}
