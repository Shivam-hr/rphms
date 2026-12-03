import { useCallback, useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, Users, CalendarDays, Siren, HeartPulse, Gauge, Droplets } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts'
import { supabase } from '../supabase'
import { VITALS, VITAL_KEYS, latestByType, fmtTime } from '../vitals'
import { doctorName, dayKey, todayKey, fmtWhen } from '../dates'
import Shell from '../components/Shell.jsx'
import AppointmentsView from '../components/Appointments.jsx'
import { Avatar, MetricCard, Empty } from '../components/ui.jsx'

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const TYPE_COLORS = { 'check-up': '#1d4ed8', 'follow-up': '#f59e0b', emergency: '#ef4444' }

export default function Doctor({ profile }) {
  const [view, setView] = useState('dashboard')
  const [patients, setPatients] = useState([])
  const [vitals, setVitals] = useState([])     // newest first, all assigned patients
  const [appts, setAppts] = useState([])
  const [sel, setSel] = useState(null)
  const [type, setType] = useState('heart_rate')
  const [live, setLive] = useState(false)
  const [search, setSearch] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [vitalFilter, setVitalFilter] = useState('all')
  const [shown, setShown] = useState(15)

  const loadAppts = useCallback(async () => {
    const { data } = await supabase.from('appointments').select('*').order('scheduled_at')
    setAppts(data || [])
  }, [])

  useEffect(() => {
    let ch
    async function init() {
      const { data: rows } = await supabase
        .from('assignments')
        .select('patient:profiles!assignments_patient_id_fkey(id, full_name)')
        .eq('doctor_id', profile.id)
      const pts = (rows || []).map((r) => r.patient).filter(Boolean).sort((a, b) => a.full_name.localeCompare(b.full_name))
      setPatients(pts)
      if (pts.length) setSel((s) => s || pts[0].id)
      if (pts.length) {
        const { data } = await supabase.from('vitals').select('*')
          .in('patient_id', pts.map((p) => p.id)).order('recorded_at', { ascending: false }).limit(800)
        setVitals(data || [])
      }
      // live updates over WebSocket; row-level security limits this to assigned patients
      ch = supabase.channel('doctor-vitals')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'vitals' },
          (p) => setVitals((v) => [p.new, ...v].slice(0, 800)))
        .subscribe((status) => setLive(status === 'SUBSCRIBED'))
    }
    init()
    loadAppts()
    return () => { if (ch) supabase.removeChannel(ch) }
  }, [profile.id, loadAppts])

  const nameOf = (id) => patients.find((p) => p.id === id)?.full_name || 'Patient'
  const byPatient = useMemo(() => {
    const m = {}
    for (const v of vitals) (m[v.patient_id] ||= []).push(v)
    return m
  }, [vitals])

  const dayAgo = Date.now() - 24 * 3600 * 1000
  const alerts = useMemo(() => vitals.filter((v) => v.status === 'abnormal' && new Date(v.recorded_at).getTime() >= dayAgo),
    [vitals]) // eslint-disable-line
  const todayCount = appts.filter((a) => a.status === 'scheduled' && dayKey(a.scheduled_at) === todayKey()).length

  // ---- selected patient: summary cards, trend chart and exact readings ----
  const selVitals = byPatient[sel] || []
  const vals = (k) => selVitals.filter((v) => v.vital_type === k)
  const avgOf = (k) => mean(vals(k).map((v) => Number(v.value)))
  const latestSel = latestByType(selVitals)
  const series = (k) => vals(k).slice(0, 24).reverse().map((v) => ({ v: Number(v.value) }))
  const trendPct = (k) => {
    const xs = vals(k).map((v) => Number(v.value))
    const n = Math.min(12, Math.floor(xs.length / 2))
    if (n < 3) return null
    const a = mean(xs.slice(0, n)), b = mean(xs.slice(n, 2 * n))
    return b ? ((a - b) / b) * 100 : null
  }
  const hr = avgOf('heart_rate'), sys = avgOf('systolic_bp'), dia = avgOf('diastolic_bp'), sp = avgOf('spo2')
  const selName = sel ? nameOf(sel) : ''
  const lat = (k) => latestSel[k]
  const chartData = vals(type).slice(0, 30).reverse()
    .map((v) => ({ time: fmtTime(v.recorded_at), value: Number(v.value) }))
  const [lo, hi] = VITALS[type].range
  const tableRows = selVitals.filter((v) =>
    (vitalFilter === 'all' || v.vital_type === vitalFilter) && (!dateFilter || dayKey(v.recorded_at) === dateFilter))

  // ---- appointments donut ----
  const scheduled = appts.filter((a) => a.status === 'scheduled')
  const donut = ['check-up', 'follow-up', 'emergency'].map((t) => ({ name: t, value: scheduled.filter((a) => a.type === t).length, color: TYPE_COLORS[t] }))
  const donutTotal = donut.reduce((s, d) => s + d.value, 0)

  const NAV = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'patients', label: 'Patients', icon: Users, badge: 0 },
    { key: 'appointments', label: 'Appointments', icon: CalendarDays },
    { key: 'alerts', label: 'Alerts', icon: Siren, badge: alerts.length },
  ]
  const filtered = patients.filter((p) => p.full_name.toLowerCase().includes(search.toLowerCase()))

  return (
    <Shell profile={profile} nav={NAV} view={view} setView={setView} alertCount={alerts.length} live={live}>
      {view === 'dashboard' && (
        <>
          <div className="welcome"><div>
            <h1>Welcome back, {doctorName(profile.full_name)}</h1>
            <p className="muted">
              You have <b>{todayCount}</b> appointment{todayCount === 1 ? '' : 's'} today and <b>{alerts.length}</b> abnormal reading{alerts.length === 1 ? '' : 's'} in the last 24 hours.
            </p>
          </div>
            {patients.length > 0 && (
              <label className="picker">Patient
                <select value={sel || ''} onChange={(e) => { setSel(e.target.value); setShown(15) }}>
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
              </label>
            )}
          </div>

          <div className="grid3">
            <MetricCard icon={HeartPulse} tone="red" label="Avg. heart rate" value={hr != null ? Math.round(hr) : null} unit="BPM" trend={trendPct('heart_rate')} data={series('heart_rate')} color="#ef6b6b"
              sub={lat('heart_rate') ? `Latest ${lat('heart_rate').value} bpm · ${fmtTime(lat('heart_rate').recorded_at)}` : 'No readings yet'} />
            <MetricCard icon={Gauge} tone="blue" label="Blood pressure" value={sys != null ? `${Math.round(sys)}/${Math.round(dia)}` : null} unit="MMHG" trend={trendPct('systolic_bp')} data={series('systolic_bp')} color="#3b6fd8"
              sub={lat('systolic_bp') ? `Latest ${lat('systolic_bp').value}/${lat('diastolic_bp')?.value ?? '—'} mmHg · ${fmtTime(lat('systolic_bp').recorded_at)}` : 'No readings yet'} />
            <MetricCard icon={Droplets} tone="sky" label="Blood oxygen (SpO2)" value={sp != null ? Math.round(sp) : null} unit="%" trend={trendPct('spo2')} data={series('spo2')} color="#4f9be8"
              sub={lat('spo2') ? `Latest ${lat('spo2').value} % · ${fmtTime(lat('spo2').recorded_at)}` : 'No readings yet'} />
          </div>

          {patients.length === 0 && <div className="panel"><Empty>No patients are assigned to you yet. Ask the admin to assign patients.</Empty></div>}

          {patients.length > 0 && (
            <div className="two-col wide-left">
              <div className="panel">
                <div className="panel-head">
                  <div><h3 className="panel-title">{selName}: vitals trend</h3>
                    <div className="muted sm-text">Normal range {lo}–{hi} {VITALS[type].unit} (dashed lines)</div></div>
                </div>
                <div className="chips">
                  {VITAL_KEYS.map((k) => <button key={k} className={`chip ${k === type ? 'on' : ''}`} onClick={() => setType(k)}>{VITALS[k].label}</button>)}
                </div>
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1d4ed8" stopOpacity={0.25} /><stop offset="100%" stopColor="#1d4ed8" stopOpacity={0} />
                      </linearGradient></defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8ebf2" />
                      <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#8a93a6' }} tickLine={false} axisLine={false} />
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#8a93a6' }} tickLine={false} axisLine={false} />
                      <Tooltip />
                      <ReferenceLine y={lo} stroke="#f59e0b" strokeDasharray="4 4" />
                      <ReferenceLine y={hi} stroke="#f59e0b" strokeDasharray="4 4" />
                      <Area type="monotone" dataKey="value" stroke="#1d4ed8" strokeWidth={2.4} fill="url(#g)" isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel">
                <h3 className="panel-title">Appointments by type</h3>
                <div className="muted sm-text">Scheduled appointments</div>
                {donutTotal === 0 ? <Empty>No scheduled appointments.</Empty> : (
                  <>
                    <div className="donut">
                      <ResponsiveContainer width="100%" height={190}>
                        <PieChart>
                          <Pie data={donut} dataKey="value" innerRadius={62} outerRadius={82} startAngle={90} endAngle={-270} stroke="none">
                            {donut.map((d) => <Cell key={d.name} fill={d.color} />)}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="donut-center"><b>{donutTotal}</b><span>TOTAL</span></div>
                    </div>
                    {donut.map((d) => (
                      <div key={d.name} className="legend-row">
                        <span><i style={{ background: d.color }} />{d.name}</span>
                        <b>{d.value} ({Math.round((d.value / donutTotal) * 100)}%)</b>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          <div className="two-col wide-left">
            <div className="panel">
              <div className="panel-head">
                <div><h3 className="panel-title">{selName}: readings</h3>
                  <div className="muted sm-text">Exact values, newest first · {tableRows.length} reading{tableRows.length === 1 ? '' : 's'}</div></div>
                <input type="date" value={dateFilter} onChange={(e) => { setDateFilter(e.target.value); setShown(15) }} />
              </div>
              <div className="chips">
                <button className={`chip ${vitalFilter === 'all' ? 'on' : ''}`} onClick={() => { setVitalFilter('all'); setShown(15) }}>All</button>
                {VITAL_KEYS.map((k) => <button key={k} className={`chip ${vitalFilter === k ? 'on' : ''}`} onClick={() => { setVitalFilter(k); setShown(15) }}>{VITALS[k].label}</button>)}
                {dateFilter && <button className="link" onClick={() => setDateFilter('')}>Clear date</button>}
              </div>
              <table className="tbl">
                <thead><tr><th>Date</th><th>Time</th><th>Vital</th><th>Value</th><th>Normal range</th><th>Status</th></tr></thead>
                <tbody>
                  {tableRows.slice(0, shown).map((v) => (
                    <tr key={v.id}>
                      <td>{new Date(v.recorded_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                      <td>{fmtTime(v.recorded_at)}</td>
                      <td>{VITALS[v.vital_type]?.label}</td>
                      <td><b className={v.status === 'abnormal' ? 'red-text' : ''}>{v.value} {v.unit}</b></td>
                      <td className="muted">{VITALS[v.vital_type]?.range[0]}–{VITALS[v.vital_type]?.range[1]} {v.unit}</td>
                      <td><span className={`badge ${v.status}`}>{v.status}</span></td>
                    </tr>
                  ))}
                  {tableRows.length === 0 && <tr><td colSpan="6"><Empty>No readings for this selection.</Empty></td></tr>}
                </tbody>
              </table>
              {tableRows.length > shown && <button className="btn ghost sm" style={{ marginTop: 12 }} onClick={() => setShown(shown + 20)}>Show more</button>}
            </div>
            <div className="panel">
              <div className="panel-head"><h3 className="panel-title">Live alerts</h3>
                <button className="link" onClick={() => setView('alerts')}>View all</button></div>
              {alerts.length === 0 && <Empty>No abnormal readings.</Empty>}
              {alerts.slice(0, 6).map((a) => (
                <div key={a.id} className="alert-item" style={{ cursor: 'pointer' }} onClick={() => { setSel(a.patient_id); setShown(15) }}>
                  <span className="alert-dot" />
                  <div className="grow"><b>{nameOf(a.patient_id)}</b>
                    <div className="muted sm-text">{VITALS[a.vital_type]?.label}: <b className="red-text">{a.value} {a.unit}</b> · {fmtTime(a.recorded_at)}</div></div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {view === 'patients' && (
        <>
          <div className="welcome"><div><h1>Patients</h1><p className="muted">Latest reading of each vital sign. Click a patient to open their trend.</p></div>
            <input className="search" placeholder="Search patient…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="panel">
            <table className="tbl hover">
              <thead><tr><th>Patient</th><th>Heart rate</th><th>Blood pressure</th><th>Temperature</th><th>SpO2</th><th>Status</th><th>Last reading</th></tr></thead>
              <tbody>
                {filtered.map((p) => {
                  const l = latestByType(byPatient[p.id] || [])
                  const bad = Object.values(l).some((v) => v.status === 'abnormal')
                  const cls = (k) => (l[k]?.status === 'abnormal' ? 'red-text' : '')
                  const last = Object.values(l).map((v) => v.recorded_at).sort().pop()
                  return (
                    <tr key={p.id} onClick={() => { setSel(p.id); setView('dashboard') }} style={{ cursor: 'pointer' }}>
                      <td><div className="cell-user"><Avatar name={p.full_name} size={30} />{p.full_name}</div></td>
                      <td className={cls('heart_rate')}>{l.heart_rate ? `${l.heart_rate.value} bpm` : '—'}</td>
                      <td><span className={cls('systolic_bp')}>{l.systolic_bp?.value ?? '—'}</span>/<span className={cls('diastolic_bp')}>{l.diastolic_bp?.value ?? '—'}</span></td>
                      <td className={cls('temperature')}>{l.temperature ? `${l.temperature.value} °C` : '—'}</td>
                      <td className={cls('spo2')}>{l.spo2 ? `${l.spo2.value} %` : '—'}</td>
                      <td><span className={`badge ${bad ? 'abnormal' : 'normal'}`}>{bad ? 'Alert' : 'Stable'}</span></td>
                      <td className="muted">{last ? fmtWhen(last) : '—'}</td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && <tr><td colSpan="7"><Empty>No patients found.</Empty></td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {view === 'appointments' && (
        <>
          <div className="welcome"><div><h1>Appointments</h1><p className="muted">Schedule visits for your assigned patients and track follow-ups.</p></div></div>
          <AppointmentsView appts={appts} patients={patients} nameOf={nameOf} canManage doctorId={profile.id} reload={loadAppts} />
        </>
      )}

      {view === 'alerts' && (
        <>
          <div className="welcome"><div><h1>Alerts</h1><p className="muted">Abnormal readings from the last 24 hours, newest first. Updates live.</p></div></div>
          <div className="panel">
            <table className="tbl">
              <thead><tr><th>Patient</th><th>Vital</th><th>Value</th><th>Normal range</th><th>Time</th></tr></thead>
              <tbody>
                {alerts.slice(0, 80).map((a) => (
                  <tr key={a.id}>
                    <td><div className="cell-user"><Avatar name={nameOf(a.patient_id)} size={30} />{nameOf(a.patient_id)}</div></td>
                    <td>{VITALS[a.vital_type]?.label}</td>
                    <td><b className="red-text">{a.value} {a.unit}</b></td>
                    <td className="muted">{VITALS[a.vital_type]?.range[0]}–{VITALS[a.vital_type]?.range[1]} {a.unit}</td>
                    <td>{fmtWhen(a.recorded_at)}</td>
                  </tr>
                ))}
                {alerts.length === 0 && <tr><td colSpan="5"><Empty>No abnormal readings in the last 24 hours.</Empty></td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Shell>
  )
}
