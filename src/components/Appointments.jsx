import { useMemo, useState } from 'react'
import { supabase } from '../supabase'
import { Check, X, CalendarPlus } from 'lucide-react'
import { Avatar, TypeBadge, Empty } from './ui'
import { dayKey, todayKey, addDays, fmtDay, fmtWeekday, fmtWhen } from '../dates'

const RANGES = [
  { label: 'Past 10 days', start: -10, end: -1 },
  { label: 'Next 10 days', start: 0, end: 9 },
  { label: 'Next 30 days', start: 0, end: 29 },
]

export function groupAppointments(appts) {
  const today = todayKey()
  const open = appts.filter((a) => a.status === 'scheduled').sort((a, b) => (a.scheduled_at < b.scheduled_at ? -1 : 1))
  return {
    overdue: open.filter((a) => dayKey(a.scheduled_at) < today),
    dueToday: open.filter((a) => dayKey(a.scheduled_at) === today),
    upcoming: open.filter((a) => dayKey(a.scheduled_at) > today),
  }
}

// Compact "Upcoming appointments" table used on the dashboards
export function UpcomingTable({ appts, nameOf, canManage, reload, limit = 6 }) {
  const today = todayKey()
  const rows = appts.filter((a) => a.status === 'scheduled' && dayKey(a.scheduled_at) >= today)
    .sort((a, b) => (a.scheduled_at < b.scheduled_at ? -1 : 1)).slice(0, limit)
  async function complete(id) { await supabase.from('appointments').update({ status: 'completed' }).eq('id', id); reload() }
  if (rows.length === 0) return <Empty>No upcoming appointments.</Empty>
  return (
    <table className="tbl">
      <thead><tr><th>Patient</th><th>Date and time</th><th>Type</th><th>Notes</th>{canManage && <th />}</tr></thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.id}>
            <td><div className="cell-user"><Avatar name={nameOf(a.patient_id)} size={30} />{nameOf(a.patient_id)}</div></td>
            <td>{fmtWhen(a.scheduled_at)}</td>
            <td><TypeBadge type={a.type} /></td>
            <td className="muted">{a.notes || '—'}</td>
            {canManage && <td><button className="btn sm" onClick={() => complete(a.id)}>Mark completed</button></td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Row({ a, nameOf, canManage, onDone, onCancel }) {
  return (
    <div className="appt-row">
      <Avatar name={nameOf(a.patient_id)} size={38} />
      <div className="grow">
        <b>{nameOf(a.patient_id)}</b>
        <div className="muted sm-text">{fmtWhen(a.scheduled_at)} <TypeBadge type={a.type} /></div>
        {a.notes && <div className="muted sm-text">{a.notes}</div>}
      </div>
      {canManage && (
        <div className="row-actions">
          <button className="btn sm" onClick={() => onDone(a.id)}><Check size={14} /> Done</button>
          <button className="btn sm ghost" onClick={() => onCancel(a.id)}><X size={14} /></button>
        </div>
      )}
    </div>
  )
}

function Section({ title, tone, items, empty, ...rest }) {
  return (
    <div className="panel">
      <h3 className="panel-title">{title} <span className={`count ${tone}`}>{items.length}</span></h3>
      <div className="stack">
        {items.length === 0 ? <Empty>{empty}</Empty> : items.map((a) => <Row key={a.id} a={a} {...rest} />)}
      </div>
    </div>
  )
}

export default function AppointmentsView({ appts, patients, nameOf, canManage, doctorId, reload }) {
  const [rangeIdx, setRangeIdx] = useState(1)
  const [form, setForm] = useState({ patient: '', date: todayKey(), time: '10:00', type: 'check-up', notes: '' })
  const [err, setErr] = useState('')
  const { overdue, dueToday, upcoming } = useMemo(() => groupAppointments(appts), [appts])
  const range = RANGES[rangeIdx]
  const today = todayKey()

  const rows = useMemo(() => {
    const out = []
    for (let i = range.start; i <= range.end; i++) {
      const key = addDays(today, i)
      out.push({ key, list: appts.filter((a) => a.status !== 'cancelled' && dayKey(a.scheduled_at) === key), isToday: key === today })
    }
    return out
  }, [appts, range, today])

  async function create(e) {
    e.preventDefault(); setErr('')
    const { error } = await supabase.from('appointments').insert({
      doctor_id: doctorId, patient_id: form.patient,
      scheduled_at: new Date(`${form.date}T${form.time}`).toISOString(),
      type: form.type, notes: form.notes || null,
    })
    if (error) setErr(error.message); else { setForm({ ...form, notes: '' }); reload() }
  }
  async function setStatus(id, status) { await supabase.from('appointments').update({ status }).eq('id', id); reload() }
  const common = { nameOf, canManage, onDone: (id) => setStatus(id, 'completed'), onCancel: (id) => setStatus(id, 'cancelled') }

  return (
    <>
      {canManage && (
        <div className="panel">
          <h3 className="panel-title"><CalendarPlus size={18} /> New appointment</h3>
          <form className="form-grid" onSubmit={create}>
            <select value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} required>
              <option value="">Select patient…</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} required />
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="check-up">Check-up</option><option value="follow-up">Follow-up</option><option value="emergency">Emergency</option>
            </select>
            <input placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <button className="btn">Schedule</button>
          </form>
          {err && <div className="msg">{err}</div>}
        </div>
      )}

      <div className="three-col">
        <Section title="Overdue" tone="red" items={overdue} empty="Nothing overdue." {...common} />
        <Section title="Due today" tone="amber" items={dueToday} empty="Nothing due today." {...common} />
        <Section title="Upcoming" tone="blue" items={upcoming} empty="Nothing scheduled." {...common} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3 className="panel-title">Calendar</h3>
          <div className="chips">
            {RANGES.map((r, i) => <button key={r.label} className={`chip ${i === rangeIdx ? 'on' : ''}`} onClick={() => setRangeIdx(i)}>{r.label}</button>)}
          </div>
        </div>
        <table className="tbl">
          <thead><tr><th>Date</th><th>Day</th><th>Appointments</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className={r.isToday ? 'today-row' : ''}>
                <td><b>{fmtDay(r.key)}</b>{r.isToday && <span className="today-tag">TODAY</span>}</td>
                <td className="muted">{fmtWeekday(r.key)}</td>
                <td>{r.list.length === 0 ? <span className="muted">—</span> :
                  r.list.map((a) => <span key={a.id} className="cal-item">{nameOf(a.patient_id)} <TypeBadge type={a.type} /></span>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
