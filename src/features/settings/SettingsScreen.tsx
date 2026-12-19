import { Calculator, Database, Info, Monitor, Moon, Scale, ShieldCheck, Sun, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { CurrencySelect } from '../../components/finance'
import { Card, confirmDialog, Input, Label, MenuRow, Page, Section, Segmented, Toggle } from '../../components/ui'
import { eraseAll, setPrefs, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { cleanCurrency } from '../../database/prefs'
import { cx } from '../../utils/util'

const THEMES = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const

export default function SettingsScreen() {
  const prefs = usePrefs()
  const data = useData()
  const nav = useNavigate()
  const erase = async () => {
    if (!(await confirmDialog({ title: 'Erase all data?', text: `This deletes ${data.assets.length} assets, ${data.transactions.length} transactions, ${data.journal.length} journal entries and every other record from this device. Export a backup first if you might want them back.`, confirm: 'Continue', danger: true }))) return
    if (!(await confirmDialog({ title: 'Are you sure?', text: 'This cannot be undone.', confirm: 'Erase everything', danger: true }))) return
    try {
      await eraseAll()
      toast('All data erased')
      nav('/', { replace: true })
    } catch {
      toast('Could not erase the data.', 'error')
    }
  }
  return (
    <Page title="Settings" back>
      <Section title="You">
        <Label label="Your name" hint="Used only for the greeting on Home.">
          <Input value={prefs.name} onChange={(e) => setPrefs({ name: e.target.value })} maxLength={40} placeholder="Investor" />
        </Label>
      </Section>
      <Section title="Money">
        <Label label="Main currency" group hint="Totals on Home are shown in this currency. Assets in other currencies are added only if you enter an exchange rate.">
          <CurrencySelect value={prefs.baseCurrency} onChange={(v) => cleanCurrency(v) && setPrefs({ baseCurrency: v })} />
        </Label>
        <Label label="Number format" group>
          <Segmented
            value={prefs.numberStyle}
            onChange={(v) => setPrefs({ numberStyle: v })}
            options={[
              { value: 'id', label: '1.234.567,89' },
              { value: 'en', label: '1,234,567.89' },
            ]}
          />
        </Label>
        <Card className="p-0">
          <MenuRow icon={<Scale size={18} />} title="Exchange rates" sub={data.rates.length ? `${data.rates.length} manual rate${data.rates.length === 1 ? '' : 's'}` : 'None set: currencies are kept separate'} onClick={() => nav('/settings/rates')} />
          <MenuRow icon={<Calculator size={18} />} title="How calculations work" sub="Average cost, fees, realized vs unrealized" onClick={() => nav('/settings/calculations')} />
        </Card>
      </Section>
      <Section title="Appearance">
        <div className="mb-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={prefs.theme === value}
              onClick={() => setPrefs({ theme: value })}
              className={cx('flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border text-sm', prefs.theme === value ? 'border-accent bg-accent-soft font-semibold text-accent-strong' : 'border-line bg-surface text-muted')}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </div>
        <Label label="Text size" group>
          <Segmented
            value={prefs.fontSize}
            onChange={(v) => setPrefs({ fontSize: v })}
            options={[
              { value: 'small', label: <span className="text-xs">A</span> },
              { value: 'default', label: <span className="text-sm">A</span> },
              { value: 'large', label: <span className="text-base">A</span> },
              { value: 'xlarge', label: <span className="text-lg">A</span> },
            ]}
          />
        </Label>
        <Card className="py-1">
          <Toggle checked={prefs.reducedMotion} onChange={(v) => setPrefs({ reducedMotion: v })} label="Reduce motion" hint="Turns off animations (the system setting is also respected)." />
          <Toggle checked={prefs.hideValues} onChange={(v) => setPrefs({ hideValues: v })} label="Hide amounts" hint="Masks money values on screen, e.g. in public places." />
        </Card>
      </Section>
      <Section title="Data & privacy">
        <Card className="p-0">
          <MenuRow icon={<Database size={18} />} title="Backup, import & export" sub="JSON backup, CSV and journal exports" onClick={() => nav('/settings/data')} />
          <MenuRow icon={<ShieldCheck size={18} />} title="Privacy & disclaimer" sub="Your data stays on this device" onClick={() => nav('/settings/privacy')} />
        </Card>
      </Section>
      <Section title="Danger zone">
        <Card className="p-0">
          <MenuRow icon={<Trash2 size={18} className="text-danger" />} title={<span className="text-danger">Erase all data</span>} sub="Delete every record from this device" onClick={erase} />
        </Card>
      </Section>
      <p className="flex items-center justify-center gap-1.5 pb-4 text-xs text-muted">
        <Info size={12} /> Investor Mindset 1.0.0 · works fully offline · no account, ads or tracking
      </p>
    </Page>
  )
}
