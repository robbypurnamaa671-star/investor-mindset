import { CalendarClock, CheckCircle2, MoreVertical, Pencil, PlayCircle, ScrollText, SearchCheck, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { ActionSheet, Button, Card, confirmDialog, IconButton, Notice, Page, Section } from '../../components/ui'
import { findById, removeRecord, saveRecord, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { DecisionStatus } from '../../types/models'
import { fmtDate, fmtWhen, todayISO } from '../../utils/date'
import { Confidence, StatusBadge, TypeBadge } from './shared'

const TRI: Record<string, string> = { yes: 'Yes', partly: 'Partly', no: 'No', '': '—' }

export default function DecisionDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  useData()
  const x = findById('decisions', id)
  const [menu, setMenu] = useState(false)
  if (!x) return <Navigate to="/decisions" replace />
  const asset = findById('assets', x.assetId)
  const open = x.status === 'pending' || x.status === 'executed' || x.status === 'review'
  const due = open && x.reviewDate && x.reviewDate <= todayISO()
  const setStatus = (s: DecisionStatus, msg: string) => saveRecord('decisions', { ...x, status: s }).then(() => toast(msg))

  return (
    <Page
      title={x.assetName}
      subtitle={`Decided ${fmtDate(x.date)}`}
      back
      actions={
        <>
          <IconButton label="Edit decision" onClick={() => nav(`/decisions/${x.id}/edit`)}>
            <Pencil size={20} />
          </IconButton>
          <IconButton label="More actions" onClick={() => setMenu(true)}>
            <MoreVertical size={20} />
          </IconButton>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TypeBadge t={x.type} />
        <StatusBadge s={x.status} />
        <Confidence n={x.confidence} className="ml-1" />
        <span className="text-xs text-muted">confidence {x.confidence}/5</span>
      </div>
      {asset && (
        <button type="button" className="mb-4 text-sm font-medium text-accent-strong underline" onClick={() => nav(`/asset/${asset.id}`)}>
          View {asset.name} in portfolio
        </button>
      )}
      {due && (
        <Notice tone="tip" className="mb-4" icon={<CalendarClock size={18} />} title="Time to review">
          You planned to revisit this decision on {fmtDate(x.reviewDate)}. Look back at your thesis with fresh eyes.
          <div className="mt-2">
            <Button size="sm" variant="primary" onClick={() => nav(`/decisions/${x.id}/review`)}>Review now</Button>
          </div>
        </Notice>
      )}
      <Section title="Reasoning at the time">
        <Card className="space-y-4">
          <Field label="Investment thesis" v={x.thesis} />
          <Field label="Reason for the decision" v={x.reason} />
          <Field label="Expected outcome" v={x.expectedOutcome} />
          <Field label="Potential risks" v={x.risks} />
          <div className="flex items-center gap-2 text-sm">
            <ScrollText size={16} className="text-gold-ink" />
            {x.rulesReviewed ? 'Checked against my investment rules' : 'Rules were not checked when recorded'}
          </div>
          {x.reviewDate && <p className="text-sm text-muted">Planned review: {fmtDate(x.reviewDate)}</p>}
        </Card>
      </Section>

      {open && (
        <Section title="Progress">
          <div className="grid grid-cols-2 gap-2">
            {x.status === 'pending' && <Button icon={<PlayCircle size={16} />} onClick={() => setStatus('executed', 'Marked as executed')}>Mark executed</Button>}
            <Button variant="primary" icon={<SearchCheck size={16} />} onClick={() => nav(`/decisions/${x.id}/review`)}>
              {x.review ? 'Update review' : 'Review decision'}
            </Button>
          </div>
        </Section>
      )}

      {x.review && (
        <Section title="Review" action={<span className="text-xs text-muted">{x.review.reviewedAt ? fmtWhen(x.review.reviewedAt) : ''}</span>}>
          <Card className="space-y-4">
            <p className="text-sm">Original thesis correct: <b>{TRI[x.review.thesisCorrect]}</b> · Sound reasoning: <b>{TRI[x.review.soundReasoning]}</b></p>
            <Field label="What actually happened?" v={x.review.whatHappened} />
            <Field label="What did I overlook?" v={x.review.overlooked} />
            <Field label="What would I do differently next time?" v={x.review.doDifferently} />
            {!open && (
              <Button size="sm" variant="ghost" icon={<Pencil size={16} />} onClick={() => nav(`/decisions/${x.id}/review`)}>Edit review</Button>
            )}
          </Card>
        </Section>
      )}

      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title="Decision"
        actions={[
          ...(open ? [{ label: 'Mark completed', icon: <CheckCircle2 size={18} />, onClick: () => setStatus('completed', 'Decision completed') }] : []),
          ...(x.status !== 'cancelled' ? [{ label: 'Cancel decision', icon: <XCircle size={18} />, onClick: () => setStatus('cancelled', 'Decision cancelled') }] : [{ label: 'Reopen as pending', icon: <PlayCircle size={18} />, onClick: () => setStatus('pending', 'Decision reopened') }]),
          {
            label: 'Delete decision', icon: <Trash2 size={18} />, danger: true,
            onClick: async () => {
              if (!(await confirmDialog({ title: 'Delete this decision?', text: 'Its thesis and review will be removed.', confirm: 'Delete', danger: true }))) return
              await removeRecord('decisions', x.id, 'Decision deleted')
              nav('/decisions', { replace: true })
            },
          },
        ]}
      />
    </Page>
  )
}

function Field({ label, v }: { label: string; v: string }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</h3>
      <p className="mt-1 whitespace-pre-wrap text-[0.9375rem] leading-relaxed">{v.trim() || <span className="text-muted">Not written</span>}</p>
    </div>
  )
}
