// Supabase Edge Function: sends a phone/browser push to every doctor assigned to the patient
// whose reading was abnormal. Called by the database trigger (05_push_trigger.sql).
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const LABELS: Record<string, string> = {
  heart_rate: 'Heart rate', systolic_bp: 'Systolic BP', diastolic_bp: 'Diastolic BP', temperature: 'Temperature', spo2: 'SpO2',
}

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET')) {
    return new Response('forbidden', { status: 403 })
  }
  const v = await req.json()
  const { data: patient } = await admin.from('profiles').select('full_name').eq('id', v.patient_id).single()
  const { data: links } = await admin.from('assignments').select('doctor_id').eq('patient_id', v.patient_id)
  const doctorIds = (links ?? []).map((l) => l.doctor_id)
  if (doctorIds.length === 0) return new Response('no doctor assigned')

  const { data: subs } = await admin.from('push_subscriptions').select('*').in('user_id', doctorIds)
  const label = LABELS[v.vital_type] ?? v.vital_type
  const payload = JSON.stringify({
    title: 'Abnormal reading',
    body: `${patient?.full_name ?? 'A patient'}: ${label} ${v.value} ${v.unit}`,
    tag: `alert-${v.patient_id}-${v.vital_type}`,
    url: '/',
  })

  let sent = 0
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)
      sent++
    } catch (e) {
      console.error('push failed', e?.statusCode, e?.body)
      if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from('push_subscriptions').delete().eq('id', s.id)
    }
  }))
  return new Response(`sent ${sent}`)
})
