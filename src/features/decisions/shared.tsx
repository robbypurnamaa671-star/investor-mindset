import { Badge } from '../../components/ui'
import { DECISION_LABEL, STATUS_LABEL } from '../../constants/labels'
import type { DecisionStatus, DecisionType } from '../../types/models'
import { cx } from '../../utils/util'

export function StatusBadge({ s }: { s: DecisionStatus }) {
  const tone = s === 'pending' ? 'gold' : s === 'executed' ? 'accent' : s === 'review' ? 'warn' : s === 'completed' ? 'good' : 'muted'
  return <Badge tone={tone}>{STATUS_LABEL[s]}</Badge>
}

export function TypeBadge({ t }: { t: DecisionType }) {
  return <Badge tone="sage" className="uppercase tracking-wide">{DECISION_LABEL[t]}</Badge>
}

export function Confidence({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1', className)} aria-label={`Confidence ${n} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cx('h-2 w-2 rounded-full', i <= n ? 'bg-gold' : 'bg-line')} aria-hidden="true" />
      ))}
    </span>
  )
}
