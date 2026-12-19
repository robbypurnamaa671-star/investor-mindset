import { BookOpenCheck, ChevronRight, LineChart, ShieldCheck, Target } from 'lucide-react'
import { useState } from 'react'
import { Logo } from '../components/Logo'
import { Button } from '../components/ui'
import { DISCLAIMER } from '../constants/labels'
import { useBackHandler } from '../services/back'
import { setPrefs } from '../services/store'
import { cx } from '../utils/util'

const STEPS = [
  { title: 'Think Like an Investor', text: 'Develop a disciplined mindset and approach financial decisions thoughtfully.', icon: null },
  { title: 'Understand Your Investments', text: 'Track your portfolio, transactions, and financial progress in one place.', icon: LineChart },
  { title: 'Build Your Financial Journey', text: 'Set personal goals and document your investment decisions.', icon: Target },
]

export default function Onboarding() {
  const [step, setStep] = useState(0)
  const finish = () => setPrefs({ onboarded: true, disclaimerAccepted: true })
  useBackHandler(step > 0, () => setStep((s) => s - 1))
  const s = STEPS[step]
  const Icon = s.icon
  return (
    <div className="pt-safe pb-safe fixed inset-0 z-[80] flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label="Welcome to Investor Mindset">
      <div className="flex justify-end px-3 pt-2">
        <Button variant="ghost" size="sm" onClick={finish}>
          Skip
        </Button>
      </div>
      <div key={step} className="anim-pop mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center overflow-y-auto px-7 text-center">
        <div className="mb-10">
          {Icon ? (
            <span className="flex h-28 w-28 items-center justify-center rounded-[32px] bg-accent-soft text-accent-strong">
              <Icon size={48} strokeWidth={1.4} />
            </span>
          ) : (
            <div className="rounded-[28px] shadow-[0_14px_40px_rgb(23_59_50_/_0.35)]">
              <Logo size={112} />
            </div>
          )}
        </div>
        <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight">{s.title}</h1>
        <p className="mt-4 text-lg text-muted">{s.text}</p>
        {step === 0 && (
          <p className="mt-10 flex items-center gap-2 text-sm text-muted">
            <ShieldCheck size={16} className="text-gold" /> No account needed. Everything stays on this device.
          </p>
        )}
        {step === 1 && (
          <p className="mt-10 flex items-center gap-2 text-sm text-muted">
            <BookOpenCheck size={16} className="text-gold" /> You enter prices yourself. No live market data, no signals.
          </p>
        )}
        {step === 2 && <p className="mt-8 rounded-2xl border border-line bg-surface p-3 text-left text-xs leading-relaxed text-muted">{DISCLAIMER}</p>}
      </div>
      <div className="mx-auto w-full max-w-md px-7 pb-6">
        <div className="mb-5 flex justify-center gap-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className={cx('h-1.5 rounded-full transition-all', i === step ? 'w-6 bg-accent' : 'w-1.5 bg-line')} />
          ))}
        </div>
        <Button variant="primary" size="lg" className="w-full" onClick={() => (step < 2 ? setStep(step + 1) : finish())}>
          {step < 2 ? 'Continue' : 'I understand, let\u2019s begin'}
          {step < 2 && <ChevronRight size={18} />}
        </Button>
        <p className="mt-3 text-center text-xs text-muted">Step {step + 1} of 3</p>
      </div>
    </div>
  )
}
