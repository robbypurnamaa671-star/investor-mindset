import { CalendarRange, NotebookPen, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Badge, Button, Card, Chip, ChipRow, Empty, Fab, IconButton, Input, Label, Page, SearchField, Sheet } from '../../components/ui'
import { JOURNAL_LABEL } from '../../constants/labels'
import { useData } from '../../services/store'
import { JOURNAL_CATEGORIES, type JournalCategory } from '../../types/models'
import { fmtDate } from '../../utils/date'

export default function JournalScreen() {
  const nav = useNavigate()
  const d = useData()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<JournalCategory | 'all' | 'fav'>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [dates, setDates] = useState(false)
  const assets = useMemo(() => new Map(d.assets.map((a) => [a.id, a.name])), [d.assets])
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.journal
      .filter((j) => (cat === 'all' ? true : cat === 'fav' ? j.favorite : j.category === cat) && (!from || j.date >= from) && (!to || j.date <= to))
      .filter((j) => !s || j.title.toLowerCase().includes(s) || j.body.toLowerCase().includes(s) || j.tags.some((t) => t.includes(s.replace(/^#/, ''))) || (assets.get(j.assetId) ?? '').toLowerCase().includes(s))
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
  }, [d.journal, q, cat, from, to, assets])

  return (
    <Page
      title="Investor Journal"
      subtitle={d.journal.length ? `${d.journal.length} entr${d.journal.length === 1 ? 'y' : 'ies'}` : 'Your reasoning, in your words'}
      actions={
        <IconButton label="Filter by date" onClick={() => setDates(true)} active={!!(from || to)}>
          <CalendarRange size={20} />
        </IconButton>
      }
    >
      <div className="mb-3">
        <SearchField value={q} onChange={setQ} placeholder="Search entries, tags or assets" />
      </div>
      <ChipRow label="Filter by category">
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>
        <Chip active={cat === 'fav'} onClick={() => setCat('fav')}>
          <Star size={14} /> Favorites
        </Chip>
        {JOURNAL_CATEGORIES.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{JOURNAL_LABEL[c]}</Chip>
        ))}
      </ChipRow>
      {(from || to) && (
        <div className="mb-3 flex items-center justify-between text-sm text-muted">
          <span>{from ? fmtDate(from) : 'Start'} – {to ? fmtDate(to) : 'today'}</span>
          <button type="button" className="min-h-9 font-medium text-accent-strong" onClick={() => (setFrom(''), setTo(''))}>Clear dates</button>
        </div>
      )}
      {list.length ? (
        <div className="space-y-2">
          {list.map((j) => (
            <Card key={j.id} onClick={() => nav(`/journal/${j.id}`)}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold">{j.title || 'Untitled entry'}</h3>
                  <p className="text-xs text-muted">
                    {fmtDate(j.date)} · {JOURNAL_LABEL[j.category]}
                    {j.assetId && assets.get(j.assetId) ? ` · ${assets.get(j.assetId)}` : ''}
                  </p>
                </div>
                {j.favorite && <Star size={16} className="mt-0.5 shrink-0 fill-gold text-gold" aria-label="Favorite" />}
              </div>
              {j.body && <p className="serif mt-2 line-clamp-3 text-[0.9375rem] leading-snug text-ink/85">{j.body}</p>}
              {j.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {j.tags.map((t) => (
                    <Badge key={t}>#{t}</Badge>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : d.journal.length ? (
        <Empty title="No matching entries" text="Try another search, category or date range." />
      ) : (
        <Empty
          icon={<NotebookPen size={32} />}
          title="Write down your reasoning before you act"
          text="A thesis, an observation, a lesson or a mistake. Future you will thank you for the record."
          action={<Button variant="primary" onClick={() => nav('/journal/new?category=thesis')}>Write your first entry</Button>}
        />
      )}
      <Sheet open={dates} onClose={() => setDates(false)} title="Filter by date" footer={<Button variant="primary" className="flex-1" onClick={() => setDates(false)}>Show {list.length} entr{list.length === 1 ? 'y' : 'ies'}</Button>}>
        <div className="grid grid-cols-2 gap-3">
          <Label label="From">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Label>
          <Label label="To">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Label>
        </div>
      </Sheet>
      <Fab label="New entry" onClick={() => nav('/journal/new')} />
    </Page>
  )
}
