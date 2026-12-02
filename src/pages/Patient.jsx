import { useCallback, useEffect, useState } from 'react'
import { LayoutDashboard, CalendarDays, HeartPulse, Activity, Droplets, Thermometer, Gauge } from 'lucide-react'
import { supabase } from '../supabase'
import { VITALS, VITAL_KEYS, latestByType, fmtTime } from '../vitals'
import Shell from '../components/Shell.jsx'
import AppointmentsView, { UpcomingTable } from '../components/Appointments.jsx'
import { Empty } from '../components/ui.jsx'

const ICONS = { heart_rate: HeartPulse, systolic_bp: Gauge, diastolic_bp: Activity, temperature: Thermometer, spo2: Droplets }
const NAV = [
  { key: 'dashboard', label: 'My vitals', icon: LayoutDashboard },
  { key: 'appointments', label: 'Appointments', icon: CalendarDays },
]

export default function Patient({ profile }) {
  const [view, setView] = useState('dashboard')
  const [list, setList] = useState([])
  const [appts, setAppts] = useState([])
  const [type, setType] = useState('heart_rate')
  const [value, setValue] = useState('')
  const [err, setErr] = useState('')

  const loadAppts = useCallback(async () => {
    const { data } = await supabase.from('appointments').select('*').order('scheduled_at')
    setAppts(data || [])
  }, [])

  useEffect(() => {
    loadAppts()
    supabase.from('vitals').select('*').eq('patient_id', profile.id)
      .order('recorded_at', { ascending: false }).limit(50)
      .then(({ data }) => setList(data || []))
    const ch = supabase.channel('own-vitals')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'vitals', filter: `patient_id=eq.${profile.id}` },
        (p) => setList((l) => [p.new, ...l].slice(0, 50)))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [profile.id, loadAppts])

  async function add(e) {
    e.preventDefault(); setErr('')
    const { error } = await supabase.from('vitals').insert({
      patient_id: profile.id, vital_type: type, value: Number(value), unit: VITALS[type].unit,
    })
    if (error) setErr(error.message); else setValue('')
  }

  const latest = latestByType(list)
  const nameOf = () => 'Doctor visit'

  return (
    <Shell profile={profile} nav={NAV} view={view} setView={setView}>
      {view === 'dashboard' && (
        <>
          <div className="welcome"><div>
            <h1>Welcome back, {profile.full_name}</h1>
            <p className="muted">Your latest readings are shown below. Abnormal values are highlighted in red.</p>
          </div></div>

          <div className="grid5">
            {VITAL_KEYS.map((k) => {
              const v = latest[k]; const Icon = ICONS[k]
              return (
                <div key={k} className={`vital-card ${v ? v.status : ''}`}>
                  <div className="icon-chip blue"><Icon size={18} /></div>
                  <div className="metric-label">{VITALS[k].label}</div>
                  <div className="metric-value">{v ? v.value : '—'} <small>{VITALS[k].unit}</small></div>
                  <div className="muted sm-text">{v ? `${v.status} · ${fmtTime(v.recorded_at)}` : 'no reading yet'}</div>
                </div>
              )
            })}
          </div>

          <div className="two-col">
            <div className="panel">
              <h3 className="panel-title">Recent readings</h3>
              <table className="tbl">
                <thead><tr><th>Time</th><th>Vital</th><th>Value</th><th>Status</th></tr></thead>
                <tbody>
                  {list.slice(0, 12).map((v) => (
                    <tr key={v.id}><td>{fmtTime(v.recorded_at)}</td><td>{VITALS[v.vital_type]?.label}</td>
                      <td>{v.value} {v.unit}</td><td><span className={`badge ${v.status}`}>{v.status}</span></td></tr>
                  ))}
                  {list.length === 0 && <tr><td colSpan="4" className="muted">No readings yet</td></tr>}
                </tbody>
              </table>
            </div>
            <div>
              <div className="panel">
                <h3 className="panel-title">Add a reading</h3>
                <form className="stack" onSubmit={add}>
                  <select value={type} onChange={(e) => setType(e.target.value)}>
                    {VITAL_KEYS.map((k) => <option key={k} value={k}>{VITALS[k].label} ({VITALS[k].unit})</option>)}
                  </select>
                  <input type="number" step="any" placeholder="Value" value={value} onChange={(e) => setValue(e.target.value)} required />
                  <button className="btn">Submit reading</button>
                </form>
                {err && <div className="msg">{err}</div>}
              </div>
              <div className="panel">
                <h3 className="panel-title">Upcoming appointments</h3>
                {appts.length ? <UpcomingTable appts={appts} nameOf={nameOf} canManage={false} reload={loadAppts} limit={4} /> : <Empty>No appointments yet.</Empty>}
              </div>
            </div>
          </div>
        </>
      )}
      {view === 'appointments' && (
        <AppointmentsView appts={appts} patients={[]} nameOf={nameOf} canManage={false} doctorId={null} reload={loadAppts} />
      )}
    </Shell>
  )
}
