import { useState } from 'react'
import { HeartPulse, Activity, ShieldCheck, BellRing } from 'lucide-react'
import { supabase } from '../supabase'

export default function Login() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg('')
    const { error } = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
    setBusy(false)
    if (error) setMsg(error.message)
    else if (mode === 'signup') setMsg('Account created. If you are not signed in automatically, sign in now.')
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="logo"><span className="logo-mark"><HeartPulse size={20} /></span>
          <div><div className="logo-name light">RPHMS</div></div></div>
        <h1>Keep every patient in view, even between visits.</h1>
        <p>A secure web platform that checks incoming vital signs against clinical thresholds and alerts the doctor in real time.</p>
        <ul>
          <li><Activity size={18} /> Heart rate, blood pressure, temperature and SpO2</li>
          <li><BellRing size={18} /> Live alerts without refreshing the page</li>
          <li><ShieldCheck size={18} /> Role-based access for patients, doctors and admins</li>
        </ul>
      </section>
      <section className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <h2>{mode === 'login' ? 'Sign in' : 'Create patient account'}</h2>
          <p className="muted">{mode === 'login' ? 'Use your account to continue.' : 'New accounts are patients. An admin assigns other roles.'}</p>
          {mode === 'signup' && (
            <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
          )}
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required /></label>
          <button className="btn lg" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Sign up'}</button>
          {msg && <div className="msg">{msg}</div>}
          <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg('') }}>
            {mode === 'login' ? 'New patient? Create an account' : 'Already have an account? Sign in'}
          </button>
        </form>
      </section>
    </div>
  )
}
