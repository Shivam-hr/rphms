import { useEffect, useState } from 'react'
import { UserCog, Link2, Stethoscope, Users, ShieldCheck } from 'lucide-react'
import { supabase } from '../supabase'
import Shell from '../components/Shell.jsx'
import { Avatar, Empty } from '../components/ui.jsx'

const NAV = [
  { key: 'users', label: 'Users and roles', icon: UserCog },
  { key: 'assign', label: 'Assignments', icon: Link2 },
]

export default function Admin({ profile }) {
  const [view, setView] = useState('users')
  const [users, setUsers] = useState([])
  const [links, setLinks] = useState([])
  const [doctor, setDoctor] = useState('')
  const [patient, setPatient] = useState('')
  const [err, setErr] = useState('')

  async function load() {
    const { data: u } = await supabase.from('profiles').select('*').order('full_name')
    const { data: a } = await supabase.from('assignments').select('doctor_id, patient_id')
    setUsers(u || []); setLinks(a || [])
  }
  useEffect(() => { load() }, [])

  const name = (id) => users.find((u) => u.id === id)?.full_name || id.slice(0, 8)
  const doctors = users.filter((u) => u.role === 'doctor')
  const patients = users.filter((u) => u.role === 'patient')

  async function setRole(id, role) {
    setErr('')
    const { error } = await supabase.from('profiles').update({ role }).eq('id', id)
    if (error) setErr(error.message); else load()
  }
  async function assign(e) {
    e.preventDefault(); setErr('')
    const { error } = await supabase.from('assignments').insert({ doctor_id: doctor, patient_id: patient })
    if (error) setErr(error.message); else load()
  }
  async function unassign(d, p) {
    await supabase.from('assignments').delete().eq('doctor_id', d).eq('patient_id', p); load()
  }

  return (
    <Shell profile={profile} nav={NAV} view={view} setView={setView}>
      <div className="welcome"><div>
        <h1>Admin console</h1>
        <p className="muted">Manage who can sign in as a doctor or admin, and which patients each doctor can see.</p>
      </div></div>
      {err && <div className="msg">{err}</div>}

      <div className="grid3">
        <div className="vital-card"><div className="icon-chip blue"><Users size={18} /></div><div className="metric-label">Patients</div><div className="metric-value">{patients.length}</div></div>
        <div className="vital-card"><div className="icon-chip green"><Stethoscope size={18} /></div><div className="metric-label">Doctors</div><div className="metric-value">{doctors.length}</div></div>
        <div className="vital-card"><div className="icon-chip amber"><ShieldCheck size={18} /></div><div className="metric-label">Admins</div><div className="metric-value">{users.filter((u) => u.role === 'admin').length}</div></div>
      </div>

      {view === 'users' && (
        <div className="panel">
          <h3 className="panel-title">Users and roles</h3>
          <table className="tbl">
            <thead><tr><th>Name</th><th>Role</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><div className="cell-user"><Avatar name={u.full_name} size={30} />{u.full_name || '(no name)'}</div></td>
                  <td><select value={u.role} onChange={(e) => setRole(u.id, e.target.value)}>
                    <option value="patient">patient</option><option value="doctor">doctor</option><option value="admin">admin</option>
                  </select></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === 'assign' && (
        <div className="panel">
          <h3 className="panel-title">Assign patient to doctor</h3>
          <form className="form-grid three" onSubmit={assign}>
            <select value={doctor} onChange={(e) => setDoctor(e.target.value)} required>
              <option value="">Doctor…</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
            </select>
            <select value={patient} onChange={(e) => setPatient(e.target.value)} required>
              <option value="">Patient…</option>{patients.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
            <button className="btn">Assign</button>
          </form>
          <table className="tbl" style={{ marginTop: 16 }}>
            <thead><tr><th>Doctor</th><th>Patient</th><th /></tr></thead>
            <tbody>
              {links.map((l) => (
                <tr key={l.doctor_id + l.patient_id}><td>{name(l.doctor_id)}</td><td>{name(l.patient_id)}</td>
                  <td><button className="btn sm ghost" onClick={() => unassign(l.doctor_id, l.patient_id)}>Remove</button></td></tr>
              ))}
              {links.length === 0 && <tr><td colSpan="3"><Empty>No assignments yet.</Empty></td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  )
}
