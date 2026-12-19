import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { DecimalField, readDec } from '../../components/finance'
import { Button, Chip, FieldError, FormFooter, Input, Label, Page, Section, Segmented, Select, TextArea, useLeaveGuard } from '../../components/ui'
import { COMMON_CURRENCIES, GOAL_LABEL } from '../../constants/labels'
import { findById, saveRecord, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { GOAL_CATEGORIES, type GoalCategory, type InvestmentGoal } from '../../types/models'
import { todayISO } from '../../utils/date'
import { D, decToInput } from '../../utils/decimal'
import { uid } from '../../utils/util'

const UNIT_SUGGESTIONS = [...COMMON_CURRENCIES.slice(0, 4), 'g', 'BTC', 'units']

export default function GoalForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const prefs = usePrefs()
  const prev = findById('goals', id)
  const newId = useRef(uid()).current
  const [f, setF] = useState(() => ({
    name: prev?.name ?? '',
    category: (prev?.category ?? 'portfolio') as GoalCategory,
    target: decToInput(prev?.targetAmount ?? ''),
    current: decToInput(prev?.currentAmount ?? ''),
    currency: prev?.currency ?? prefs.baseCurrency,
    targetDate: prev?.targetDate ?? '',
    description: prev?.description ?? '',
    priority: (prev?.priority ?? 'medium') as InvestmentGoal['priority'],
  }))
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const initial = useRef(JSON.stringify(f)).current
  const leave = useLeaveGuard(JSON.stringify(f) !== initial && !busy)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  async function save() {
    if (busy) return
    const e: Record<string, string> = {}
    const target = readDec(f.target)
    const current = readDec(f.current)
    if (!f.name.trim()) e.name = 'Name the goal.'
    if (!target || D(target).lte(0)) e.target = 'Enter a target above zero.'
    if (current === null) e.current = 'Enter a valid amount or leave it empty.'
    if (!/^[A-Za-z0-9]{1,12}$/.test(f.currency.trim())) e.currency = 'Use a currency code (IDR) or a unit (g, BTC).'
    setErr(e)
    if (Object.keys(e).length) return
    setBusy(true)
    const cur = current || '0'
    const reached = D(cur).gte(D(target!))
    const history = prev?.history ?? (D(cur).gt(0) ? [{ id: uid(), date: todayISO(), amount: cur, note: 'Starting amount' }] : [])
    const changed = prev && prev.currentAmount !== cur ? [...history, { id: uid(), date: todayISO(), amount: cur, note: 'Edited' }] : history
    const rec = await saveRecord('goals', {
      id: prev?.id ?? newId, name: f.name.trim(), category: f.category, targetAmount: target!, currentAmount: cur,
      currency: /^[a-z]{3}$/.test(f.currency.trim()) ? f.currency.trim().toUpperCase() : f.currency.trim(), targetDate: f.targetDate, description: f.description.trim(), priority: f.priority,
      history: changed, achievedAt: reached ? prev?.achievedAt || new Date().toISOString() : '',
    })
    toast(prev ? 'Goal updated' : 'Goal created')
    if (prev) nav(-1)
    else nav(`/goals/${rec.id}`, { replace: true })
  }

  return (
    <Page title={prev ? 'Edit goal' : 'New goal'} back onBack={leave}>
      <Section>
        <Label label="Goal name">
          <Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Build a Rp100 million portfolio" maxLength={120} />
          <FieldError msg={err.name} />
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label label="Category">
            <Select<GoalCategory> value={f.category} onChange={(v) => set('category', v)} options={GOAL_CATEGORIES.map((c) => ({ value: c, label: GOAL_LABEL[c] }))} />
          </Label>
          <Label label="Currency or unit">
            <Input value={f.currency} onChange={(e) => set('currency', e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 12))} maxLength={12} />
            <FieldError msg={err.currency} />
          </Label>
        </div>
        <div className="-mt-2 mb-4 flex flex-wrap gap-1.5">
          {UNIT_SUGGESTIONS.map((u) => (
            <Chip key={u} active={f.currency === u} onClick={() => set('currency', u)}>{u}</Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Label label="Target amount">
            <DecimalField value={f.target} onChange={(v) => set('target', v)} unit={f.currency} invalid={!!err.target} ariaLabel="Target amount" />
            <FieldError msg={err.target} />
          </Label>
          <Label label="Current amount">
            <DecimalField value={f.current} onChange={(v) => set('current', v)} unit={f.currency} invalid={!!err.current} ariaLabel="Current amount" />
            <FieldError msg={err.current} />
          </Label>
        </div>
        <Label label="Target date (optional)">
          <Input type="date" value={f.targetDate} onChange={(e) => set('targetDate', e.target.value)} />
        </Label>
        <Label label="Priority" group>
          <Segmented value={f.priority} onChange={(v) => set('priority', v)} options={[{ value: 'high', label: 'High' }, { value: 'medium', label: 'Medium' }, { value: 'low', label: 'Low' }]} />
        </Label>
        <Label label="Description (optional)">
          <TextArea value={f.description} onChange={(e) => set('description', e.target.value)} rows={3} maxLength={4000} placeholder="Why this goal matters to you" />
        </Label>
      </Section>
      <FormFooter>
        <Button variant="ghost" onClick={leave}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={save} disabled={busy}>{prev ? 'Save changes' : 'Create goal'}</Button>
      </FormFooter>
    </Page>
  )
}
