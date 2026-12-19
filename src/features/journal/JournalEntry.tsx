import { Pencil, Trash2 } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Badge, IconButton, Page, StarButton } from '../../components/ui'
import { JOURNAL_LABEL } from '../../constants/labels'
import { findById, removeRecord, saveRecord, useData } from '../../services/store'
import { fmtDate, fmtWhen } from '../../utils/date'

export default function JournalEntry() {
  const { id } = useParams()
  const nav = useNavigate()
  useData()
  const j = findById('journal', id)
  if (!j) return <Navigate to="/journal" replace />
  const asset = findById('assets', j.assetId)
  return (
    <Page
      title={JOURNAL_LABEL[j.category]}
      back
      actions={
        <>
          <StarButton on={j.favorite} onClick={() => saveRecord('journal', { ...j, favorite: !j.favorite })} />
          <IconButton label="Edit entry" onClick={() => nav(`/journal/${j.id}/edit`)}>
            <Pencil size={20} />
          </IconButton>
          <IconButton
            label="Delete entry"
            onClick={async () => {
              await removeRecord('journal', j.id, 'Entry deleted')
              nav(-1)
            }}
          >
            <Trash2 size={20} />
          </IconButton>
        </>
      }
    >
      <article>
        <p className="text-sm text-muted">{fmtDate(j.date)}</p>
        <h1 className="serif mt-1 text-[1.75rem] font-semibold leading-tight">{j.title || 'Untitled entry'}</h1>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone="accent">{JOURNAL_LABEL[j.category]}</Badge>
          {asset && (
            <button type="button" onClick={() => nav(`/asset/${asset.id}`)}>
              <Badge tone="gold">{asset.name}</Badge>
            </button>
          )}
          {j.tags.map((t) => (
            <Badge key={t}>#{t}</Badge>
          ))}
        </div>
        <div className="prose-text mt-5 select-text">{j.body}</div>
        <p className="mt-8 text-xs text-muted">Last edited {fmtWhen(j.updatedAt)}</p>
      </article>
    </Page>
  )
}
