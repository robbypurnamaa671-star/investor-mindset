import { Pencil, Trash2 } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Badge, confirmDialog, IconButton, Page, StarButton } from '../../components/ui'
import { KNOWLEDGE_LABEL } from '../../constants/labels'
import { findById, removeRecord, saveRecord, useData } from '../../services/store'
import { fmtWhen } from '../../utils/date'

export default function KnowledgeEntry() {
  const { id } = useParams()
  const nav = useNavigate()
  useData()
  const k = findById('knowledge', id)
  if (!k) return <Navigate to="/knowledge" replace />
  return (
    <Page
      title="Knowledge Library"
      back
      actions={
        <>
          <StarButton on={k.favorite} onClick={() => saveRecord('knowledge', { ...k, favorite: !k.favorite })} />
          <IconButton label="Edit note" onClick={() => nav(`/knowledge/${k.id}/edit`)}>
            <Pencil size={20} />
          </IconButton>
          <IconButton
            label="Delete note"
            onClick={async () => {
              if (!(await confirmDialog({ title: `Delete “${k.title}”?`, confirm: 'Delete', danger: true }))) return
              await removeRecord('knowledge', k.id, 'Note deleted')
              nav(-1)
            }}
          >
            <Trash2 size={20} />
          </IconButton>
        </>
      }
    >
      <article>
        <Badge tone="gold">{KNOWLEDGE_LABEL[k.category]}</Badge>
        <h1 className="serif mt-3 text-[1.75rem] font-semibold leading-tight">{k.title}</h1>
        <div className="prose-text mt-4 select-text">{k.body}</div>
        {k.tags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1">
            {k.tags.map((t) => (
              <Badge key={t}>#{t}</Badge>
            ))}
          </div>
        )}
        <p className="mt-8 text-xs text-muted">{k.builtin && k.createdAt === k.updatedAt ? 'Included with the app. Edit it to add your own notes.' : `Last edited ${fmtWhen(k.updatedAt)}`}</p>
      </article>
    </Page>
  )
}
