import { useMemo } from 'react'
import { CATEGORY_LABEL } from '../constants/labels'
import { useData, usePrefs } from '../services/store'
import { D } from '../utils/decimal'
import { currenciesOf, summarizeAll, totalsIn, type Rates } from '../utils/portfolio'

/** Portfolio summaries and totals for one currency (default: the base currency). */
export function usePortfolio(currency?: string) {
  const d = useData()
  const { baseCurrency } = usePrefs()
  const sums = useMemo(() => summarizeAll(d.assets, d.transactions), [d.assets, d.transactions])
  const rates = useMemo(() => {
    const r: Rates = {}
    for (const x of d.rates) r[x.currency] = D(x.rate)
    return r
  }, [d.rates])
  const cur = currency ?? baseCurrency
  const totals = useMemo(() => totalsIn(sums, cur, baseCurrency, rates), [sums, cur, baseCurrency, rates])
  const currencies = useMemo(() => currenciesOf(d.assets, baseCurrency), [d.assets, baseCurrency])
  return { sums, rates, totals, currency: cur, base: baseCurrency, currencies }
}

export const categoryLabel = (c: keyof typeof CATEGORY_LABEL) => CATEGORY_LABEL[c]
