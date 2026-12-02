-- Run this FIRST (once). Adds the appointments table and its access rules.
create table appointments (
  id bigint generated always as identity primary key,
  doctor_id uuid not null references profiles(id) on delete cascade,
  patient_id uuid not null references profiles(id) on delete cascade,
  scheduled_at timestamptz not null,
  type text not null default 'check-up' check (type in ('check-up','follow-up','emergency')),
  notes text,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_at timestamptz not null default now()
);

alter table appointments enable row level security;

-- doctors see their own, patients see theirs, admin sees all
create policy "appointments read" on appointments for select using (
  doctor_id = auth.uid() or patient_id = auth.uid() or my_role() = 'admin');
-- only a doctor can book, and only for a patient assigned to them
create policy "appointments doctor insert" on appointments for insert with check (
  doctor_id = auth.uid() and is_my_patient(patient_id));
create policy "appointments doctor update" on appointments for update using (doctor_id = auth.uid());
create policy "appointments doctor delete" on appointments for delete using (doctor_id = auth.uid());
