import { Pencil, Plus, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { LineChart } from '../../components/charts'
import { DecimalField, readDec, Row } from '../../components/finance'
import { Badge, Button, Card, confirmDialog, FieldError, IconButton, Input, Label, Notice, Page, ProgressBar, Section, Sheet } from '../../components/ui'
import { GOAL_LABEL } from '../../constants/labels'
import { usePortfolio } from '../../hooks/usePortfolio'
import { findById, removeRecord, updateGoalProgress, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { fmtDate, fmtShort, todayISO } from '../../utils/date'
import { decToInput, fmtNum, toChartNumber, toDec, D } from '../../utils/decimal'
import { goalProgress } from '../../utils/goals'
import { fmtGoal } from './shared'

export default function GoalDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  useData()
  const { hideValues } = usePrefs()
  const g = findById('goals', id)
  const [open, setOpen] = useState(false)
  const { totals } = usePortfolio(g?.currency && /^[A-Z]{3}$/.test(g.currency) ? g.currency : undefined)
  if (!g) return <Navigate to="/goals" replace />
  const p = goalProgress(g)
  const hide = (s: string) => (hideValues ? '••••' : s)
  const hist = [...g.history].sort((a, b) => a.date.localeCompare(b.date) || 0)
  const portfolioMatch = g.category === 'portfolio' && totals.currency === g.currency && totals.value.gt(0)

  return (
    <Page
      title={g.name}
      subtitle={GOAL_LABEL[g.category]}
      back
      actions={
        <>
          <IconButton label="Edit goal" onClick={() => nav(`/goals/${g.id}/edit`)}>
            <Pencil size={20} />
          </IconButton>
          <IconButton
            label="Delete goal"
            onClick={async () => {
              if (!(await confirmDialog({ title: 'Delete this goal?', text: 'Its progress history is deleted too.', confirm: 'Delete', danger: true }))) return
              await removeRecord('goals', g.id, 'Goal deleted')
              nav('/goals', { replace: true })
            }}
          >
            <Trash2 size={20} />
          </IconButton>
        </>
      }
    >
      <Card className="mb-4">
        {g.achievedAt && (
          <Badge tone="good" className="mb-2"><Trophy size={12} /> Reached {fmtDate(g.achievedAt.slice(0, 10))}</Badge>
        )}
        <p className="text-xs text-muted">Current amount</p>
        <p className="num text-[1.75rem] font-bold leading-tight">{hide(fmtGoal(g.currentAmount, g.currency))}</p>
        <ProgressBar pct={p.pctNumber} tone={p.reached ? 'good' : 'accent'} className="mt-3 h-3" />
        <p className="num mt-1.5 text-sm font-semibold">{p.pctText} completed</p>
        <div className="mt-3">
          <Row label="Target">{hide(fmtGoal(g.targetAmount, g.currency))}</Row>
          <Row label="Remaining">{hide(fmtGoal(p.remaining, g.currency))}</Row>
          {g.targetDate && (
            <Row label="Target date" hint={p.daysLeft !== null && !p.reached ? (p.daysLeft >= 0 ? `${p.daysLeft} days left` : 'Passed') : undefined}>
              {fmtDate(g.targetDate)}
            </Row>
          )}
          <Row label="Priority"><span className="capitalize">{g.priority}</span></Row>
        </div>
        {g.description && <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{g.description}</p>}
        <Button variant="primary" className="mt-4 w-full" icon={<Plus size={18} />} onClick={() => setOpen(true)}>Update progress</Button>
      </Card>
      {p.overdue && (
        <Notice tone="warn" className="mb-4">The target date has passed. You can move it, or keep going at your own pace. Progress is what matters.</Notice>
      )}

      {hist.length >= 2 && (
        <Section title="Progress over time">
          <Card>
            <LineChart
              title={`${g.name} progress`}
              labels={hist.map((h) => fmtShort(h.date))}
              series={[
                { name: 'Amount', color: 'var(--chart)', values: hist.map((h) => toChartNumber(D(h.amount))) },
                { name: 'Target', color: 'var(--chart-2)', values: hist.map(() => toChartNumber(D(g.targetAmount))), dashed: true },
              ]}
              format={(v) => fmtNum(String(v), 2)}
            />
          </Card>
        </Section>
      )}

      <Section title="Progress history">
        {hist.length ? (
          <Card className="p-0">
            {[...hist].reverse().map((h) => (
              <div key={h.id} className="flex items-center gap-3 border-b border-line/60 px-4 py-2.5 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{fmtDate(h.date)}</p>
                  {h.note && <p className="truncate text-xs text-muted">{h.note}</p>}
                </div>
                <span className="num text-sm font-semibold">{hide(fmtGoal(h.amount, g.currency))}</span>
              </div>
            ))}
          </Card>
        ) : (
          <p className="text-sm text-muted">Each progress update is kept here.</p>
        )}
      </Section>
      <p className="text-xs text-muted">Goals track what you record. They are not a promise that a target or return will be reached.</p>

      {open && <ProgressSheet goalId={g.id} unit={g.currency} current={g.currentAmount} suggestion={portfolioMatch ? toDec(totals.value.round(2)) : ''} onClose={() => setOpen(false)} />}
    </Page>
  )
}

function ProgressSheet({ goalId, unit, current, suggestion, onClose }: { goalId: string; unit: string; current: string; suggestion: string; onClose: () => void }) {
  const [raw, setRaw] = useState(decToInput(current))
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayISO())
  const [err, setErr] = useState('')
  async function save() {
    const v = readDec(raw)
    if (!v) return setErr('Enter the new amount.')
    await updateGoalProgress(goalId, v, note, date)
    toast('Progress updated')
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Update progress" footer={<Button variant="primary" className="flex-1" onClick={save}>Save</Button>}>
      <Label label="New total amount" hint="Enter where you stand now, not the change.">
        <DecimalField value={raw} onChange={(v) => (setRaw(v), setErr(''))} unit={unit} invalid={!!err} ariaLabel="New total amount" />
        <FieldError msg={err} />
      </Label>
      {suggestion && (
        <button type="button" className="-mt-2 mb-4 text-sm font-medium text-accent-strong underline" onClick={() => setRaw(decToInput(suggestion))}>
          Use current recorded portfolio value
        </button>
      )}
      <Label label="Date">
        <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
      </Label>
      <Label label="Note (optional)">
        <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Added monthly savings" />
      </Label>
    </Sheet>
  )
}
