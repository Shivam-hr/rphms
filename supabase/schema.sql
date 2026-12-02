-- Run once in Supabase > SQL Editor (fresh project).
create type user_role as enum ('patient','doctor','admin');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  role user_role not null default 'patient'
);
create table assignments (
  doctor_id uuid references profiles(id) on delete cascade,
  patient_id uuid references profiles(id) on delete cascade,
  primary key (doctor_id, patient_id)
);
create table vitals (
  id bigint generated always as identity primary key,
  patient_id uuid not null references profiles(id) on delete cascade,
  vital_type text not null check (vital_type in ('heart_rate','systolic_bp','diastolic_bp','temperature','spo2')),
  value numeric not null,
  unit text not null,
  status text not null default 'normal',
  recorded_at timestamptz not null default now()
);

-- new sign-ups always become patients (search_path is required, otherwise sign-up fails)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- threshold evaluation (Objective 2)
create function set_vital_status() returns trigger language plpgsql as $$
begin
  new.status := case
    when new.vital_type = 'heart_rate'   and new.value between 60 and 100    then 'normal'
    when new.vital_type = 'systolic_bp'  and new.value between 90 and 139    then 'normal'
    when new.vital_type = 'diastolic_bp' and new.value between 60 and 89     then 'normal'
    when new.vital_type = 'temperature'  and new.value between 36.1 and 37.2 then 'normal'
    when new.vital_type = 'spo2'         and new.value >= 95                 then 'normal'
    else 'abnormal' end;
  return new;
end $$;
create trigger vitals_status before insert on vitals
  for each row execute function set_vital_status();

-- role-based access (Objective 4)
create function my_role() returns user_role language sql security definer stable set search_path = public as
  $$ select role from profiles where id = auth.uid() $$;
create function is_my_patient(p uuid) returns boolean language sql security definer stable set search_path = public as
  $$ select exists (select 1 from assignments where doctor_id = auth.uid() and patient_id = p) $$;

alter table profiles enable row level security;
alter table assignments enable row level security;
alter table vitals enable row level security;

create policy "profiles read" on profiles for select using (
  id = auth.uid() or my_role() = 'admin' or is_my_patient(id));
create policy "profiles admin update" on profiles for update using (my_role() = 'admin');
create policy "assignments read" on assignments for select using (
  doctor_id = auth.uid() or patient_id = auth.uid() or my_role() = 'admin');
create policy "assignments admin write" on assignments for all using (my_role() = 'admin');
create policy "vitals read" on vitals for select using (
  patient_id = auth.uid() or is_my_patient(patient_id) or my_role() = 'admin');
create policy "vitals insert own" on vitals for insert with check (patient_id = auth.uid());

-- live updates over WebSocket (Objective 3)
alter publication supabase_realtime add table vitals;
