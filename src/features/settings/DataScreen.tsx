import { AlertTriangle, FileJson, FileSpreadsheet, FileText, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Card, confirmDialog, Notice, Page, Section, Sheet } from '../../components/ui'
import { mergeData, MAX_BACKUP_BYTES, parseBackup, type ParsedBackup } from '../../database/backup'
import { usingFallback } from '../../database/db'
import { exportBackup, exportJournal, exportPortfolioCSV, exportTransactionsCSV } from '../../services/exporters'
import { readFileText } from '../../services/share'
import { getData, replaceData, useData } from '../../services/store'
import { toast } from '../../services/toast'

const LABELS: Record<string, string> = {
  assets: 'Assets', transactions: 'Transactions', snapshots: 'Snapshots', journal: 'Journal entries', decisions: 'Decisions', goals: 'Goals',
  knowledge: 'Knowledge notes', rules: 'Rules', reflections: 'Reflections', watchlist: 'Watchlist', income: 'Income records', reading: 'Reading list',
  milestones: 'Milestones', lessons: 'Lesson progress', rates: 'Exchange rates',
}

export default function DataScreen() {
  const data = useData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [parsed, setParsed] = useState<Extract<ParsedBackup, { ok: true }> | null>(null)
  const run = async (fn: () => Promise<string>) => {
    setBusy(true)
    try {
      toast(await fn())
    } catch {
      toast('The file could not be created.', 'error')
    }
    setBusy(false)
  }
  const pick = async (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_BACKUP_BYTES) return toast('This file is too large to be a backup.', 'error')
    try {
      const r = parseBackup(await readFileText(f))
      if (!r.ok) return toast(r.error, 'error')
      setParsed(r)
    } catch {
      toast('The file could not be read.', 'error')
    }
  }
  const apply = async (mode: 'merge' | 'replace') => {
    if (!parsed) return
    const has = data.assets.length + data.transactions.length + data.journal.length + data.decisions.length > 0
    if (mode === 'replace' && has && !(await confirmDialog({ title: 'Replace all data?', text: 'Every record currently in the app will be overwritten by the backup. Export a backup of your current data first if you might need it. This cannot be undone.', confirm: 'Replace', danger: true }))) return
    setBusy(true)
    try {
      if (mode === 'replace') await replaceData(parsed.data, parsed.preferences)
      else {
        const m = mergeData(getData(), parsed.data)
        if (m.problems.length) {
          setBusy(false)
          return toast(`Merging would make a transaction history inconsistent (${m.problems[0]}). Use Replace instead.`, 'error')
        }
        await replaceData(m.data)
      }
      setParsed(null)
      toast(mode === 'replace' ? 'Backup restored' : 'Backup merged')
    } catch {
      toast('Import failed. Your data was not changed.', 'error')
    }
    setBusy(false)
  }

  return (
    <Page title="Backup & export" back>
      {usingFallback() && (
        <Notice tone="warn" className="mb-4" icon={<AlertTriangle size={18} />}>
          The device database is unavailable, so the app is using limited storage. Export a backup regularly.
        </Notice>
      )}
      <Section title="Full backup">
        <Card>
          <p className="text-sm text-muted">One JSON file with every asset, transaction, snapshot, journal entry, decision, goal, rule, reflection, note and setting. Use it to restore on this or another phone.</p>
          <Button variant="primary" className="mt-3 w-full" icon={<FileJson size={18} />} onClick={() => run(() => exportBackup())} disabled={busy}>
            Export all data (JSON)
          </Button>
        </Card>
      </Section>
      <Section title="Exports for reading">
        <Card className="flex flex-col gap-2">
          <Button icon={<FileSpreadsheet size={18} />} onClick={() => run(() => exportTransactionsCSV())} disabled={busy || !data.transactions.length}>
            Transaction history (CSV · {data.transactions.length})
          </Button>
          <Button icon={<FileSpreadsheet size={18} />} onClick={() => run(exportPortfolioCSV)} disabled={busy || !data.assets.length}>
            Portfolio summary (CSV · {data.assets.length} assets)
          </Button>
          <Button icon={<FileText size={18} />} onClick={() => run(exportJournal)} disabled={busy || !(data.journal.length || data.decisions.length || data.reflections.length)}>
            Journal, decisions &amp; reflections (Markdown)
          </Button>
          <p className="text-xs text-muted">CSV opens in any spreadsheet app; numbers use a plain 1234.56 format. These files are for reading and sharing, not for restoring.</p>
        </Card>
      </Section>
      <Section title="Import / restore">
        <Card>
          <p className="text-sm text-muted">Choose a JSON backup made by Investor Mindset. Every record is checked before anything changes, and you choose to merge or replace.</p>
          <Button className="mt-3 w-full" icon={<Upload size={18} />} onClick={() => fileRef.current?.click()} disabled={busy}>
            Choose backup file
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
        </Card>
      </Section>
      <Sheet open={!!parsed} onClose={() => setParsed(null)} title="Backup checked">
        {parsed && (
          <>
            {parsed.exportedAt && <p className="mb-2 text-sm text-muted">Made on {new Date(parsed.exportedAt).toLocaleString('en-GB')}</p>}
            <ul className="mb-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {Object.entries(parsed.counts).filter(([, v]) => v > 0).map(([k, v]) => (
                <li key={k} className="flex justify-between">
                  <span className="text-muted">{LABELS[k] ?? k}</span>
                  <span className="num">{v}</span>
                </li>
              ))}
            </ul>
            {parsed.dropped > 0 && <Notice tone="warn" className="mb-3">{parsed.dropped} invalid record(s) will be skipped.</Notice>}
            {parsed.problems.length > 0 && <Notice tone="warn" className="mb-3">{parsed.problems.slice(0, 3).join(' ')}</Notice>}
            <div className="flex flex-col gap-2">
              <Button variant="primary" onClick={() => apply('merge')} disabled={busy}>Merge with my data</Button>
              <p className="-mt-1 text-xs text-muted">Adds what is missing; where a record exists in both, the newer one is kept.</p>
              <Button variant="danger" onClick={() => apply('replace')} disabled={busy}>Replace all my data</Button>
              <p className="-mt-1 text-xs text-muted">Overwrites everything in the app with the backup, including display settings.</p>
            </div>
          </>
        )}
      </Sheet>
    </Page>
  )
}
