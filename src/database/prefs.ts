// Lightweight preferences in localStorage, validated on every read.
import type { UserPreferences } from '../types/models'

export const PREFS_KEY = 'im:prefs'

export const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  fontSize: 'default',
  reducedMotion: false,
  onboarded: false,
  name: '',
  baseCurrency: 'IDR',
  numberStyle: 'id',
  hideValues: false,
  seeded: false,
  disclaimerAccepted: false,
}

const obj = (raw: unknown) => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {})
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)

export const cleanCurrency = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const s = v.trim().toUpperCase()
  return /^[A-Z0-9]{2,6}$/.test(s) ? s : null
}

export function cleanPrefs(raw: unknown): UserPreferences {
  const r = obj(raw)
  const d = DEFAULT_PREFS
  return {
    theme: oneOf(r.theme, ['system', 'light', 'dark'] as const, d.theme),
    fontSize: oneOf(r.fontSize, ['small', 'default', 'large', 'xlarge'] as const, d.fontSize),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    onboarded: r.onboarded === true,
    name: typeof r.name === 'string' ? r.name.trim().slice(0, 40) : '',
    baseCurrency: cleanCurrency(r.baseCurrency) ?? d.baseCurrency,
    numberStyle: oneOf(r.numberStyle, ['id', 'en'] as const, d.numberStyle),
    hideValues: bool(r.hideValues, d.hideValues),
    seeded: r.seeded === true,
    disclaimerAccepted: r.disclaimerAccepted === true,
  }
}

export function readJSON(key: string): unknown {
  try {
    const s = localStorage.getItem(key)
    return s ? JSON.parse(s) : null
  } catch {
    return null
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
