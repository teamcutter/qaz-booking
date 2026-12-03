-- Run in the Supabase SQL Editor. Safe to rerun after either previous schema.
-- PUBLIC DEMO: names and phone numbers are fictional and publicly readable.
begin;
create extension if not exists btree_gist with schema extensions;

create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  business_type text not null check (business_type in ('salon', 'barber', 'nail', 'solo')),
  service_name text not null check (char_length(service_name) between 1 and 80),
  duration_minutes integer not null check (duration_minutes between 15 and 240),
  price_tenge integer not null check (price_tenge between 0 and 1000000),
  appointment_date date not null,
  appointment_time time without time zone not null,
  customer_name text,
  customer_phone text,
  is_demo boolean not null default false,
  source text not null default 'website',
  master_id text,
  status text not null default 'new',
  appointment_range tsrange generated always as (
    tsrange(appointment_date + appointment_time,
      appointment_date + appointment_time + duration_minutes * interval '1 minute', '[)')
  ) stored,
  created_at timestamptz not null default now()
);

alter table public.booking_requests
  add column if not exists customer_name text,
  add column if not exists customer_phone text,
  add column if not exists is_demo boolean not null default false,
  add column if not exists source text not null default 'website',
  add column if not exists master_id text,
  add column if not exists status text not null default 'new',
  add column if not exists appointment_range tsrange generated always as (
    tsrange(appointment_date + appointment_time,
      appointment_date + appointment_time + duration_minutes * interval '1 minute', '[)')
  ) stored;

alter table public.booking_requests
  drop constraint if exists booking_requests_status_check,
  drop constraint if exists booking_requests_source_check,
  drop constraint if exists booking_requests_master_check,
  drop constraint if exists booking_requests_confirmed_master_check,
  drop constraint if exists booking_requests_master_slot_excl;

alter table public.booking_requests
  add constraint booking_requests_status_check
    check (status in ('new', 'in_progress', 'handled', 'rejected', 'confirmed', 'completed')),
  add constraint booking_requests_source_check
    check (source in ('website', 'crm')),
  add constraint booking_requests_master_check
    check (master_id is null or master_id in ('aigerim', 'dana')),
  add constraint booking_requests_confirmed_master_check
    check (status not in ('confirmed', 'completed') or master_id is not null),
  add constraint booking_requests_master_slot_excl
    exclude using gist (master_id with =, appointment_range with &&)
    where (status in ('confirmed', 'completed'));

create index if not exists booking_requests_created_at_idx
  on public.booking_requests (created_at desc);

alter table public.booking_requests enable row level security;

-- Replace both the first public-demo policy and the later admin-only policy.
drop policy if exists "Demo requests can be read" on public.booking_requests;
drop policy if exists "CRM admins can read requests" on public.booking_requests;
drop policy if exists "Demo requests can be created" on public.booking_requests;
drop policy if exists "Visitors can send requests" on public.booking_requests;
drop policy if exists "Demo request statuses can be updated" on public.booking_requests;
revoke all on public.booking_requests from anon, authenticated;
revoke insert (business_type, service_name, duration_minutes, price_tenge, appointment_date, appointment_time, customer_name, customer_phone, is_demo, status)
  on public.booking_requests from anon;
revoke update (status) on public.booking_requests from anon;

grant usage on schema public to anon;
grant select on public.booking_requests to anon;
grant insert (business_type, service_name, duration_minutes, price_tenge, appointment_date, appointment_time, customer_name, customer_phone, is_demo, source, status, master_id)
  on public.booking_requests to anon;
grant update (status, master_id) on public.booking_requests to anon;

create policy "Demo requests can be read" on public.booking_requests
  for select to anon using (is_demo is true);

create policy "Demo requests can be created" on public.booking_requests
  for insert to anon with check (
    is_demo is true
    and appointment_date >= (now() at time zone 'Asia/Almaty')::date
    and appointment_date <= (now() at time zone 'Asia/Almaty')::date + 30
    and customer_name is not null
    and char_length(btrim(customer_name)) between 2 and 80
    and customer_phone is not null
    and char_length(customer_phone) between 10 and 24
    and customer_phone ~ '^[+0-9 ()-]+$'
    and char_length(regexp_replace(customer_phone, '[^0-9]', '', 'g')) between 10 and 15
    and (
      (source = 'website' and status = 'new' and master_id is null)
      or (source = 'crm' and status = 'confirmed' and master_id is not null)
    )
  );

create policy "Demo request statuses can be updated" on public.booking_requests
  for update to anon using (is_demo is true)
  with check (is_demo is true and (status <> 'confirmed' or appointment_date >= (now() at time zone 'Asia/Almaty')::date));

commit;
