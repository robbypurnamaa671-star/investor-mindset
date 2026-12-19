import { Lightbulb, Star } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Button, FieldError, FormFooter, Input, Label, Page, Section, Select, TagInput, TextArea, useLeaveGuard } from '../../components/ui'
import { JOURNAL_LABEL, JOURNAL_PROMPTS } from '../../constants/labels'
import { findById, saveRecord, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { JOURNAL_CATEGORIES, type JournalCategory } from '../../types/models'
import { todayISO } from '../../utils/date'
import { uid } from '../../utils/util'

export default function JournalEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const d = useData()
  const prev = findById('journal', id)
  const newId = useRef(uid()).current
  const [f, setF] = useState(() => ({
    title: prev?.title ?? '',
    body: prev?.body ?? '',
    category: (prev?.category ?? (JOURNAL_CATEGORIES.includes(params.get('category') as JournalCategory) ? params.get('category') : 'observation')) as JournalCategory,
    assetId: prev?.assetId ?? params.get('asset') ?? '',
    tags: prev?.tags ?? [],
    date: prev?.date ?? todayISO(),
    favorite: prev?.favorite ?? false,
  }))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [prompts, setPrompts] = useState(!prev)
  const body = useRef<HTMLTextAreaElement>(null)
  const initial = useRef(JSON.stringify(f)).current
  const leave = useLeaveGuard(JSON.stringify(f) !== initial && !busy)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  function applyPrompt(p: string) {
    setF((x) => ({ ...x, body: (x.body.trim() ? x.body.replace(/\s+$/, '') + '\n\n' : '') + p + '\n' }))
    setTimeout(() => {
      const el = body.current
      if (el) {
        el.focus()
        el.setSelectionRange(el.value.length, el.value.length)
      }
    }, 0)
  }

  async function submit() {
    if (busy) return
    if (!f.title.trim() && !f.body.trim()) return setErr('Write a title or some text first.')
    if (!f.date) return setErr('Choose a date.')
    setBusy(true)
    const rec = await saveRecord('journal', { id: prev?.id ?? newId, ...f, title: f.title.trim() })
    toast(prev ? 'Entry updated' : 'Entry saved')
    if (prev) nav(-1)
    else nav(`/journal/${rec.id}`, { replace: true })
  }

  return (
    <Page title={prev ? 'Edit entry' : 'New journal entry'} back onBack={leave}>
      <Section>
        <Label label="Title">
          <Input value={f.title} onChange={(e) => (set('title', e.target.value), setErr(''))} placeholder="e.g. Why I'm adding to my index fund" maxLength={160} />
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label label="Category">
            <Select<JournalCategory> value={f.category} onChange={(v) => set('category', v)} options={JOURNAL_CATEGORIES.map((c) => ({ value: c, label: JOURNAL_LABEL[c] }))} />
          </Label>
          <Label label="Date">
            <Input type="date" value={f.date} max={todayISO()} onChange={(e) => set('date', e.target.value)} />
          </Label>
        </div>
        <Label label="Related asset (optional)">
          <Select value={f.assetId} onChange={(v) => set('assetId', v)} options={[{ value: '', label: 'None' }, ...d.assets.map((a) => ({ value: a.id, label: a.name }))]} />
        </Label>

        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium">Your thoughts</span>
          <button type="button" className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium text-accent-strong" onClick={() => setPrompts(!prompts)} aria-expanded={prompts}>
            <Lightbulb size={16} /> {prompts ? 'Hide prompts' : 'Writing prompts'}
          </button>
        </div>
        {prompts && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {JOURNAL_PROMPTS.map((p) => (
              <button key={p} type="button" onClick={() => applyPrompt(p)} className="min-h-9 rounded-xl border border-gold/40 bg-gold-soft/60 px-3 py-1.5 text-left text-sm text-ink active:scale-[0.98]">
                {p}
              </button>
            ))}
          </div>
        )}
        <TextArea ref={body} value={f.body} onChange={(e) => (set('body', e.target.value), setErr(''))} rows={12} className="serif text-[1.0625rem] leading-relaxed" placeholder="Document your reasoning before you decide. What do you believe, why, and what could prove you wrong?" maxLength={20000} />
        <FieldError msg={err} />
        <div className="mt-4">
          <Label label="Tags" group>
            <TagInput tags={f.tags} onChange={(t) => set('tags', t)} />
          </Label>
        </div>
        <button type="button" onClick={() => set('favorite', !f.favorite)} aria-pressed={f.favorite} className="flex min-h-12 items-center gap-2 text-[0.9375rem]">
          <Star size={20} className={f.favorite ? 'fill-gold text-gold' : 'text-muted'} /> Mark as important
        </button>
      </Section>
      <FormFooter>
        <Button variant="ghost" onClick={leave}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={submit} disabled={busy}>
          {prev ? 'Save changes' : 'Save entry'}
        </Button>
      </FormFooter>
    </Page>
  )
}
