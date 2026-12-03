-- Run AFTER the edge function "send-alert" is deployed.
-- 1) Replace YOUR-PROJECT-REF (the part before .supabase.co in your project URL)
-- 2) Replace YOUR-WEBHOOK-SECRET with the same secret you saved as WEBHOOK_SECRET in the function settings
create extension if not exists pg_net;

create or replace function public.notify_abnormal_vital() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.status = 'abnormal' then
    perform net.http_post(
      url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-alert',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', 'YOUR-WEBHOOK-SECRET'),
      body := jsonb_build_object('patient_id', new.patient_id, 'vital_type', new.vital_type, 'value', new.value, 'unit', new.unit)
    );
  end if;
  return new;
end $$;

drop trigger if exists vitals_push on vitals;
create trigger vitals_push after insert on vitals
  for each row execute function public.notify_abnormal_vital();
