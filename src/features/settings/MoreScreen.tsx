import { ArrowLeftRight, BookMarked, ClipboardCheck, Coins, Eye, Flag, Library, ScrollText, Settings, Sparkles, Target } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Card, MenuRow, Page, Section } from '../../components/ui'
import { useData } from '../../services/store'

export default function MoreScreen() {
  const nav = useNavigate()
  const d = useData()
  const open = d.decisions.filter((x) => x.status === 'pending' || x.status === 'executed' || x.status === 'review').length
  return (
    <Page title="All tools" back>
      <Section title="Investing">
        <Card className="p-0">
          <MenuRow icon={<ArrowLeftRight size={18} />} title="Investment Transactions" sub={`${d.transactions.length} recorded`} onClick={() => nav('/transactions')} />
          <MenuRow icon={<ClipboardCheck size={18} />} title="Investment Decisions" sub={open ? `${open} open` : 'Thesis, risks, review'} onClick={() => nav('/decisions')} />
          <MenuRow icon={<Target size={18} />} title="Financial Goals" sub={`${d.goals.length} goal${d.goals.length === 1 ? '' : 's'}`} onClick={() => nav('/goals')} />
          <MenuRow icon={<Eye size={18} />} title="Watchlist" sub={`${d.watchlist.length} asset${d.watchlist.length === 1 ? '' : 's'}`} onClick={() => nav('/watchlist')} />
          <MenuRow icon={<Coins size={18} />} title="Passive Income" sub="Dividends, interest, rent" onClick={() => nav('/income')} />
        </Card>
      </Section>
      <Section title="Mindset">
        <Card className="p-0">
          <MenuRow icon={<ScrollText size={18} />} title="My Investment Rules" sub={`${d.rules.length} principle${d.rules.length === 1 ? '' : 's'}`} onClick={() => nav('/rules')} />
          <MenuRow icon={<Sparkles size={18} />} title="Daily Reflection" sub="Optional, any day you like" onClick={() => nav('/reflection')} />
          <MenuRow icon={<Library size={18} />} title="Knowledge Library" sub={`${d.knowledge.length} entries`} onClick={() => nav('/knowledge')} />
          <MenuRow icon={<BookMarked size={18} />} title="Reading List" sub={`${d.reading.length} item${d.reading.length === 1 ? '' : 's'}`} onClick={() => nav('/reading')} />
          <MenuRow icon={<Flag size={18} />} title="Financial Milestones" sub={`${d.milestones.length} recorded`} onClick={() => nav('/milestones')} />
        </Card>
      </Section>
      <Section>
        <Card className="p-0">
          <MenuRow icon={<Settings size={18} />} title="Settings" sub="Currency, appearance, backup, privacy" onClick={() => nav('/settings')} />
        </Card>
      </Section>
    </Page>
  )
}
