import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Login from './pages/Login.jsx'
import Patient from './pages/Patient.jsx'
import Doctor from './pages/Doctor.jsx'
import Admin from './pages/Admin.jsx'

export default function App() {
  const [session, setSession] = useState(undefined) // undefined = still loading
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); return }
    supabase.from('profiles').select('*').eq('id', session.user.id).single()
      .then(({ data }) => setProfile(data))
  }, [session])

  if (session === undefined) return <div className="center">Loading…</div>
  if (!session) return <Login />
  if (!profile) return <div className="center">Loading profile…</div>

  const Page = { patient: Patient, doctor: Doctor, admin: Admin }[profile.role]
  return <Page profile={profile} />
}
