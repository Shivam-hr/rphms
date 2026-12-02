-- Run this SECOND (after 02_appointments.sql). Adds 10 demo patients with 24 hours of readings
-- and a few appointments, all assigned to your doctor account.
-- Demo patients are data only (no login). Safe to run once; re-running skips patients that already exist.
do $$
declare
  v_doctor_name text := 'Dr Test';   -- <<< change to your doctor account's exact name
  v_doctor uuid;
  names text[] := array['Aarav Mehta','Priya Sharma','Rohan Verma','Ananya Iyer','Vikram Singh',
                        'Neha Gupta','Karan Malhotra','Sneha Reddy','Arjun Nair','Meera Joshi'];
  notes text[] := array['Routine review','BP follow-up','Check oxygen levels','Review fever','Heart rate review'];
  b numeric[]; pid uuid; em text; t timestamptz; i int; k int; is_new boolean;
begin
  select id into v_doctor from public.profiles where role = 'doctor' and full_name = v_doctor_name limit 1;
  if v_doctor is null then
    raise exception 'No doctor named "%" found. Edit v_doctor_name on line 6 to match your doctor account exactly.', v_doctor_name;
  end if;

  for i in 1..10 loop
    em := 'demo.patient' || i || '@rphms.test';
    select id into pid from auth.users where email = em;
    is_new := pid is null;
    if is_new then
      pid := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                              raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', pid, 'authenticated', 'authenticated', em, '', now(),
              '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', names[i]), now(), now());
      -- the sign-up trigger creates the profile (as a patient)
    end if;

    insert into public.assignments (doctor_id, patient_id) values (v_doctor, pid) on conflict do nothing;

    if is_new then
      -- ranges: HR lo,hi | systolic lo,hi | diastolic lo,hi | temp lo,hi | SpO2 lo,hi  (5 patient profiles)
      b := case (i - 1) % 5
        when 0 then array[62,95, 105,130, 68,85, 36.4,37.0, 96,99]      -- healthy adult
        when 1 then array[70,100, 128,152, 80,96, 36.4,37.0, 95,99]     -- high blood pressure
        when 2 then array[80,105, 108,132, 70,88, 36.5,37.1, 91,97]      -- low oxygen
        when 3 then array[84,108, 100,130, 65,85, 36.8,38.6, 95,98]      -- fever / infection
        else        array[88,112, 110,135, 70,88, 36.5,37.1, 95,98]      -- fast heart rate
      end;
      for k in 0..11 loop   -- one set of readings every 2 hours for the last 24 hours
        t := now() - make_interval(hours => k * 2) - make_interval(mins => floor(random() * 20)::int);
        insert into public.vitals (patient_id, vital_type, value, unit, recorded_at) values
          (pid, 'heart_rate',   round((b[1] + random() * (b[2] - b[1]))::numeric),    'bpm',  t),
          (pid, 'systolic_bp',  round((b[3] + random() * (b[4] - b[3]))::numeric),    'mmHg', t),
          (pid, 'diastolic_bp', round((b[5] + random() * (b[6] - b[5]))::numeric),    'mmHg', t),
          (pid, 'temperature',  round((b[7] + random() * (b[8] - b[7]))::numeric, 1), '°C',   t),
          (pid, 'spo2',         round((b[9] + random() * (b[10] - b[9]))::numeric),   '%',    t);
      end loop;

      -- appointments: one around today (from yesterday to 4 days ahead), and a follow-up next week for even i
      insert into public.appointments (doctor_id, patient_id, scheduled_at, type, notes)
      values (v_doctor, pid,
              date_trunc('day', now()) + make_interval(days => (i % 6) - 1, hours => 9 + (i % 7), mins => (i % 2) * 30),
              (array['check-up','follow-up','emergency'])[1 + (i % 3)], notes[1 + (i % 5)]);
      if i % 2 = 0 then
        insert into public.appointments (doctor_id, patient_id, scheduled_at, type, notes)
        values (v_doctor, pid, date_trunc('day', now()) + make_interval(days => 6 + i, hours => 11), 'follow-up', 'Follow-up visit');
      end if;
    end if;
  end loop;
end $$;
