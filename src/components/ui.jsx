import { LineChart, Line, ResponsiveContainer } from 'recharts'
import { initials } from '../dates'

export function Avatar({ name, size = 36 }) {
  return <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials(name)}</div>
}

export function Sparkline({ data, color }) {
  if (!data || data.length < 2) return <div className="spark-empty">Waiting for readings…</div>
  return (
    <div style={{ width: '100%', height: 54 }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 4, right: 2, bottom: 4, left: 2 }}>
          <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2.2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MetricCard({ icon: Icon, tone, label, value, unit, trend, data, color, sub }) {
  let t = { text: 'No data', cls: 'flat' }
  if (trend != null) {
    t = Math.abs(trend) < 0.5
      ? { text: 'Stable', cls: 'flat' }
      : { text: `${trend > 0 ? '↗' : '↘'} ${Math.abs(trend).toFixed(1)}%`, cls: trend > 0 ? 'up' : 'down' }
  }
  return (
    <div className="metric">
      <div className="metric-top">
        <div className={`icon-chip ${tone}`}><Icon size={20} /></div>
        <span className={`trend ${t.cls}`}>{t.text}</span>
      </div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value ?? '—'} <small>{unit}</small></div>
      {sub && <div className="metric-sub">{sub}</div>}
      <Sparkline data={data} color={color} />
    </div>
  )
}

export function TypeBadge({ type }) {
  return <span className={`type-badge ${type}`}>{type}</span>
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>
}
