import { App as CapApp } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'
import { BookOpen, ChartPie, House, NotebookPen, WalletCards } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { CategoryColorVars } from './components/finance'
import { ConfirmHost, Toasts } from './components/ui'
import Onboarding from './screens/Onboarding'
import { popBackHandler } from './services/back'
import { autoSnapshot, startupDropped, startupProblems, usePrefs, useStorageError } from './services/store'
import { toast } from './services/toast'
import { cx } from './utils/util'
import Home from './features/dashboard/HomeScreen'
import Portfolio from './features/portfolio/PortfolioScreen'

const loaders = {
  AssetForm: () => import('./features/assets/AssetForm'),
  AssetDetail: () => import('./features/assets/AssetDetail'),
  TxForm: () => import('./features/transactions/TxForm'),
  Transactions: () => import('./features/transactions/TransactionsScreen'),
  Journal: () => import('./features/journal/JournalScreen'),
  JournalEditor: () => import('./features/journal/JournalEditor'),
  JournalEntry: () => import('./features/journal/JournalEntry'),
  Decisions: () => import('./features/decisions/DecisionsScreen'),
  DecisionForm: () => import('./features/decisions/DecisionForm'),
  DecisionDetail: () => import('./features/decisions/DecisionDetail'),
  DecisionReview: () => import('./features/decisions/DecisionReview'),
  Learn: () => import('./features/education/LearnScreen'),
  Lesson: () => import('./features/education/LessonScreen'),
  Knowledge: () => import('./features/knowledge/KnowledgeScreen'),
  KnowledgeEditor: () => import('./features/knowledge/KnowledgeEditor'),
  KnowledgeEntry: () => import('./features/knowledge/KnowledgeEntry'),
  Insights: () => import('./features/insights/InsightsScreen'),
  Goals: () => import('./features/goals/GoalsScreen'),
  GoalForm: () => import('./features/goals/GoalForm'),
  GoalDetail: () => import('./features/goals/GoalDetail'),
  Rules: () => import('./features/investment-rules/RulesScreen'),
  Reflection: () => import('./features/reflections/ReflectionScreen'),
  Watchlist: () => import('./features/watchlist/WatchlistScreen'),
  Income: () => import('./features/income/IncomeScreen'),
  Reading: () => import('./features/reading/ReadingScreen'),
  Milestones: () => import('./features/milestones/MilestonesScreen'),
  More: () => import('./features/settings/MoreScreen'),
  Settings: () => import('./features/settings/SettingsScreen'),
  Data: () => import('./features/settings/DataScreen'),
  Privacy: () => import('./features/settings/PrivacyScreen'),
  Rates: () => import('./features/settings/RatesScreen'),
  HowItWorks: () => import('./features/settings/HowItWorksScreen'),
}
const L = Object.fromEntries(Object.entries(loaders).map(([k, v]) => [k, lazy(v)])) as unknown as { [K in keyof typeof loaders]: React.LazyExoticComponent<React.ComponentType> }

const starts = (p: string, list: string[]) => list.some((x) => p === x || p.startsWith(x + '/'))
const TABS = [
  { to: '/', label: 'Home', icon: House, match: (p: string) => p === '/' || starts(p, ['/more', '/settings', '/goals', '/decisions', '/rules', '/reflection', '/watchlist', '/income', '/reading', '/milestones']) },
  { to: '/portfolio', label: 'Portfolio', icon: WalletCards, match: (p: string) => starts(p, ['/portfolio', '/asset', '/tx', '/transactions']) },
  { to: '/journal', label: 'Journal', icon: NotebookPen, match: (p: string) => starts(p, ['/journal']) },
  { to: '/learn', label: 'Learn', icon: BookOpen, match: (p: string) => starts(p, ['/learn', '/knowledge']) },
  { to: '/insights', label: 'Insights', icon: ChartPie, match: (p: string) => starts(p, ['/insights']) },
]
const ROOTS = new Set(TABS.map((t) => t.to))
const FULLSCREEN = [
  /^\/asset\/new/, /^\/asset\/[^/]+\/edit/, /^\/tx\//, /^\/journal\/new/, /^\/journal\/[^/]+\/edit/, /^\/decisions\/new/, /^\/decisions\/[^/]+\/(edit|review)/,
  /^\/goals\/new/, /^\/goals\/[^/]+\/edit/, /^\/knowledge\/new/, /^\/knowledge\/[^/]+\/edit/,
]

function useAppearance() {
  const { theme, fontSize, reducedMotion } = usePrefs()
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#101715' : '#f5f5f0')
      if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => {
    const root = document.documentElement
    for (const s of ['small', 'large', 'xlarge']) root.classList.toggle(`fs-${s}`, fontSize === s)
  }, [fontSize])
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion)
  }, [reducedMotion])
}

function useAndroidBack() {
  const nav = useNavigate()
  const loc = useLocation()
  const path = useRef(loc.pathname)
  useEffect(() => {
    path.current = loc.pathname
  }, [loc.pathname])
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', ({ canGoBack }) => {
      // Open sheets, dialogs and forms with unsaved changes handle back first.
      if (popBackHandler()) return
      const p = path.current
      if (p === '/') CapApp.exitApp()
      else if (ROOTS.has(p) || !canGoBack) nav('/', { replace: true })
      else nav(-1)
    })
    return () => {
      sub.then((s) => s.remove())
    }
  }, [nav])
}

