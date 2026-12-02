# Remote Patient Health Monitoring System

React (Vite) + Supabase (Auth, PostgreSQL, Realtime) + AWS Amplify.

## Run locally
1. Supabase: create a project, run `supabase/schema.sql` in the SQL Editor.
   Auth > Providers > Email: turn **Confirm email OFF** (demo convenience).
2. `cp .env.example .env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. `npm install` then `npm run dev` and open the printed URL.
4. Sign up 3 accounts in the app (admin, doctor, patient). In Supabase SQL Editor make the first admin:
   `update profiles set role='admin' where full_name='YOUR NAME';`
   Then log in as admin, set the doctor's role, and assign the patient to the doctor.
5. Put the patient's email/password in `.env` (SIM_EMAIL, SIM_PASSWORD) and run `npm run simulate`.
   Open the doctor dashboard in another window: readings and red alerts appear live.

## Deploy on AWS Amplify (HTTPS URL)
1. Push this folder to GitHub.
2. AWS Console > Amplify > Create new app > GitHub > pick the repo and branch.
3. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `amplify.yml` is already included.
4. Deploy. Amplify gives you an `https://<branch>.<id>.amplifyapp.com` URL.
