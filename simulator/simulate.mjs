// Simulated patient device: signs in as a patient and posts a reading every few seconds.
// Run:  npm run simulate      (needs SIM_EMAIL / SIM_PASSWORD in .env)
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
const email = process.env.SIM_EMAIL
const password = process.env.SIM_PASSWORD
if (!url || !key || !email || !password) {
  console.error('Missing env values. Copy .env.example to .env and fill it in.'); process.exit(1)
}

const supabase = createClient(url, key)
const { data, error } = await supabase.auth.signInWithPassword({ email, password })
if (error) { console.error('Login failed:', error.message); process.exit(1) }
const patientId = data.user.id
console.log('Simulating readings for', email)

const rnd = (a, b) => a + Math.random() * (b - a)
const round = (n, d = 0) => Number(n.toFixed(d))
// about 15% of readings are out of range so alerts can be demonstrated
const gen = {
  heart_rate:   { unit: 'bpm',  ok: () => round(rnd(62, 98)),         bad: () => round(Math.random() < 0.5 ? rnd(125, 160) : rnd(38, 52)) },
  systolic_bp:  { unit: 'mmHg', ok: () => round(rnd(100, 130)),       bad: () => round(rnd(150, 185)) },
  diastolic_bp: { unit: 'mmHg', ok: () => round(rnd(65, 85)),         bad: () => round(rnd(95, 115)) },
  temperature:  { unit: '°C',   ok: () => round(rnd(36.3, 37.1), 1),  bad: () => round(rnd(38.2, 39.8), 1) },
  spo2:         { unit: '%',    ok: () => round(rnd(96, 99)),         bad: () => round(rnd(84, 93)) },
}
const types = Object.keys(gen)
const abnormalRate = Number(process.env.SIM_ABNORMAL_RATE ?? 0.15) // set 0 for a quiet demo
const intervalMs = Number(process.env.SIM_INTERVAL_MS || 3000)

setInterval(async () => {
  const type = types[Math.floor(Math.random() * types.length)]
  const g = gen[type]
  const value = Math.random() < abnormalRate ? g.bad() : g.ok()
  const { error } = await supabase.from('vitals').insert({ patient_id: patientId, vital_type: type, value, unit: g.unit })
  console.log(error ? `ERROR ${error.message}` : `sent ${type} = ${value} ${g.unit}`)
}, intervalMs)
