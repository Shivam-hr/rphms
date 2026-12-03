-- Run once. Stores each doctor device that turned on alerts.
create table push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;
create policy "own subscriptions select" on push_subscriptions for select using (user_id = auth.uid());
create policy "own subscriptions insert" on push_subscriptions for insert with check (user_id = auth.uid());
create policy "own subscriptions update" on push_subscriptions for update using (user_id = auth.uid());
create policy "own subscriptions delete" on push_subscriptions for delete using (user_id = auth.uid());
