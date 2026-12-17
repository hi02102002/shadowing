import type { WritingVisual } from '#/db/schema'

const COLORS = [
  'var(--series-1)',
  'var(--series-2)',
  'var(--series-3)',
  'var(--series-4)',
  'var(--series-5)',
  'var(--series-6)',
]
const W = 640
const H = 300
const PAD = { top: 16, right: 16, bottom: 48, left: 52 }

/** vạch chia trục dọc tròn số: 0 → max với 4-5 vạch */
function ticks(max: number) {
  if (max <= 0) return [0, 1]
  const raw = max / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const out: number[] = []
  for (let v = 0; v <= max + step * 0.001; v += step) out.push(+v.toFixed(6))
  if (out[out.length - 1] < max)
    out.push(+(out[out.length - 1] + step).toFixed(6))
  return out
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

/** Hình của đề Writing Task 1: biểu đồ cột / đường / tròn, bảng hoặc sơ đồ quy trình, vẽ từ số liệu AI sinh */
export function Task1Chart({ visual }: { visual: WritingVisual }) {
  return (
    <figure className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <figcaption className="text-center text-sm font-semibold">
        {visual.title}
        {visual.unit && visual.kind !== 'process' && (
          <span className="font-normal text-muted-foreground">
            {' '}
            ({visual.unit})
          </span>
        )}
      </figcaption>
      {visual.kind === 'bar' || visual.kind === 'line' ? (
        <AxisChart visual={visual} />
      ) : visual.kind === 'pie' ? (
        <Pies visual={visual} />
      ) : visual.kind === 'table' ? (
        <DataTable visual={visual} />
      ) : (
        <Process steps={visual.categories} />
      )}
      {(visual.kind === 'bar' || visual.kind === 'line') && (
        <Legend names={visual.series.map((s) => s.name)} />
      )}
    </figure>
  )
}

function Legend({ names }: { names: string[] }) {
  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {names.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: COLORS[i % COLORS.length] }}
          />
          {n}
        </span>
      ))}
    </div>
  )
}

function AxisChart({ visual }: { visual: WritingVisual }) {
  const { categories, series } = visual
  const max = Math.max(0, ...series.flatMap((s) => s.values))
  const ys = ticks(max)
  const top = ys[ys.length - 1] || 1
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH
  const band = plotW / Math.max(1, categories.length)
  const cx = (i: number) => PAD.left + band * i + band / 2

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={visual.title}
    >
      {ys.map((t) => (
        <g key={t}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(t)}
            y2={y(t)}
            stroke="var(--border)"
            strokeWidth={1}
          />
          <text
            x={PAD.left - 6}
            y={y(t)}
            textAnchor="end"
            dominantBaseline="middle"
            fontSize={11}
            fill="var(--muted-foreground)"
          >
            {fmt(t)}
          </text>
        </g>
      ))}
      {categories.map((c, i) => (
        <text
          key={c + i}
          x={cx(i)}
          y={H - PAD.bottom + 16}
          textAnchor="middle"
          fontSize={11}
          fill="var(--muted-foreground)"
        >
          {c.length > 14 ? `${c.slice(0, 13)}…` : c}
        </text>
      ))}
      {visual.kind === 'bar'
        ? series.map((s, si) => {
            const bw = (band * 0.72) / series.length
            return s.values.map((v, i) => (
              <rect
                key={`${si}-${i}`}
                x={cx(i) - (band * 0.72) / 2 + bw * si}
                y={y(v)}
                width={Math.max(1, bw - 2)}
                height={Math.max(0, y(0) - y(v))}
                rx={2}
                fill={COLORS[si % COLORS.length]}
              >
                <title>{`${s.name} · ${categories[i]}: ${fmt(v)}`}</title>
              </rect>
            ))
          })
        : series.map((s, si) => (
            <g key={si}>
              <polyline
                points={s.values.map((v, i) => `${cx(i)},${y(v)}`).join(' ')}
                fill="none"
                stroke={COLORS[si % COLORS.length]}
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {s.values.map((v, i) => (
                <circle
                  key={i}
                  cx={cx(i)}
                  cy={y(v)}
                  r={3.5}
                  fill={COLORS[si % COLORS.length]}
                >
                  <title>{`${s.name} · ${categories[i]}: ${fmt(v)}`}</title>
                </circle>
              ))}
            </g>
          ))}
      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={y(0)}
        y2={y(0)}
        stroke="var(--muted-foreground)"
        strokeWidth={1}
      />
    </svg>
  )
}

function Pies({ visual }: { visual: WritingVisual }) {
  const R = 80
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap justify-center gap-6">
        {visual.series.map((s, si) => {
          const total = s.values.reduce((a, b) => a + b, 0) || 1
          let acc = 0
          return (
            <div key={si} className="flex flex-col items-center gap-1">
              <svg
                viewBox={`-${R + 4} -${R + 4} ${2 * R + 8} ${2 * R + 8}`}
                className="size-44"
                role="img"
                aria-label={s.name}
              >
                {s.values.map((v, i) => {
                  const a0 = (acc / total) * 2 * Math.PI - Math.PI / 2
                  acc += v
                  const a1 = (acc / total) * 2 * Math.PI - Math.PI / 2
                  const large = a1 - a0 > Math.PI ? 1 : 0
                  const d = `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 ${large} 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`
                  const mid = (a0 + a1) / 2
                  return (
                    <g key={i}>
                      <path
                        d={d}
                        fill={COLORS[i % COLORS.length]}
                        stroke="var(--card)"
                        strokeWidth={2}
                      >
                        <title>{`${visual.categories[i]}: ${fmt(v)}`}</title>
                      </path>
                      {v / total > 0.06 && (
                        <text
                          x={R * 0.62 * Math.cos(mid)}
                          y={R * 0.62 * Math.sin(mid)}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={12}
                          fontWeight={600}
                          fill="#fff"
                        >
                          {fmt(v)}
                        </text>
                      )}
                    </g>
                  )
                })}
              </svg>
              <span className="text-sm font-medium">{s.name}</span>
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {visual.categories.map((c, i) => (
          <span key={c + i} className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-sm"
              style={{
                background: COLORS[i % COLORS.length],
              }}
            />
            {c}
          </span>
        ))}
      </div>
    </div>
  )
}

function DataTable({ visual }: { visual: WritingVisual }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b">
            <th className="p-2 text-left font-medium" />
            {visual.series.map((s) => (
              <th key={s.name} className="p-2 text-right font-medium">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visual.categories.map((c, i) => (
            <tr key={c + i} className="border-b last:border-0">
              <td className="p-2">{c}</td>
              {visual.series.map((s) => (
                <td key={s.name} className="p-2 text-right tabular-nums">
                  {fmt(s.values[i] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Process({ steps }: { steps: string[] }) {
  return (
    <ol className="flex flex-wrap items-stretch justify-center gap-2">
      {steps.map((s, i) => (
        <li key={i} className="flex items-center gap-2">
          <span className="flex max-w-40 items-start gap-2 rounded-lg border bg-background px-3 py-2 text-sm">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {i + 1}
            </span>
            {s}
          </span>
          {i < steps.length - 1 && (
            <span className="text-muted-foreground">→</span>
          )}
        </li>
      ))}
    </ol>
  )
}
