import { useSearchParams } from 'react-router'
import { Page, Segmented } from '../../components/ui'
import Allocation from '../allocation/Allocation'
import Performance from '../performance/Performance'
import Snapshots from '../performance/Snapshots'

type Tab = 'performance' | 'allocation' | 'history'

export default function InsightsScreen() {
  const [params, setParams] = useSearchParams()
  const tab = (['performance', 'allocation', 'history'].includes(params.get('tab') ?? '') ? params.get('tab') : 'performance') as Tab
  return (
    <Page title="Insights" subtitle="Based on your own records and prices">
      <Segmented
        className="mb-4"
        value={tab}
        onChange={(v) => (setParams({ tab: v }, { replace: true }), window.scrollTo(0, 0))}
        options={[
          { value: 'performance', label: 'Performance' },
          { value: 'allocation', label: 'Allocation' },
          { value: 'history', label: 'Snapshots' },
        ]}
      />
      {tab === 'performance' && <Performance />}
      {tab === 'allocation' && <Allocation />}
      {tab === 'history' && <Snapshots />}
    </Page>
  )
}
