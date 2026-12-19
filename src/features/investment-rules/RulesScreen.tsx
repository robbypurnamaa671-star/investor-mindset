import { ArrowDown, ArrowUp, Pencil, Plus, ScrollText, Star, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Card, Empty, FieldError, IconButton, Label, Page, Section, Sheet, TextArea } from '../../components/ui'
import { SUGGESTED_RULES } from '../../constants/labels'
import type { InvestmentRule } from '../../types/models'
import { removeRecord, reorderRules, saveRecord, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { uid } from '../../utils/util'

export default function RulesScreen() {
  const d = useData()
  const rules = [...d.rules].sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt))
  const [edit, setEdit] = useState<InvestmentRule | 'new' | null>(null)
  const unused = SUGGESTED_RULES.filter((s) => !d.rules.some((r) => r.text.toLowerCase() === s.toLowerCase()))
  const nextOrder = rules.length ? rules[rules.length - 1].order + 1 : 0
  const move = (i: number, dir: -1 | 1) => {
    const ids = rules.map((r) => r.id)
    const j = i + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    reorderRules(ids)
  }
  const favorites = rules.filter((r) => r.favorite)

  return (
    <Page title="My Investor Principles" subtitle="Rules you wrote on a calm day" back actions={<IconButton label="Add rule" onClick={() => setEdit('new')}><Plus size={22} /></IconButton>}>
      {favorites.length > 0 && (
        <Card className="hero mb-5 border-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Most important</p>
          <ol className="mt-2 space-y-2">
            {favorites.map((r) => (
              <li key={r.id} className="serif text-[1.0625rem] leading-snug">“{r.text}”</li>
            ))}
          </ol>
        </Card>
      )}
      <Section title={rules.length ? `${rules.length} rule${rules.length === 1 ? '' : 's'}` : undefined}>
        {rules.length ? (
          <Card className="p-0">
            {rules.map((r, i) => (
              <div key={r.id} className="flex items-start gap-1 border-b border-line/60 py-2 pl-4 pr-1 last:border-0">
                <span className="num mt-3 w-6 shrink-0 text-sm font-semibold text-muted">{i + 1}.</span>
                <button type="button" className="min-h-12 min-w-0 flex-1 py-2 text-left" onClick={() => setEdit(r)}>
                  <span className="block text-[0.9375rem] font-medium leading-snug">{r.text}</span>
                  {r.detail && <span className="mt-0.5 block text-sm text-muted">{r.detail}</span>}
                </button>
                <IconButton label={r.favorite ? 'Unmark important' : 'Mark important'} aria-pressed={r.favorite} onClick={() => saveRecord('rules', { ...r, favorite: !r.favorite })}>
                  <Star size={18} className={r.favorite ? 'fill-gold text-gold' : 'text-muted'} />
                </IconButton>
                <div className="flex flex-col">
                  <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="flex h-8 w-10 items-center justify-center text-muted disabled:opacity-25"><ArrowUp size={16} /></button>
                  <button type="button" aria-label="Move down" disabled={i === rules.length - 1} onClick={() => move(i, 1)} className="flex h-8 w-10 items-center justify-center text-muted disabled:opacity-25"><ArrowDown size={16} /></button>
                </div>
              </div>
            ))}
          </Card>
        ) : (
          <Empty icon={<ScrollText size={32} />} title="Write the rules you want to follow" text="Personal principles protect you from impulsive decisions. You'll see them every time you record an investment decision." action={<Button variant="primary" icon={<Plus size={18} />} onClick={() => setEdit('new')}>Add a rule</Button>} />
        )}
      </Section>
      {unused.length > 0 && (
        <Section title="Ideas to adapt">
          <div className="space-y-2">
            {unused.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={async () => {
                  await saveRecord('rules', { text: s, detail: '', favorite: false, order: nextOrder + i })
                  toast('Rule added')
                }}
                className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-2 text-left text-sm active:bg-surface-2"
              >
                <Plus size={16} className="shrink-0 text-accent-strong" />
                <span>{s}</span>
              </button>
            ))}
          </div>
        </Section>
      )}
      {edit && <RuleSheet rule={edit === 'new' ? null : edit} order={nextOrder} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function RuleSheet({ rule, order, onClose }: { rule: InvestmentRule | null; order: number; onClose: () => void }) {
  const [text, setText] = useState(rule?.text ?? '')
  const [detail, setDetail] = useState(rule?.detail ?? '')
  const [err, setErr] = useState('')
  const id = useRef(rule?.id ?? uid()).current
  async function save() {
    if (!text.trim()) return setErr('Write the rule in one sentence.')
    await saveRecord('rules', { id, text: text.trim(), detail: detail.trim(), favorite: rule?.favorite ?? false, order: rule?.order ?? order })
    toast(rule ? 'Rule updated' : 'Rule added')
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={rule ? 'Edit rule' : 'New rule'}
      footer={
        <>
          {rule && (
            <IconButton label="Delete rule" className="text-danger" onClick={async () => (await removeRecord('rules', rule.id, 'Rule deleted'), onClose())}>
              <Trash2 size={20} />
            </IconButton>
          )}
          <Button variant="primary" className="flex-1" icon={<Pencil size={16} />} onClick={save}>Save rule</Button>
        </>
      }
    >
      <Label label="Rule">
        <TextArea value={text} onChange={(e) => (setText(e.target.value), setErr(''))} rows={2} maxLength={300} placeholder="e.g. Never put more than 10% of my portfolio in one company." autoFocus />
        <FieldError msg={err} />
      </Label>
      <Label label="Why this rule matters (optional)">
        <TextArea value={detail} onChange={(e) => setDetail(e.target.value)} rows={3} maxLength={4000} />
      </Label>
    </Sheet>
  )
}
