import { BookMarked, CheckCircle2, ChevronRight, Clock, Library, Star } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Card, Chip, ChipRow, Empty, Page, ProgressBar, Section } from '../../components/ui'
import { LESSON_CATEGORIES, LESSONS, type LessonCategory } from '../../constants/lessons'
import { useData } from '../../services/store'

export default function LearnScreen() {
  const nav = useNavigate()
  const d = useData()
  const [cat, setCat] = useState<LessonCategory | 'all' | 'fav' | 'todo'>('all')
  const state = new Map(d.lessons.map((l) => [l.lessonId, l]))
  const done = LESSONS.filter((l) => state.get(l.id)?.completedAt).length
  const list = LESSONS.filter((l) => (cat === 'all' ? true : cat === 'fav' ? state.get(l.id)?.favorite : cat === 'todo' ? !state.get(l.id)?.completedAt : l.category === cat))
  const next = LESSONS.find((l) => !state.get(l.id)?.completedAt)
  const cats = LESSON_CATEGORIES.filter((c) => LESSONS.some((l) => l.category === c))

  return (
    <Page title="Investor Mindset" subtitle="Short lessons, stored on your device">
      <Card className="mb-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">{done} of {LESSONS.length} lessons completed</span>
          <span className="num text-muted">{Math.round((done / LESSONS.length) * 100)}%</span>
        </div>
        <ProgressBar pct={(done / LESSONS.length) * 100} className="mt-2" />
        {next && (
          <button type="button" onClick={() => nav(`/learn/${next.id}`)} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-2xl bg-accent px-4 py-2 text-left text-accent-ink">
            <BookMarked size={18} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs opacity-80">{done ? 'Continue with' : 'Start with'}</span>
              <span className="block truncate font-medium">{next.title}</span>
            </span>
            <ChevronRight size={18} />
          </button>
        )}
      </Card>

      <div className="mb-5 grid grid-cols-2 gap-2">
        <Card onClick={() => nav('/knowledge')} className="p-3.5">
          <Library size={20} className="text-accent-strong" />
          <p className="mt-2 font-medium">Knowledge Library</p>
          <p className="text-xs text-muted">{d.knowledge.length} entries · your encyclopedia</p>
        </Card>
        <Card onClick={() => nav('/reading')} className="p-3.5">
          <BookMarked size={20} className="text-gold-ink" />
          <p className="mt-2 font-medium">Reading List</p>
          <p className="text-xs text-muted">{d.reading.length} book{d.reading.length === 1 ? '' : 's'} and resources</p>
        </Card>
      </div>

      <ChipRow label="Filter lessons">
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>
        <Chip active={cat === 'todo'} onClick={() => setCat('todo')}>Not completed</Chip>
        <Chip active={cat === 'fav'} onClick={() => setCat('fav')}><Star size={14} /> Saved</Chip>
        {cats.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Chip>
        ))}
      </ChipRow>
      <Section>
        {list.length ? (
          <div className="space-y-2">
            {list.map((l) => {
              const s = state.get(l.id)
              return (
                <Card key={l.id} onClick={() => nav(`/learn/${l.id}`)}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-gold-ink">{l.category}</p>
                      <h3 className="mt-0.5 font-semibold leading-snug">{l.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-muted">{l.intro}</p>
                      <p className="mt-2 flex items-center gap-3 text-xs text-muted">
                        <span className="inline-flex items-center gap-1"><Clock size={12} /> {l.minutes} min</span>
                        {s?.completedAt && <span className="inline-flex items-center gap-1 text-good"><CheckCircle2 size={12} /> Completed</span>}
                        {s?.favorite && <span className="inline-flex items-center gap-1 text-gold-ink"><Star size={12} className="fill-gold text-gold" /> Saved</span>}
                      </p>
                    </div>
                    <ChevronRight size={18} className="mt-1 shrink-0 text-muted" />
                  </div>
                </Card>
              )
            })}
          </div>
        ) : (
          <Empty title="No lessons here yet" text={cat === 'fav' ? 'Tap the star in a lesson to save it.' : 'Every lesson in this view is completed.'} />
        )}
      </Section>
    </Page>
  )
}
