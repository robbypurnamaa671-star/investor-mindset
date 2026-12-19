// Hand-written SVG charts. Every chart has a text summary for screen readers,
// tap/hover read-outs and a table view, so no value depends on colour or on
// seeing the chart. Chart numbers come from decimal values converted only for drawing.
import { useId, useState, type ReactNode } from 'react'
import { usePrefs } from '../services/store'
import { cx } from '../utils/util'

function TableToggle({ table, setTable, id }: { table: boolean; setTable: (v: boolean) => void; id: string }) {
  return (
    <button type="button" onClick={() => setTable(!table)} className="min-h-9 shrink-0 rounded-lg px-2 text-xs font-medium text-accent-strong active:bg-surface-2" aria-expanded={table} aria-controls={id}>
      {table ? 'Show chart' : 'Show table'}
    </button>
  )
}

function DataTable({ id, head, rows }: { id: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div id={id} className="max-h-72 overflow-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface-2 text-left text-xs text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={h} className={cx('px-3 py-2 font-medium', i > 0 && 'text-right')}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line/60">
              {r.map((c, j) => (
                <td key={j} className={cx('px-3 py-1.5', j > 0 && 'num text-right')}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------- donut ----------

export interface DonutSlice {
  key: string
  label: string
  value: number
  color: string
  pctText: string
  amountText: string
}

export function Donut({ slices, title, center }: { slices: DonutSlice[]; title: string; center?: ReactNode }) {
  const [sel, setSel] = useState<string | null>(null)
  const [table, setTable] = useState(false)
  const { hideValues } = usePrefs()
  const id = useId()
  const total = slices.reduce((s, x) => s + x.value, 0)
  const R = 46
  const r = 31
  let a0 = -Math.PI / 2
  const gap = slices.length > 1 ? 0.025 : 0
  const arcs = slices.map((s) => {
    const span = total ? (s.value / total) * Math.PI * 2 : 0
    const start = a0 + gap / 2
    const end = a0 + span - gap / 2
    a0 += span
    return { s, d: span >= Math.PI * 2 - 0.0001 ? ring(R, r) : arc(start, Math.max(start, end), R, r) }
  })
  const active = slices.find((s) => s.key === sel)
  const summary = `${title}. ${slices.map((s) => `${s.label} ${s.pctText}`).join(', ')}`
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{summary}</figcaption>
      <div className="mb-1 flex justify-end">
        <TableToggle table={table} setTable={setTable} id={id} />
      </div>
      {table ? (
        <DataTable id={id} head={['Category', 'Share', 'Amount']} rows={slices.map((s) => [s.label, s.pctText, hideValues ? '••••' : s.amountText])} />
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="relative h-52 w-52 shrink-0">
            <svg id={id} viewBox="-50 -50 100 100" className="h-full w-full" role="img" aria-label={summary}>
              {arcs.map(({ s, d }) => (
                <path
                  key={s.key}
                  d={d}
                  fill={s.color}
                  fillRule="evenodd"
                  stroke="var(--c-surface)"
                  strokeWidth={slices.length > 1 ? 0.8 : 0}
                  opacity={sel && sel !== s.key ? 0.35 : 1}
                  onClick={() => setSel(sel === s.key ? null : s.key)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setSel(s.key)}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setSel(null)}
                  className="cursor-pointer transition-opacity"
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center" aria-live="polite">
              {active ? (
                <>
                  <span className="text-xs text-muted">{active.label}</span>
                  <span className="num text-xl font-bold">{active.pctText}</span>
                  <span className="num text-xs text-muted">{hideValues ? '••••' : active.amountText}</span>
                </>
              ) : (
                center
              )}
            </div>
          </div>
          <ul className="w-full min-w-0 flex-1 space-y-0.5">
            {slices.map((s) => (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => setSel(sel === s.key ? null : s.key)}
                  aria-pressed={sel === s.key}
                  className={cx('flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2 text-left text-sm active:bg-surface-2', sel === s.key && 'bg-surface-2')}
                >
                  <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: s.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{s.label}</span>
                  <span className="num font-semibold">{s.pctText}</span>
                  <span className="num hidden w-28 truncate text-right text-xs text-muted min-[380px]:inline">{hideValues ? '••••' : s.amountText}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  )
}

function pt(a: number, rad: number) {
  return `${(Math.cos(a) * rad).toFixed(3)},${(Math.sin(a) * rad).toFixed(3)}`
}
function arc(a0: number, a1: number, R: number, r: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M${pt(a0, R)} A${R},${R} 0 ${large} 1 ${pt(a1, R)} L${pt(a1, r)} A${r},${r} 0 ${large} 0 ${pt(a0, r)} Z`
}
function ring(R: number, r: number) {
  return `M${R},0 A${R},${R} 0 1 1 ${-R},0 A${R},${R} 0 1 1 ${R},0 Z M${r},0 A${r},${r} 0 1 0 ${-r},0 A${r},${r} 0 1 0 ${r},0 Z`
}

// ---------- line ----------

export interface LineSeries {
  name: string
  color: string
  values: (number | null)[]
  dashed?: boolean
}

export function LineChart({
  labels, series, format, title, height = 180,
}: {
  labels: string[]
  series: LineSeries[]
  format: (v: number) => string
  title: string
  height?: number
}) {
  const [sel, setSel] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const { hideValues } = usePrefs()
  const id = useId()
  const fmt = (v: number | null) => (v === null ? '—' : hideValues ? '••••' : format(v))
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  let lo = Math.min(0, ...all)
  let hi = Math.max(...all, 1)
  if (hi === lo) hi = lo + 1
  const pad = (hi - lo) * 0.08
  hi += pad
  if (lo < 0) lo -= pad
  const W = 320
  const H = height
  const L = 4
  const T = 10
  const B = 22
  const n = labels.length
  const x = (i: number) => (n <= 1 ? W / 2 : L + (i / (n - 1)) * (W - L * 2))
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const last = n - 1
  const shown = sel ?? last
  const ticks = [lo < 0 ? lo : 0, (hi + (lo < 0 ? lo : 0)) / 2, hi]
  const summary = `${title}. ${series.map((s) => `${s.name}: from ${fmt(s.values.find((v) => v !== null) ?? null)} to ${fmt([...s.values].reverse().find((v) => v !== null) ?? null)}`).join('; ')}`
  const step = Math.max(1, Math.ceil(n / 5))
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{summary}</figcaption>
      <div className="mb-1 flex items-start justify-between gap-2">
        <div className="min-h-10 text-xs" aria-live="polite">
          {n > 0 && (
            <>
              <div className="text-muted">{labels[shown]}{sel === null && n > 1 ? ' (latest)' : ''}</div>
              <div className="flex flex-wrap gap-x-3">
                {series.map((s) => (
                  <span key={s.name} className="inline-flex items-center gap-1.5">
                    <span className={cx('inline-block h-0.5 w-3.5 rounded-full', s.dashed && 'opacity-80')} style={{ background: s.color }} aria-hidden="true" />
                    <span className="text-muted">{s.name}</span>
                    <span className="num font-semibold">{fmt(s.values[shown] ?? null)}</span>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
        <TableToggle table={table} setTable={setTable} id={id} />
      </div>
      {table ? (
        <DataTable id={id} head={['Date', ...series.map((s) => s.name)]} rows={labels.map((l, i) => [l, ...series.map((s) => fmt(s.values[i] ?? null))]).reverse()} />
      ) : (
        <svg
          id={id}
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full touch-pan-y"
          style={{ height }}
          role="img"
          aria-label={summary}
          onPointerMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
            const px = ((e.clientX - r.left) / r.width) * W
            setSel(Math.max(0, Math.min(last, Math.round(((px - L) / (W - L * 2)) * (n - 1)))))
          }}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setSel(null)}
        >
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={0} x2={W} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} strokeDasharray={t === 0 ? undefined : '2 4'} />
            </g>
          ))}
          {series.map((s) => {
            const pts = s.values.map((v, i) => (v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
            const segs: string[] = []
            let cur: string[] = []
            for (const p of pts) {
              if (p) cur.push(p)
              else if (cur.length) {
                segs.push(cur.join(' '))
                cur = []
              }
            }
            if (cur.length) segs.push(cur.join(' '))
            return segs.map((sg, k) =>
              sg.includes(' ') ? (
                <polyline key={s.name + k} points={sg} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
              ) : (
                <circle key={s.name + k} cx={sg.split(',')[0]} cy={sg.split(',')[1]} r={3.5} fill={s.color} />
              ),
            )
          })}
          {n > 0 && <line x1={x(shown)} x2={x(shown)} y1={T - 4} y2={H - B} stroke="var(--c-muted)" strokeWidth={1} opacity={0.45} />}
          {n > 0 &&
            series.map((s) =>
              s.values[shown] !== null && s.values[shown] !== undefined ? (
                <circle key={s.name} cx={x(shown)} cy={y(s.values[shown] as number)} r={4.5} fill={s.color} stroke="var(--c-surface)" strokeWidth={2} />
              ) : null,
            )}
          {labels.map((l, i) =>
            i % step === 0 || i === last ? (
              (i === last || last - i >= step / 2) && (
                <text key={i} x={x(i)} y={H - 6} fontSize={10} fill="var(--c-muted)" textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}>
                  {l}
                </text>
              )
            ) : null,
          )}
        </svg>
      )}
    </figure>
  )
}

// ---------- bars (signed) ----------

export function Bars({
  labels, values, format, title, color = 'var(--chart)', negColor = 'var(--c-danger)', height = 160,
}: {
  labels: string[]
  values: number[]
  format: (v: number) => string
  title: string
  color?: string
  negColor?: string
  height?: number
}) {
  const [sel, setSel] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const { hideValues } = usePrefs()
  const id = useId()
  const fmt = (v: number) => (hideValues ? '••••' : format(v))
  const n = values.length
  const hi = Math.max(0, ...values)
  const lo = Math.min(0, ...values)
  const span = hi - lo || 1
  const W = 320
  const H = height
  const B = 20
  const plot = H - B - 8
  const zero = 8 + (hi / span) * plot
  const bw = W / Math.max(n, 1)
  const last = n - 1
  const shown = sel ?? (n ? last : null)
  const step = Math.max(1, Math.ceil(n / 6))
  const summary = `${title}. ${labels.map((l, i) => `${l}: ${fmt(values[i])}`).join(', ')}`
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{summary}</figcaption>
      <div className="mb-1 flex items-start justify-between gap-2">
        <div className="min-h-5 text-xs" aria-live="polite">
          {shown !== null && (
            <>
              <span className="text-muted">{labels[shown]} · </span>
              <span className="num font-semibold">{fmt(values[shown])}</span>
            </>
          )}
        </div>
        <TableToggle table={table} setTable={setTable} id={id} />
      </div>
      {table ? (
        <DataTable id={id} head={['Month', 'Amount']} rows={labels.map((l, i) => [l, fmt(values[i])]).reverse()} />
      ) : (
        <svg id={id} viewBox={`0 0 ${W} ${H}`} className="block w-full" style={{ height }} role="img" aria-label={summary}>
          <line x1={0} x2={W} y1={zero} y2={zero} stroke="var(--c-line)" strokeWidth={1} />
          {values.map((v, i) => {
            const h = (Math.abs(v) / span) * plot
            const g = Math.min(bw * 0.3, 6)
            const x0 = i * bw + g / 2
            const w = bw - g
            const top = v >= 0 ? zero - h : zero
            return (
              <g key={i}>
                {h > 0 && <path d={bar(x0, top, w, Math.max(h, 1.5), v >= 0)} fill={v >= 0 ? color : negColor} opacity={sel === null || sel === i ? 1 : 0.45} />}
                <rect
                  x={i * bw}
                  y={0}
                  width={bw}
                  height={H}
                  fill="transparent"
                  onClick={() => setSel(sel === i ? null : i)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setSel(i)}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setSel(null)}
                />
                {(i % step === 0 || i === last) && (i === last || last - i >= step / 2) && (
                  <text x={i * bw + bw / 2} y={H - 5} fontSize={10} fill="var(--c-muted)" textAnchor="middle">{labels[i]}</text>
                )}
              </g>
            )
          })}
        </svg>
      )}
    </figure>
  )
}

/** Bar rounded at its data end (top for positive, bottom for negative), square at the baseline. */
function bar(x: number, y: number, w: number, h: number, up: boolean) {
  const r = Math.min(4, w / 2, h)
  if (up) return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`
  return `M${x},${y} L${x + w},${y} L${x + w},${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} L${x + r},${y + h} Q${x},${y + h} ${x},${y + h - r} Z`
}

/** Horizontal share bar list (used for small allocation summaries). */
export function ShareBar({ parts }: { parts: { key: string; share: number; color: string; label: string }[] }) {
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label={parts.map((p) => `${p.label} ${(p.share * 100).toFixed(1)}%`).join(', ')}>
      {parts.map((p, i) => (
        <span key={p.key} className={cx('h-full', i > 0 && 'border-l-2 border-surface')} style={{ width: `${p.share * 100}%`, background: p.color }} />
      ))}
    </div>
  )
}
