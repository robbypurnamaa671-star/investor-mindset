import { Library, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Card, Chip, ChipRow, Empty, Fab, Page, SearchField } from '../../components/ui'
import { KNOWLEDGE_LABEL } from '../../constants/labels'
import { useData } from '../../services/store'
import { KNOWLEDGE_CATEGORIES, type KnowledgeCategory } from '../../types/models'

export default function KnowledgeScreen() {
  const nav = useNavigate()
  const d = useData()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<KnowledgeCategory | 'all' | 'fav' | 'mine'>('all')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.knowledge
      .filter((k) => (cat === 'all' ? true : cat === 'fav' ? k.favorite : cat === 'mine' ? !k.builtin : k.category === cat))
      .filter((k) => !s || k.title.toLowerCase().includes(s) || k.body.toLowerCase().includes(s) || k.tags.some((t) => t.includes(s)))
      .sort((a, b) => a.title.localeCompare(b.title))
  }, [d.knowledge, q, cat])
  const used = KNOWLEDGE_CATEGORIES.filter((c) => d.knowledge.some((k) => k.category === c))
  return (
    <Page title="Knowledge Library" subtitle="Your personal investment encyclopedia" back>
      <div className="mb-3">
        <SearchField value={q} onChange={setQ} placeholder="Search terms and notes" />
      </div>
      <ChipRow label="Filter knowledge">
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>
        <Chip active={cat === 'fav'} onClick={() => setCat('fav')}><Star size={14} /> Favorites</Chip>
        <Chip active={cat === 'mine'} onClick={() => setCat('mine')}>My notes</Chip>
        {used.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{KNOWLEDGE_LABEL[c]}</Chip>
        ))}
      </ChipRow>
      {list.length ? (
        <div className="space-y-2">
          {list.map((k) => (
            <Card key={k.id} onClick={() => nav(`/knowledge/${k.id}`)} className="p-3.5">
              <div className="flex items-center gap-2">
                <h3 className="min-w-0 flex-1 truncate font-semibold">{k.title}</h3>
                {k.favorite && <Star size={15} className="shrink-0 fill-gold text-gold" aria-label="Favorite" />}
              </div>
              <p className="text-xs text-gold-ink">{KNOWLEDGE_LABEL[k.category]}</p>
              <p className="mt-1 line-clamp-2 text-sm text-muted">{k.body}</p>
            </Card>
          ))}
        </div>
      ) : (
        <Empty icon={<Library size={28} />} title={d.knowledge.length ? 'Nothing found' : 'Your library is empty'} text="Save concepts, definitions, book notes and lessons from investors you learn from." />
      )}
      <Fab label="New note" onClick={() => nav('/knowledge/new')} />
    </Page>
  )
}
