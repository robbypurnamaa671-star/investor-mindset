import { BookMarked, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Badge, Button, Card, Empty, Fab, FieldError, IconButton, Input, Label, Page, Section, Segmented, Sheet, TextArea } from '../../components/ui'
import { READING_LABEL } from '../../constants/labels'
import { removeRecord, saveRecord, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { READING_STATUSES, type ReadingItem, type ReadingStatus } from '../../types/models'
import { uid } from '../../utils/util'

export default function ReadingScreen() {
  const d = useData()
  const [edit, setEdit] = useState<ReadingItem | 'new' | null>(null)
  const groups = (['reading', 'want', 'finished'] as ReadingStatus[]).map((s) => [s, d.reading.filter((r) => r.status === s).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))] as const)
  return (
    <Page title="Investment Reading List" subtitle="Books and resources that shape your thinking" back>
      {d.reading.length ? (
        groups.map(([s, list]) =>
          list.length ? (
            <Section key={s} title={`${READING_LABEL[s]} (${list.length})`}>
              <div className="space-y-2">
                {list.map((r) => (
                  <Card key={r.id} onClick={() => setEdit(r)}>
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="serif text-[1.0625rem] font-semibold leading-snug">{r.title}</h3>
                        {r.author && <p className="text-sm text-muted">{r.author}</p>}
                      </div>
                      <Badge tone={s === 'finished' ? 'good' : s === 'reading' ? 'accent' : 'muted'}>{READING_LABEL[s]}</Badge>
                    </div>
                    {r.lessons && <p className="mt-2 line-clamp-3 text-sm"><span className="font-medium">Key lessons: </span>{r.lessons}</p>}
                  </Card>
                ))}
              </div>
            </Section>
          ) : null,
        )
      ) : (
        <Empty icon={<BookMarked size={32} />} title="Your reading list is empty" text="Add investing books, courses or reports you want to read, and keep the key lessons once you finish." action={<Button variant="primary" icon={<Plus size={18} />} onClick={() => setEdit('new')}>Add a book</Button>} />
      )}
      {d.reading.length > 0 && <Fab label="Add" onClick={() => setEdit('new')} />}
      {edit && <ReadingSheet item={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function ReadingSheet({ item, onClose }: { item: ReadingItem | null; onClose: () => void }) {
  const id = useRef(item?.id ?? uid()).current
  const [f, setF] = useState({ title: item?.title ?? '', author: item?.author ?? '', status: (item?.status ?? 'want') as ReadingStatus, notes: item?.notes ?? '', lessons: item?.lessons ?? '' })
  const [err, setErr] = useState('')
  async function save() {
    if (!f.title.trim()) return setErr('Enter a title.')
    await saveRecord('reading', { id, ...f, title: f.title.trim(), author: f.author.trim() })
    toast(item ? 'Saved' : 'Added to reading list')
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? 'Edit book' : 'Add book or resource'}
      footer={
        <>
          {item && (
            <IconButton label="Delete" className="text-danger" onClick={async () => (await removeRecord('reading', item.id, 'Removed from reading list'), onClose())}>
              <Trash2 size={20} />
            </IconButton>
          )}
          <Button variant="primary" className="flex-1" onClick={save}>Save</Button>
        </>
      }
    >
      <Label label="Title">
        <Input value={f.title} onChange={(e) => (setF({ ...f, title: e.target.value }), setErr(''))} maxLength={160} />
        <FieldError msg={err} />
      </Label>
      <Label label="Author">
        <Input value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} maxLength={120} />
      </Label>
      <Label label="Status" group>
        <Segmented value={f.status} onChange={(v) => setF({ ...f, status: v })} options={READING_STATUSES.map((s) => ({ value: s, label: READING_LABEL[s] }))} />
      </Label>
      <Label label="Key lessons">
        <TextArea value={f.lessons} onChange={(e) => setF({ ...f, lessons: e.target.value })} rows={3} maxLength={4000} />
      </Label>
      <Label label="Personal notes">
        <TextArea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} rows={3} maxLength={4000} />
      </Label>
    </Sheet>
  )
}
