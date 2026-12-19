import { CheckCircle2, ChevronRight, Lightbulb, MessageCircleQuestion, NotebookPen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button, Card, Notice, Page, StarButton, TextArea } from '../../components/ui'
import { LESSONS, lessonById } from '../../constants/lessons'
import { lessonState, updateLesson, useData } from '../../services/store'
import { toast } from '../../services/toast'

export default function LessonScreen() {
  const { id } = useParams()
  const nav = useNavigate()
  useData()
  const l = lessonById(id ?? '')
  const s = l ? lessonState(l.id) : undefined
  const [reflection, setReflection] = useState(s?.reflection ?? '')
  useEffect(() => setReflection(lessonState(id ?? '')?.reflection ?? ''), [id])
  if (!l) return <Navigate to="/learn" replace />
  const idx = LESSONS.findIndex((x) => x.id === l.id)
  const next = LESSONS[idx + 1]
  const done = !!s?.completedAt

  return (
    <Page title={l.category} back actions={<StarButton on={!!s?.favorite} label="Save lesson" onClick={() => updateLesson(l.id, { favorite: !s?.favorite })} />}>
      <article className="select-text">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-ink">Lesson {idx + 1} · {l.minutes} min read</p>
        <h1 className="serif mt-2 text-[1.75rem] font-semibold leading-tight">{l.title}</h1>
        <p className="serif mt-3 text-lg leading-relaxed text-muted">{l.intro}</p>
        <div className="mt-5 space-y-4">
          {l.body.map((p, i) =>
            p.startsWith('## ') ? (
              <h2 key={i} className="pt-2 text-lg font-semibold">{p.slice(3)}</h2>
            ) : (
              <p key={i} className="serif text-[1.0625rem] leading-relaxed">{p}</p>
            ),
          )}
        </div>
        <Card className="mt-6 bg-surface-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Practical example</h2>
          <p className="serif mt-2 text-[1rem] leading-relaxed">{l.example}</p>
        </Card>
        <Notice tone="tip" className="mt-4" icon={<Lightbulb size={18} />} title="Key takeaway">
          {l.takeaway}
        </Notice>
      </article>

      <Card className="mt-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <MessageCircleQuestion size={18} className="text-accent-strong" /> Reflection question
        </h2>
        <p className="serif mt-2 text-[1.0625rem] leading-snug">{l.question}</p>
        <TextArea className="mt-3" rows={3} value={reflection} onChange={(e) => setReflection(e.target.value)} placeholder="Your answer stays on this device" maxLength={4000} aria-label="Your answer" />
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => updateLesson(l.id, { reflection: reflection.trim() }).then(() => toast('Answer saved'))} disabled={reflection.trim() === (s?.reflection ?? '')}>
            Save answer
          </Button>
          <Button size="sm" variant="ghost" icon={<NotebookPen size={16} />} onClick={() => nav('/journal/new?category=lesson')}>
            Write in journal
          </Button>
        </div>
      </Card>

      <div className="mt-6 flex flex-col gap-2">
        <Button
          variant={done ? 'secondary' : 'primary'}
          size="lg"
          icon={<CheckCircle2 size={18} />}
          onClick={async () => {
            await updateLesson(l.id, { completedAt: done ? '' : new Date().toISOString() })
            toast(done ? 'Marked as not completed' : 'Lesson completed')
          }}
        >
          {done ? 'Completed · tap to undo' : 'Mark as completed'}
        </Button>
        {next && (
          <Button variant="ghost" onClick={() => nav(`/learn/${next.id}`, { replace: true })}>
            Next: {next.title} <ChevronRight size={16} />
          </Button>
        )}
      </div>
      <p className="mt-6 text-xs text-muted">Educational content only. It is not financial advice and does not recommend any specific investment.</p>
    </Page>
  )
}
