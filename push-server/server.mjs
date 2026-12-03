// FALLBACK sender: runs on your laptop instead of the cloud function.
// Use it only if the Supabase edge function does not work. Do NOT also install the 05 trigger.
// Needs in .env: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

const need = ['VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'VITE_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT']
for (const k of need) if (!process.env[k]) { console.error('Missing in .env:', k); process.exit(1) }

webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VITE_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY)
const admin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
const LABELS = { heart_rate: 'Heart rate', systolic_bp: 'Systolic BP', diastolic_bp: 'Diastolic BP', temperature: 'Temperature', spo2: 'SpO2' }

async function alertDoctors(v) {
  const { data: patient } = await admin.from('profiles').select('full_name').eq('id', v.patient_id).single()
  const { data: links } = await admin.from('assignments').select('doctor_id').eq('patient_id', v.patient_id)
  const ids = (links || []).map((l) => l.doctor_id)
  if (!ids.length) return console.log('no doctor assigned to', patient?.full_name)
  const { data: subs } = await admin.from('push_subscriptions').select('*').in('user_id', ids)
  const payload = JSON.stringify({
    title: 'Abnormal reading',
    body: `${patient?.full_name ?? 'A patient'}: ${LABELS[v.vital_type] ?? v.vital_type} ${v.value} ${v.unit}`,
    tag: `alert-${v.patient_id}-${v.vital_type}`, url: '/',
  })
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)
      console.log('pushed to a doctor device:', payload)
    } catch (e) {
      console.error('push failed', e.statusCode, e.body)
      if (e.statusCode === 404 || e.statusCode === 410) await admin.from('push_subscriptions').delete().eq('id', s.id)
    }
  }
}

admin.channel('push-sender')
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'vitals' }, (p) => {
    if (p.new.status === 'abnormal') alertDoctors(p.new)
  })
  .subscribe((status) => console.log('realtime:', status))
