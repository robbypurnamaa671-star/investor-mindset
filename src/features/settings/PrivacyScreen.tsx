import { ShieldCheck } from 'lucide-react'
import { Card, Notice, Page, Section } from '../../components/ui'
import { DISCLAIMER, PRICE_NOTE } from '../../constants/labels'
import { usingFallback } from '../../database/db'

export default function PrivacyScreen() {
  return (
    <Page title="Privacy & disclaimer" back>
      <Section title="Financial disclaimer">
        <Card>
          <p className="text-[0.9375rem] leading-relaxed">{DISCLAIMER}</p>
          <p className="mt-3 text-[0.9375rem] leading-relaxed">{PRICE_NOTE} The app has no connection to markets, brokers or exchanges, and it does not provide trading signals or recommendations.</p>
        </Card>
      </Section>
      <Section title="Your data">
        <Card className="space-y-3 text-[0.9375rem] leading-relaxed">
          <p className="flex gap-2"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent" /> Every record you create is stored only on this device, in the app's private database.</p>
          <p>No account, email or phone number. No server, cloud sync, analytics, advertising or tracking. The Android app does not request internet access.</p>
          <p>Data leaves the device only when you export it yourself (backup, CSV or journal export), and goes only where you send it.</p>
          <p>Uninstalling the app or clearing its storage deletes your data. Export a backup regularly and keep it somewhere safe.</p>
        </Card>
      </Section>
      {usingFallback() && <Notice tone="warn">The device database could not be opened, so the app is using limited fallback storage. Export a backup now.</Notice>}
    </Page>
  )
}
