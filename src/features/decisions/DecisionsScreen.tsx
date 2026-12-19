import { CalendarClock, ClipboardCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Card, Chip, ChipRow, Empty, Fab, Page, SearchField } from '../../components/ui'
import { STATUS_LABEL } from '../../constants/labels'
import { useData } from '../../services/store'
import { DECISION_STATUSES, type DecisionStatus } from '../../types/models'
import { fmtDate, todayISO } from '../../utils/date'
import { Confidence, StatusBadge, TypeBadge } from './shared'

export default function DecisionsScreen() {
  const nav = useNavigate()
  const d = useData()
  const [tab, setTab] = useState<DecisionStatus | 'open' | 'all'>('open')
  const [q, setQ] = useState('')
  const today = todayISO()
  const isOpen = (s: DecisionStatus) => s === 'pending' || s === 'executed' || s === 'review'
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.decisions
      .filter((x) => (tab === 'all' ? true : tab === 'open' ? isOpen(x.status) : x.status === tab))
      .filter((x) => !s || x.assetName.toLowerCase().includes(s) || x.thesis.toLowerCase().includes(s) || x.reason.toLowerCase().includes(s))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  }, [d.decisions, tab, q])
  const count = (s: DecisionStatus) => d.decisions.filter((x) => x.status === s).length

  return (
    <Page title="Investment Decisions" subtitle="Judge the reasoning, not only the result" back>
      {d.decisions.length > 0 && (
        <>
          <div className="mb-3">
            <SearchField value={q} onChange={setQ} placeholder="Search decisions" />
          </div>
          <ChipRow label="Filter by status">
            <Chip active={tab === 'open'} onClick={() => setTab('open')}>Open</Chip>
            {DECISION_STATUSES.map((s) => (
              <Chip key={s} active={tab === s} onClick={() => setTab(s)}>
                {STATUS_LABEL[s]} {count(s) > 0 && <span className="text-xs opacity-70">{count(s)}</span>}
              </Chip>
            ))}
            <Chip active={tab === 'all'} onClick={() => setTab('all')}>All</Chip>
          </ChipRow>
        </>
      )}
      {list.length ? (
        <div className="space-y-2">
          {list.map((x) => {
            const due = x.reviewDate && x.reviewDate <= today && isOpen(x.status)
            return (
              <Card key={x.id} onClick={() => nav(`/decisions/${x.id}`)}>
                <div className="flex items-center gap-2">
                  <TypeBadge t={x.type} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{x.assetName}</span>
                  <StatusBadge s={x.status} />
                </div>
                {x.thesis && <p className="mt-2 line-clamp-2 text-sm text-ink/85">{x.thesis}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>{fmtDate(x.date)}</span>
                  <Confidence n={x.confidence} />
                  {x.reviewDate && (
                    <span className={due ? 'inline-flex items-center gap-1 font-medium text-warn' : 'inline-flex items-center gap-1'}>
                      <CalendarClock size={12} /> {due ? 'Review due' : 'Review'} {fmtDate(x.reviewDate)}
                    </span>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      ) : d.decisions.length ? (
        <Empty title="Nothing here" text="No decisions match this filter." />
      ) : (
        <Empty
          icon={<ClipboardCheck size={32} />}
          title="Record a decision before you act"
          text="Write your thesis, risks and confidence, then set a review date. Later you can check whether your reasoning held up."
          action={<Button variant="primary" onClick={() => nav('/decisions/new')}>Record a decision</Button>}
        />
      )}
      <Fab label="New decision" onClick={() => nav('/decisions/new')} />
    </Page>
  )
}
