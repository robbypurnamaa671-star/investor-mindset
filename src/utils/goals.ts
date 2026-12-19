import type { InvestmentGoal } from '../types/models'
import { daysBetween, todayISO } from './date'
import { Big, D, fmtNum, ZERO } from './decimal'

export interface GoalStatus {
  ratio: Big
  pctNumber: number
  pctText: string
  remaining: Big
  reached: boolean
  daysLeft: number | null
  overdue: boolean
}

/** Progress toward a goal. The percentage is capped at 100 for display; amounts are exact. */
export function goalProgress(g: Pick<InvestmentGoal, 'targetAmount' | 'currentAmount' | 'targetDate'>, today = todayISO()): GoalStatus {
  const target = D(g.targetAmount)
  const cur = D(g.currentAmount)
  const ratio = target.gt(0) ? cur.div(target) : ZERO
  const capped = ratio.gt(1) ? new Big(1) : ratio.lt(0) ? ZERO : ratio
  const remaining = target.minus(cur).lt(0) ? ZERO : target.minus(cur)
  const reached = cur.gte(target)
  const daysLeft = g.targetDate ? daysBetween(today, g.targetDate) : null
  return {
    ratio,
    pctNumber: Number(capped.times(100).toFixed(2)),
    pctText: `${fmtNum(capped.times(100), 1, 0)}%`,
    remaining,
    reached,
    daysLeft,
    overdue: daysLeft !== null && daysLeft < 0 && !reached,
  }
}
