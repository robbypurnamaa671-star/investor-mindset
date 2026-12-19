import { ArrowDownLeft, ArrowUpRight, BadgeDollarSign, Banknote, CircleMinus, Coins, Repeat, SlidersHorizontal } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Money } from '../../components/finance'
import { TX_LABEL } from '../../constants/labels'
import { findById, useData } from '../../services/store'
import type { InvestmentTransaction, TxType } from '../../types/models'
import { fmtDate } from '../../utils/date'
import { D, fmtPrice, fmtQty } from '../../utils/decimal'
import { cx } from '../../utils/util'

export const TX_ICON: Record<TxType, typeof Coins> = {
  buy: ArrowDownLeft, sell: ArrowUpRight, deposit: Banknote, withdrawal: CircleMinus, dividend: Coins, interest: BadgeDollarSign, fee: Repeat, adjustment: SlidersHorizontal,
}

/** Signed cash effect of a transaction for display (money out negative, money in positive). */
export function txCash(t: InvestmentTransaction) {
  const gross = D(t.quantity).abs().times(D(t.price))
  const fee = D(t.fee)
  switch (t.type) {
    case 'buy':
    case 'deposit':
      return gross.plus(fee).times(-1)
    case 'sell':
      return gross.minus(fee)
    case 'withdrawal':
      return D(t.price).gt(0) ? gross.minus(fee) : fee.times(-1)
    case 'dividend':
    case 'interest':
      return D(t.amount).minus(fee)
    case 'fee':
      return D(t.amount).plus(fee).times(-1)
    case 'adjustment':
      return fee.times(-1)
  }
}

export function TxRow({ tx, showAsset }: { tx: InvestmentTransaction; showAsset?: boolean }) {
  const nav = useNavigate()
  useData()
  const a = findById('assets', tx.assetId)
  const cur = a?.currency ?? ''
  const Icon = TX_ICON[tx.type]
  const unit = a?.unit ? ` ${a.unit}` : ''
  const detail =
    tx.type === 'buy' || tx.type === 'sell' || tx.type === 'deposit'
      ? `${fmtQty(tx.quantity)}${unit} × ${fmtPrice(tx.price, cur)}`
      : tx.type === 'withdrawal'
        ? `${fmtQty(tx.quantity)}${unit} out`
        : tx.type === 'adjustment'
          ? `${D(tx.quantity).gt(0) ? '+' : ''}${fmtQty(tx.quantity)}${unit}`
          : TX_LABEL[tx.type]
  const cash = txCash(tx)
  return (
    <button
      type="button"
      onClick={() => nav(`/tx/${tx.id}/edit`)}
      className="flex min-h-16 w-full items-center gap-3 border-b border-line/60 px-4 py-2.5 text-left last:border-0 active:bg-surface-2"
    >
      <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tx.type === 'sell' || tx.type === 'dividend' || tx.type === 'interest' ? 'bg-gold-soft text-gold-ink' : 'bg-accent-soft text-accent-strong')}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-medium">
          {TX_LABEL[tx.type]}
          {showAsset && a ? ` · ${a.name}` : ''}
        </span>
        <span className="block truncate text-xs text-muted">
          {fmtDate(tx.date)} · {detail}
        </span>
      </span>
      <span className="text-right">
        <Money v={cash} cur={cur} signed className={cx('block text-sm font-semibold', cash.gt(0) ? 'text-good' : 'text-ink')} />
        {D(tx.fee).gt(0) && <span className="block text-[0.6875rem] text-muted">fee <Money v={tx.fee} cur={cur} /></span>}
      </span>
    </button>
  )
}
