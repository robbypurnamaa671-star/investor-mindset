import { CheckSquare, ScrollText, Square } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Button, Card, Chip, FieldError, FormFooter, Input, Label, Page, Section, Segmented, Select, TextArea, useLeaveGuard } from '../../components/ui'
import { DECISION_LABEL, STATUS_LABEL } from '../../constants/labels'
import { findById, saveRecord, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { DECISION_STATUSES, DECISION_TYPES, type DecisionStatus, type DecisionType } from '../../types/models'
import { fmtDate, plusMonths, todayISO } from '../../utils/date'
import { cx, uid } from '../../utils/util'

export default function DecisionForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const d = useData()
  const prev = findById('decisions', id)
  const newId = useRef(uid()).current
  const startAsset = findById('assets', prev?.assetId ?? params.get('asset') ?? '')
  const [f, setF] = useState(() => ({
    assetId: startAsset?.id ?? '',
    assetName: prev?.assetName ?? startAsset?.name ?? '',
    type: (prev?.type ?? 'buy') as DecisionType,
    date: prev?.date ?? todayISO(),
    thesis: prev?.thesis ?? '',
    expectedOutcome: prev?.expectedOutcome ?? '',
    risks: prev?.risks ?? '',
    reason: prev?.reason ?? '',
    confidence: prev?.confidence ?? 3,
    reviewDate: prev?.reviewDate ?? plusMonths(todayISO(), 3),
    status: (prev?.status ?? 'pending') as DecisionStatus,
    rulesReviewed: prev?.rulesReviewed ?? false,
  }))
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const initial = useRef(JSON.stringify(f)).current
  const leave = useLeaveGuard(JSON.stringify(f) !== initial && !busy)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  const rules = [...d.rules].sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.order - b.order)

  async function submit() {
    if (busy) return
    const e: Record<string, string> = {}
    if (!f.assetName.trim()) e.asset = 'Name the asset this decision is about.'
    if (!f.date) e.date = 'Choose the decision date.'
    if (f.reviewDate && f.reviewDate < f.date) e.review = 'The review date should be after the decision date.'
    setErr(e)
    if (Object.keys(e).length) return
    setBusy(true)
    const rec = await saveRecord('decisions', { id: prev?.id ?? newId, ...f, assetName: f.assetName.trim(), review: prev?.review ?? null })
    toast(prev ? 'Decision updated' : 'Decision recorded')
    if (prev) nav(-1)
    else nav(`/decisions/${rec.id}`, { replace: true })
  }

  return (
    <Page title={prev ? 'Edit decision' : 'New investment decision'} back onBack={leave}>
      {!prev && (
        <Section title="Before you decide">
          <Card>
            <div className="mb-2 flex items-center gap-2">
              <ScrollText size={18} className="text-gold-ink" />
              <h2 className="font-semibold">Review your investment rules</h2>
            </div>
            {rules.length ? (
              <ul className="mb-3 space-y-1.5 text-[0.9375rem]">
                {rules.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                    <span>{r.text}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-3 text-sm text-muted">
                You have no personal rules yet.{' '}
                <button type="button" className="font-medium text-accent-strong underline" onClick={() => nav('/rules')}>Write your principles</button> so you can check every decision against them.
              </p>
            )}
            <button type="button" role="checkbox" aria-checked={f.rulesReviewed} onClick={() => set('rulesReviewed', !f.rulesReviewed)} className="flex min-h-11 items-center gap-2 text-left text-[0.9375rem] font-medium">
              {f.rulesReviewed ? <CheckSquare size={22} className="text-accent" /> : <Square size={22} className="text-muted" />}
              This decision is consistent with my rules
            </button>
          </Card>
        </Section>
      )}

      <Section title="Decision">
        <Label label="Asset" hint="Pick one you track, or type any name (useful for Watch decisions).">
          <Select
            value={f.assetId}
            onChange={(v) => {
              const a = findById('assets', v)
              setF((x) => ({ ...x, assetId: v, assetName: a ? a.name : x.assetId ? '' : x.assetName }))
            }}
            options={[{ value: '', label: 'Not in my portfolio' }, ...d.assets.map((a) => ({ value: a.id, label: a.name }))]}
          />
          {!f.assetId && <Input className="mt-2" value={f.assetName} onChange={(e) => set('assetName', e.target.value)} placeholder="Asset name" maxLength={120} aria-label="Asset name" />}
          <FieldError msg={err.asset} />
        </Label>
        <Label label="Decision type" group>
          <Segmented value={f.type} onChange={(v) => set('type', v)} options={DECISION_TYPES.map((t) => ({ value: t, label: DECISION_LABEL[t] }))} />
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label label="Decision date">
            <Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} />
            <FieldError msg={err.date} />
          </Label>
          <Label label="Status">
            <Select<DecisionStatus> value={f.status} onChange={(v) => set('status', v)} options={DECISION_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
          </Label>
        </div>
        <Label label="Investment thesis" hint="What do you believe about this asset, and why?">
          <TextArea value={f.thesis} onChange={(e) => set('thesis', e.target.value)} rows={4} maxLength={4000} />
        </Label>
        <Label label="Reason for the decision">
          <TextArea value={f.reason} onChange={(e) => set('reason', e.target.value)} rows={3} maxLength={4000} placeholder="Why now? Is this research or emotion?" />
        </Label>
        <Label label="Expected outcome">
          <TextArea value={f.expectedOutcome} onChange={(e) => set('expectedOutcome', e.target.value)} rows={3} maxLength={4000} placeholder="What do you expect to happen, and over what time?" />
        </Label>
        <Label label="Potential risks">
          <TextArea value={f.risks} onChange={(e) => set('risks', e.target.value)} rows={3} maxLength={4000} placeholder="What could make this thesis wrong?" />
        </Label>
        <Label label={`Confidence: ${f.confidence} of 5`} group>
          <div className="flex gap-2" role="radiogroup" aria-label="Confidence level">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={f.confidence === n}
                onClick={() => set('confidence', n)}
                className={cx('h-12 flex-1 rounded-2xl border text-base font-semibold transition', f.confidence === n ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface')}
              >
                {n}
              </button>
            ))}
          </div>
          <span className="mt-1 flex justify-between text-xs text-muted"><span>Unsure</span><span>Very confident</span></span>
        </Label>
        <Label label="Planned review date">
          <Input type="date" value={f.reviewDate} onChange={(e) => set('reviewDate', e.target.value)} />
          <FieldError msg={err.review} />
        </Label>
        <div className="-mt-2 mb-4 flex flex-wrap gap-2">
          {[
            ['1 month', plusMonths(f.date || todayISO(), 1)],
            ['3 months', plusMonths(f.date || todayISO(), 3)],
            ['6 months', plusMonths(f.date || todayISO(), 6)],
            ['1 year', plusMonths(f.date || todayISO(), 12)],
          ].map(([label, v]) => (
            <Chip key={label} active={f.reviewDate === v} onClick={() => set('reviewDate', v)}>{label}</Chip>
          ))}
          {f.reviewDate && <span className="self-center text-xs text-muted">{fmtDate(f.reviewDate)}</span>}
        </div>
      </Section>
      <FormFooter>
        <Button variant="ghost" onClick={leave}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={submit} disabled={busy}>{prev ? 'Save changes' : 'Record decision'}</Button>
      </FormFooter>
    </Page>
  )
}
