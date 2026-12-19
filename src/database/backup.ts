// JSON backup export and import. A backup holds every collection plus display
// preferences. Imports are fully validated before anything is written.
import { COLLECTIONS, type AppData, type UserPreferences } from '../types/models'
import { cleanPrefs } from './prefs'
import { sanitizeData } from './validate'

export const BACKUP_APP = 'investor-mindset'
export const BACKUP_VERSION = 1
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024

export interface BackupFile {
  app: typeof BACKUP_APP
  backupVersion: number
  exportedAt: string
  data: AppData
  preferences: Partial<UserPreferences>
}

type SharedPrefs = Pick<UserPreferences, 'name' | 'theme' | 'fontSize' | 'reducedMotion' | 'baseCurrency' | 'numberStyle' | 'hideValues'>

const sharedPrefs = (p: UserPreferences): SharedPrefs => ({
  name: p.name, theme: p.theme, fontSize: p.fontSize, reducedMotion: p.reducedMotion, baseCurrency: p.baseCurrency, numberStyle: p.numberStyle, hideValues: p.hideValues,
})

export function buildBackup(data: AppData, prefs: UserPreferences, now = new Date()): BackupFile {
  return { app: BACKUP_APP, backupVersion: BACKUP_VERSION, exportedAt: now.toISOString(), data, preferences: sharedPrefs(prefs) }
}

export function dateStamp(now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

export const backupFilename = (now = new Date()) => `investor-mindset-backup-${dateStamp(now)}.json`

/** Older backup formats are upgraded here, one version at a time. */
const backupMigrations: Record<number, (b: Record<string, unknown>) => Record<string, unknown>> = {}

export type ParsedBackup =
  | { ok: true; data: AppData; preferences: SharedPrefs; exportedAt: string; dropped: number; problems: string[]; counts: Record<string, number> }
  | { ok: false; error: string }

export function parseBackup(text: string): ParsedBackup {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: 'This file is too large to be an Investor Mindset backup.' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  if (!raw || typeof raw !== 'object' || (raw as Record<string, unknown>).app !== BACKUP_APP) return { ok: false, error: 'This is not an Investor Mindset backup file.' }
  let b = raw as Record<string, unknown>
  let v = Number(b.backupVersion)
  if (!Number.isInteger(v) || v < 1) return { ok: false, error: 'The backup version is missing or invalid.' }
  if (v > BACKUP_VERSION) return { ok: false, error: 'This backup was made by a newer version of the app. Update the app, then try again.' }
  while (v < BACKUP_VERSION) {
    b = backupMigrations[v](b)
    v++
  }
  if (!b.data || typeof b.data !== 'object') return { ok: false, error: 'The backup contains no data.' }
  const { data, dropped, problems } = sanitizeData(b.data)
  const counts = Object.fromEntries(COLLECTIONS.map((c) => [c, data[c].length]))
  return {
    ok: true, data, dropped, problems, counts, preferences: sharedPrefs(cleanPrefs(b.preferences)),
    exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : '',
  }
}

/** Merge: records from the backup are added; for the same id the newer one wins. */
export function mergeData(cur: AppData, inc: AppData): { data: AppData; problems: string[] } {
  const out = { ...cur }
  for (const c of COLLECTIONS) {
    const map = new Map((cur[c] as { id: string; updatedAt: string }[]).map((r) => [r.id, r]))
    for (const r of inc[c] as { id: string; updatedAt: string }[]) {
      const prev = map.get(r.id)
      if (!prev || prev.updatedAt < r.updatedAt) map.set(r.id, r)
    }
    ;(out as Record<string, unknown>)[c] = [...map.values()]
  }
  const s = sanitizeData(out)
  return { data: s.data, problems: s.problems }
}
