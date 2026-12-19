import { isMoneyCode, fmtMoney, fmtQty } from '../../utils/decimal'
import type { Big } from '../../utils/decimal'

/** Goals can be money (IDR, USD…) or units (g, BTC, units). */
export function fmtGoal(v: Big | string, unit: string) {
  return isMoneyCode(unit) ? fmtMoney(v, unit) : `${fmtQty(v)} ${unit}`
}
