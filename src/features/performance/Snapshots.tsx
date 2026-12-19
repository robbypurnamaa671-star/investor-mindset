import { Camera, History, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Money } from '../../components/finance'
import { Badge, Button, Card, confirmDialog, Empty, IconButton, Input, Label, Section, Sheet } from '../../components/ui'
import { manualSnapshot, removeRecord, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { fmtDate, fmtTime } from '../../utils/date'

export default function Snapshots() {
  const d = useData()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const list = [...d.snapshots].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  return (
    <>
      <Card className="mb-4">
        <p className="text-sm">
          A snapshot records your portfolio totals as they stand, using the prices you had entered at that moment. One is saved automatically each day the portfolio changes or you open the app; earlier days are never changed.
        </p>
        <Button variant="primary" className="mt-3" icon={<Camera size={18} />} onClick={() => setOpen(true)} disabled={!d.assets.length}>
          Save a snapshot now
        </Button>
      </Card>
      <Section title={`${list.length} snapshot${list.length === 1 ? '' : 's'}`}>
        {list.length ? (
          <Card className="p-0">
            {list.map((s) => (
              <div key={s.id} className="flex items-start gap-3 border-b border-line/60 px-4 py-3 last:border-0">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{fmtDate(s.date)}</span>
                    <Badge tone={s.kind === 'manual' ? 'gold' : 'muted'}>{s.kind === 'manual' ? `Saved ${fmtTime(s.createdAt)}` : 'Daily'}</Badge>
                  </div>
                  {s.note && <p className="mt-0.5 text-sm text-muted">{s.note}</p>}
                  <div className="mt-1 space-y-0.5">
                    {Object.entries(s.values).map(([cur, v]) => (
                      <p key={cur} className="text-xs text-muted">
                        Value <Money v={v.value} cur={cur} className="font-semibold text-ink" /> · Capital <Money v={v.costBasis} cur={cur} /> · Realized <Money v={v.realized} cur={cur} signed />
                      </p>
                    ))}
                  </div>
                </div>
                {s.kind === 'manual' && (
                  <IconButton
                    label="Delete snapshot"
                    onClick={async () => {
                      if (await confirmDialog({ title: 'Delete this snapshot?', confirm: 'Delete', danger: true })) removeRecord('snapshots', s.id, 'Snapshot deleted')
                    }}
                  >
                    <Trash2 size={18} className="text-muted" />
                  </IconButton>
                )}
              </div>
            ))}
          </Card>
        ) : (
          <Empty icon={<History size={28} />} title="No snapshots yet" text="Snapshots start once you record your first asset." />
        )}
      </Section>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Save snapshot"
        footer={
          <Button
            variant="primary"
            className="flex-1"
            onClick={async () => {
              await manualSnapshot(note)
              setNote('')
              setOpen(false)
              toast('Snapshot saved')
            }}
          >
            Save snapshot
          </Button>
        }
      >
        <Label label="Note (optional)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. End of year review" />
        </Label>
      </Sheet>
    </>
  )
}
