import { CalendarClock, Target, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Badge, Button, Card, Empty, Fab, Page, ProgressBar, Segmented } from '../../components/ui'
import { GOAL_LABEL } from '../../constants/labels'
import { usePrefs, useData } from '../../services/store'
import { fmtDate } from '../../utils/date'
import { goalProgress } from '../../utils/goals'
import { fmtGoal } from './shared'

export default function GoalsScreen() {
  const nav = useNavigate()
  const d = useData()
  const { hideValues } = usePrefs()
  const [tab, setTab] = useState<'active' | 'achieved'>('active')
  const order = ['high', 'medium', 'low']
  const list = d.goals.filter((g) => (tab === 'active' ? !g.achievedAt : !!g.achievedAt)).sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority) || (a.targetDate || '9').localeCompare(b.targetDate || '9'))
  return (
    <Page title="Financial Goals" subtitle="Targets you set, progress you record" back>
      {d.goals.length > 0 && (
        <Segmented className="mb-4" value={tab} onChange={setTab} options={[{ value: 'active', label: `Active (${d.goals.filter((g) => !g.achievedAt).length})` }, { value: 'achieved', label: `Achieved (${d.goals.filter((g) => g.achievedAt).length})` }]} />
      )}
      {list.length ? (
        <div className="space-y-2">
          {list.map((g) => {
            const p = goalProgress(g)
            return (
              <Card key={g.id} onClick={() => nav(`/goals/${g.id}`)}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold leading-snug">{g.name}</h3>
                    <p className="text-xs text-muted">{GOAL_LABEL[g.category]}</p>
                  </div>
                  {g.achievedAt ? <Badge tone="good"><Trophy size={12} /> Reached</Badge> : <Badge tone={g.priority === 'high' ? 'gold' : 'muted'}>{g.priority} priority</Badge>}
                </div>
                <div className="mt-3 flex items-baseline justify-between text-sm">
                  <span className="num font-semibold">{hideValues ? '••••' : fmtGoal(g.currentAmount, g.currency)}</span>
                  <span className="num text-muted">of {hideValues ? '••••' : fmtGoal(g.targetAmount, g.currency)}</span>
                </div>
                <ProgressBar pct={p.pctNumber} tone={p.reached ? 'good' : 'accent'} className="mt-1.5" />
                <div className="mt-1.5 flex justify-between text-xs text-muted">
                  <span className="num font-medium text-ink">{p.pctText}</span>
                  {g.targetDate && (
                    <span className={p.overdue ? 'inline-flex items-center gap-1 text-warn' : 'inline-flex items-center gap-1'}>
                      <CalendarClock size={12} /> {p.overdue ? 'Target date passed' : `By ${fmtDate(g.targetDate)}`}
                    </span>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      ) : tab === 'achieved' ? (
        <Empty icon={<Trophy size={28} />} title="No goals reached yet" text="Reached goals move here, with the date you reached them." />
      ) : (
        <Empty
          icon={<Target size={32} />}
          title="Set a goal worth working toward"
          text="An emergency fund, a portfolio size, grams of gold, monthly passive income. Progress is updated by you, with no promised returns."
          action={<Button variant="primary" onClick={() => nav('/goals/new')}>Create a goal</Button>}
        />
      )}
      <Fab label="New goal" onClick={() => nav('/goals/new')} />
    </Page>
  )
}
