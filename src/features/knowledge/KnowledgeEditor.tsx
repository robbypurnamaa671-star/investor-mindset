import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, FieldError, FormFooter, Input, Label, Page, Section, Select, TagInput, TextArea, useLeaveGuard } from '../../components/ui'
import { KNOWLEDGE_LABEL } from '../../constants/labels'
import { findById, saveRecord } from '../../services/store'
import { toast } from '../../services/toast'
import { KNOWLEDGE_CATEGORIES, type KnowledgeCategory } from '../../types/models'
import { uid } from '../../utils/util'

export default function KnowledgeEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const prev = findById('knowledge', id)
  const newId = useRef(uid()).current
  const [f, setF] = useState(() => ({
    title: prev?.title ?? '',
    category: (prev?.category ?? 'concept') as KnowledgeCategory,
    body: prev?.body ?? '',
    tags: prev?.tags ?? [],
  }))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const initial = useRef(JSON.stringify(f)).current
  const leave = useLeaveGuard(JSON.stringify(f) !== initial && !busy)
  async function save() {
    if (busy) return
    if (!f.title.trim()) return setErr('Give the note a title.')
    setBusy(true)
    const rec = await saveRecord('knowledge', { id: prev?.id ?? newId, ...f, title: f.title.trim(), favorite: prev?.favorite ?? false, builtin: prev?.builtin ?? false })
    toast(prev ? 'Note updated' : 'Note saved')
    if (prev) nav(-1)
    else nav(`/knowledge/${rec.id}`, { replace: true })
  }
  return (
    <Page title={prev ? 'Edit note' : 'New knowledge note'} back onBack={leave}>
      <Section>
        <Label label="Title">
          <Input value={f.title} onChange={(e) => (setF({ ...f, title: e.target.value }), setErr(''))} maxLength={160} placeholder="e.g. Free cash flow" />
          <FieldError msg={err} />
        </Label>
        <Label label="Category">
          <Select<KnowledgeCategory> value={f.category} onChange={(v) => setF({ ...f, category: v })} options={KNOWLEDGE_CATEGORIES.map((c) => ({ value: c, label: KNOWLEDGE_LABEL[c] }))} />
        </Label>
        <Label label="Note">
          <TextArea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} rows={12} maxLength={20000} className="serif text-[1.0625rem] leading-relaxed" placeholder="Definition, how you use it, an example, where you learned it" />
        </Label>
        <Label label="Tags" group>
          <TagInput tags={f.tags} onChange={(t) => setF({ ...f, tags: t })} />
        </Label>
      </Section>
      <FormFooter>
        <Button variant="ghost" onClick={leave}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={save} disabled={busy}>Save note</Button>
      </FormFooter>
    </Page>
  )
}
