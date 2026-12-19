import { useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button, Card, FormFooter, Label, Page, Section, Segmented, TextArea, Toggle, useLeaveGuard } from '../../components/ui'
import { findById, saveRecord } from '../../services/store'
import { toast } from '../../services/toast'
import type { DecisionReview as Review } from '../../types/models'
import { fmtDate } from '../../utils/date'

type Tri = Review['thesisCorrect']

export default function DecisionReview() {
  const { id } = useParams()
  const nav = useNavigate()
  const x = findById('decisions', id)
  const [f, setF] = useState<Omit<Review, 'reviewedAt'>>(() => ({
    thesisCorrect: x?.review?.thesisCorrect ?? '',
    whatHappened: x?.review?.whatHappened ?? '',
    overlooked: x?.review?.overlooked ?? '',
    soundReasoning: x?.review?.soundReasoning ?? '',
    doDifferently: x?.review?.doDifferently ?? '',
  }))
  const [complete, setComplete] = useState(x?.status !== 'review')
  const [busy, setBusy] = useState(false)
  const initial = useRef(JSON.stringify(f)).current
  const leave = useLeaveGuard(JSON.stringify(f) !== initial && !busy)
  if (!x) return <Navigate to="/decisions" replace />
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }))
  const tri = [
    { value: 'yes' as Tri, label: 'Yes' },
    { value: 'partly' as Tri, label: 'Partly' },
    { value: 'no' as Tri, label: 'No' },
  ]

  async function save() {
    if (busy) return
    setBusy(true)
    await saveRecord('decisions', { ...x!, review: { ...f, reviewedAt: new Date().toISOString() }, status: complete ? 'completed' : 'review' })
    toast(complete ? 'Review saved and decision completed' : 'Review saved')
    nav(-1)
  }

  return (
    <Page title="Review decision" subtitle={`${x.assetName} · ${fmtDate(x.date)}`} back onBack={leave}>
      <Card className="mb-5 bg-surface-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Your thesis then</h2>
        <p className="serif mt-1 whitespace-pre-wrap text-[1rem] leading-relaxed">{x.thesis || 'No thesis was written.'}</p>
        {x.expectedOutcome && <p className="mt-2 text-sm text-muted">Expected: {x.expectedOutcome}</p>}
      </Card>
      <Section>
        <Label label="Was my original thesis correct?" group>
          <Segmented value={f.thesisCorrect} onChange={(v) => set('thesisCorrect', v)} options={tri} />
        </Label>
        <Label label="What actually happened?">
          <TextArea value={f.whatHappened} onChange={(e) => set('whatHappened', e.target.value)} rows={3} maxLength={4000} />
        </Label>
        <Label label="What did I overlook?">
          <TextArea value={f.overlooked} onChange={(e) => set('overlooked', e.target.value)} rows={3} maxLength={4000} />
        </Label>
        <Label label="Was the decision based on sound reasoning?" group hint="A good decision can have a bad outcome, and the other way round.">
          <Segmented value={f.soundReasoning} onChange={(v) => set('soundReasoning', v)} options={tri} />
        </Label>
        <Label label="What would I do differently next time?">
          <TextArea value={f.doDifferently} onChange={(e) => set('doDifferently', e.target.value)} rows={3} maxLength={4000} />
        </Label>
        <Card>
          <Toggle checked={complete} onChange={setComplete} label="Mark decision as completed" hint="Off keeps it Under Review so you can come back to it." />
        </Card>
      </Section>
      <FormFooter>
        <Button variant="ghost" onClick={leave}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={save} disabled={busy}>Save review</Button>
      </FormFooter>
    </Page>
  )
}
