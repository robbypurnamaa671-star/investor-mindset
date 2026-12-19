import { Flag, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Card, Empty, Fab, FieldError, IconButton, Input, Label, Page, Section, Sheet, TextArea } from '../../components/ui'
import { SUGGESTED_MILESTONES } from '../../constants/labels'
import { removeRecord, saveRecord, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { Milestone } from '../../types/models'
import { fmtDate, todayISO } from '../../utils/date'
import { uid } from '../../utils/util'

export default function MilestonesScreen() {
  const d = useData()
  const [edit, setEdit] = useState<Milestone | { title: string } | null>(null)
  const list = [...d.milestones].sort((a, b) => b.date.localeCompare(a.date))
  const ideas = SUGGESTED_MILESTONES.filter((s) => !d.milestones.some((m) => m.title.toLowerCase() === s.toLowerCase()))
  return (
    <Page title="Financial Milestones" subtitle="Moments worth remembering on your journey" back>
      {list.length ? (
        <ol className="relative mb-6 ml-3 border-l-2 border-line pl-5">
          {list.map((m) => (
            <li key={m.id} className="relative mb-4">
              <span className="absolute -left-[29px] top-3 flex h-4 w-4 items-center justify-center rounded-full border-2 border-bg bg-gold" aria-hidden="true" />
              <Card onClick={() => setEdit(m)} className="p-3.5">
                <p className="text-xs text-muted">{fmtDate(m.date)}</p>
                <p className="font-semibold">{m.title}</p>
                {m.note && <p className="mt-1 text-sm text-muted">{m.note}</p>}
              </Card>
            </li>
          ))}
        </ol>
      ) : (
        <Empty icon={<Flag size={32} />} title="No milestones yet" text="A first investment, a finished thesis, a book that changed how you think. Progress is more than profit." />
      )}
      {ideas.length > 0 && (
        <Section title="Ideas">
          <div className="flex flex-wrap gap-2">
            {ideas.map((s) => (
              <button key={s} type="button" onClick={() => setEdit({ title: s })} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-line px-3.5 text-sm active:bg-surface-2">
                <Plus size={14} className="text-accent-strong" /> {s}
              </button>
            ))}
          </div>
        </Section>
      )}
      <Fab label="Add milestone" onClick={() => setEdit({ title: '' })} />
      {edit && <MilestoneSheet item={edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function MilestoneSheet({ item, onClose }: { item: Milestone | { title: string }; onClose: () => void }) {
  const existing = 'id' in item ? item : null
  const id = useRef(existing?.id ?? uid()).current
  const [f, setF] = useState({ title: item.title, date: existing?.date ?? todayISO(), note: existing?.note ?? '' })
  const [err, setErr] = useState('')
  async function save() {
    if (!f.title.trim()) return setErr('Name the milestone.')
    if (!f.date) return setErr('Choose a date.')
    await saveRecord('milestones', { id, title: f.title.trim(), date: f.date, note: f.note.trim() })
    toast('Milestone saved')
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={existing ? 'Edit milestone' : 'New milestone'}
      footer={
        <>
          {existing && (
            <IconButton label="Delete milestone" className="text-danger" onClick={async () => (await removeRecord('milestones', existing.id, 'Milestone deleted'), onClose())}>
              <Trash2 size={20} />
            </IconButton>
          )}
          <Button variant="primary" className="flex-1" onClick={save}>Save</Button>
        </>
      }
    >
      <Label label="Milestone">
        <Input value={f.title} onChange={(e) => (setF({ ...f, title: e.target.value }), setErr(''))} maxLength={160} />
      </Label>
      <Label label="Date">
        <Input type="date" value={f.date} max={todayISO()} onChange={(e) => setF({ ...f, date: e.target.value })} />
      </Label>
      <Label label="What it meant to you (optional)">
        <TextArea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} rows={3} maxLength={4000} />
      </Label>
      <FieldError msg={err} />
    </Sheet>
  )
}