/** Hide the bottom navigation while the on-screen keyboard is open. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const a = Keyboard.addListener('keyboardWillShow', () => setOpen(true))
      const b = Keyboard.addListener('keyboardWillHide', () => setOpen(false))
      return () => {
        a.then((h) => h.remove())
        b.then((h) => h.remove())
      }
    }
    const vv = window.visualViewport
    if (!vv) return
    const on = () => setOpen(window.innerHeight - vv.height > 150)
    vv.addEventListener('resize', on)
    return () => vv.removeEventListener('resize', on)
  }, [])
  return open
}

/** Lifecycle: when the app returns to the foreground on a new day, record that day's snapshot. */
function useLifecycle() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      const vis = () => document.visibilityState === 'visible' && autoSnapshot()
      document.addEventListener('visibilitychange', vis)
      return () => document.removeEventListener('visibilitychange', vis)
    }
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) autoSnapshot()
    })
    return () => {
      sub.then((h) => h.remove())
    }
  }, [])
}

function BottomNav({ hidden }: { hidden: boolean }) {
  const { pathname } = useLocation()
  if (hidden || FULLSCREEN.some((r) => r.test(pathname))) return null
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/95 backdrop-blur" aria-label="Main navigation">
      <div className="mx-auto flex max-w-3xl">
        {TABS.map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname)
          return (
            <Link
              key={to}
              to={to}
              replace={ROOTS.has(pathname)}
              aria-current={active ? 'page' : undefined}
              className={cx('flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1 text-[0.6875rem] font-medium', active ? 'text-accent-strong' : 'text-muted')}
            >
              <span className={cx('flex h-8 w-14 items-center justify-center rounded-full transition', active && 'bg-accent-soft')}>
                <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              </span>
              <span className="max-w-full truncate px-0.5">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function Shell() {
  const prefs = usePrefs()
  useAppearance()
  useAndroidBack()
  useLifecycle()
  const kb = useKeyboardOpen()
  const storageError = useStorageError()
  const loc = useLocation()
  useEffect(() => {
    if (startupDropped > 0) toast(`${startupDropped} damaged record(s) could not be read and were skipped.`, 'error')
    else if (startupProblems.length) toast(startupProblems[0], 'error')
    const t = setTimeout(() => Object.values(loaders).forEach((l) => l().catch(() => {})), 1200)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  return (
    <div className="px-safe min-h-full">
      <CategoryColorVars />
      {storageError && (
        <div role="alert" className="pt-safe fixed inset-x-0 top-0 z-40 bg-danger px-4 py-2 text-center text-sm text-white">
          Saving to device storage failed. Free up space, then export a backup in Settings.
        </div>
      )}
      <Suspense fallback={<div className="p-8 text-center text-muted">One moment…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/asset/new" element={<L.AssetForm />} />
          <Route path="/asset/:id" element={<L.AssetDetail />} />
          <Route path="/asset/:id/edit" element={<L.AssetForm />} />
          <Route path="/tx/new" element={<L.TxForm />} />
          <Route path="/tx/:id/edit" element={<L.TxForm />} />
          <Route path="/transactions" element={<L.Transactions />} />
          <Route path="/journal" element={<L.Journal />} />
          <Route path="/journal/new" element={<L.JournalEditor />} />
          <Route path="/journal/:id" element={<L.JournalEntry />} />
          <Route path="/journal/:id/edit" element={<L.JournalEditor />} />
          <Route path="/decisions" element={<L.Decisions />} />
          <Route path="/decisions/new" element={<L.DecisionForm />} />
          <Route path="/decisions/:id" element={<L.DecisionDetail />} />
          <Route path="/decisions/:id/edit" element={<L.DecisionForm />} />
          <Route path="/decisions/:id/review" element={<L.DecisionReview />} />
          <Route path="/learn" element={<L.Learn />} />
          <Route path="/learn/:id" element={<L.Lesson />} />
          <Route path="/knowledge" element={<L.Knowledge />} />
          <Route path="/knowledge/new" element={<L.KnowledgeEditor />} />
          <Route path="/knowledge/:id" element={<L.KnowledgeEntry />} />
          <Route path="/knowledge/:id/edit" element={<L.KnowledgeEditor />} />
          <Route path="/insights" element={<L.Insights />} />
          <Route path="/goals" element={<L.Goals />} />
          <Route path="/goals/new" element={<L.GoalForm />} />
          <Route path="/goals/:id" element={<L.GoalDetail />} />
          <Route path="/goals/:id/edit" element={<L.GoalForm />} />
          <Route path="/rules" element={<L.Rules />} />
          <Route path="/reflection" element={<L.Reflection />} />
          <Route path="/watchlist" element={<L.Watchlist />} />
          <Route path="/income" element={<L.Income />} />
          <Route path="/reading" element={<L.Reading />} />
          <Route path="/milestones" element={<L.Milestones />} />
          <Route path="/more" element={<L.More />} />
          <Route path="/settings" element={<L.Settings />} />
          <Route path="/settings/data" element={<L.Data />} />
          <Route path="/settings/privacy" element={<L.Privacy />} />
          <Route path="/settings/rates" element={<L.Rates />} />
          <Route path="/settings/calculations" element={<L.HowItWorks />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <BottomNav hidden={kb} />
      <ConfirmHost />
      <Toasts />
      {!prefs.onboarded && <Onboarding />}
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
