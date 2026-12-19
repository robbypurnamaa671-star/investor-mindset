import { CheckCircle2, ChevronRight, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, Card, Empty, Input, Label, Page, Section, Segmented, TextArea } from '../../components/ui'
import { saveReflection, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { REFLECTION_QUESTIONS, type DailyReflection, type YesNo } from '../../types/models'
import { fmtDate, todayISO } from '../../utils/date'

const blank = (date: string): Omit<DailyReflection, 'id' | 'createdAt' | 'updatedAt'> => ({
  date,
  answers: Object.fromEntries(REFLECTION_QUESTIONS.map((q) => [q.key, ''])) as DailyReflection['answers'],
  learnedNote: '',
  improveTomorrow: '',
  note: '',
})

export default function ReflectionScreen() {
  const d = useData()
  const [date, setDate] = useState(todayISO())
  const existing = d.reflections.find((r) => r.date === date)
  const [f, setF] = useState(() => (existing ? { ...existing } : blank(date)))
  useEffect(() => {
    const e = d.reflections.find((r) => r.date === date)
    setF(e ? { ...e } : blank(date))
    // Only when the chosen day changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])
  const history = [...d.reflections].sort((a, b) => b.date.localeCompare(a.date))
  const setAnswer = (k: keyof DailyReflection['answers'], v: YesNo) => setF((x) => ({ ...x, answers: { ...x.answers, [k]: v } }))

  async function save() {
    await saveReflection({ date: f.date, answers: f.answers, learnedNote: f.learnedNote.trim(), improveTomorrow: f.improveTomorrow.trim(), note: f.note.trim() })
    toast('Reflection saved')
  }

  return (
    <Page title="Daily Reflection" subtitle="A few honest minutes. Skip any day you like." back>
      <Section>
        <Label label="Day">
          <Input type="date" value={date} max={todayISO()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Label>
        <Card className="space-y-4">
          {REFLECTION_QUESTIONS.map((q) => (
            <div key={q.key} role="group" aria-label={q.q}>
              <p className="mb-1.5 text-[0.9375rem] font-medium">{q.q}</p>
              <Segmented
                value={f.answers[q.key]}
                onChange={(v) => setAnswer(q.key, v)}
                options={[
                  { value: 'yes' as YesNo, label: 'Yes' },
                  { value: 'no' as YesNo, label: 'No' },
                  { value: '' as YesNo, label: 'Skip' },
                ]}
              />
            </div>
          ))}
          <Label label="What did I learn about investing today?">
            <TextArea value={f.learnedNote} onChange={(e) => setF((x) => ({ ...x, learnedNote: e.target.value }))} rows={2} maxLength={4000} />
          </Label>
          <Label label="What is one thing I can improve tomorrow?">
            <TextArea value={f.improveTomorrow} onChange={(e) => setF((x) => ({ ...x, improveTomorrow: e.target.value }))} rows={2} maxLength={4000} />
          </Label>
          <Label label="Anything else (optional)">
            <TextArea value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} rows={2} maxLength={4000} />
          </Label>
          <Button variant="primary" className="w-full" onClick={save}>{existing ? 'Update reflection' : 'Save reflection'}</Button>
        </Card>
      </Section>
      <Section title="Previous reflections">
        {history.length ? (
          <Card className="p-0">
            {history.slice(0, 60).map((r) => {
              const yes = REFLECTION_QUESTIONS.filter((q) => (q.key === 'emotional' ? r.answers[q.key] === 'no' : r.answers[q.key] === 'yes')).length
              const answered = REFLECTION_QUESTIONS.filter((q) => r.answers[q.key]).length
              return (
                <button key={r.id} type="button" onClick={() => (setDate(r.date), window.scrollTo({ top: 0, behavior: 'smooth' }))} className="flex min-h-14 w-full items-center gap-3 border-b border-line/60 px-4 py-2.5 text-left last:border-0 active:bg-surface-2">
                  <CheckCircle2 size={18} className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{fmtDate(r.date)}</span>
                    <span className="block truncate text-xs text-muted">
                      {answered ? `${yes} of ${answered} on track` : 'Notes only'}
                      {r.improveTomorrow ? ` · Improve: ${r.improveTomorrow}` : r.learnedNote ? ` · ${r.learnedNote}` : ''}
                    </span>
                  </span>
                  <ChevronRight size={18} className="text-muted" />
                </button>
              )
            })}
          </Card>
        ) : (
          <Empty icon={<Sparkles size={28} />} title="No reflections yet" text="Reflections are optional. Use them on days when you made or considered a financial decision." />
        )}
      </Section>
    </Page>
  )
}
