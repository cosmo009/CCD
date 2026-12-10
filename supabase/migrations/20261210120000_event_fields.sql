-- 1. New event fields
create type public.event_category as enum ('online', 'offline', 'training');

alter table public.events
  add column start_date date,
  add column end_date date,
  add column new_start_time time,
  add column new_end_time time,
  add column category public.event_category not null default 'offline',
  add column is_cancelled boolean not null default false,
  add column cancelled_at timestamptz;

-- 2. Carry existing events over (India time)
update public.events
set
  start_date = (start_time at time zone 'Asia/Kolkata')::date,
  end_date = (greatest(end_time - interval '1 minute', start_time) at time zone 'Asia/Kolkata')::date,
  new_start_time = (start_time at time zone 'Asia/Kolkata')::time,
  new_end_time = (end_time at time zone 'Asia/Kolkata')::time;

update public.events
set new_end_time = null
where end_date = start_date and new_end_time < new_start_time;

-- 3. Replace the old timestamp columns
alter table public.events drop constraint if exists events_time_order;
alter table public.events drop column start_time, drop column end_time;
alter table public.events rename column new_start_time to start_time;
alter table public.events rename column new_end_time to end_time;

alter table public.events
  add constraint events_dates_together
    check ((start_date is null) = (end_date is null)),
  add constraint events_date_order
    check (end_date is null or end_date >= start_date),
  add constraint events_times_need_date
    check (start_date is not null or (start_time is null and end_time is null)),
  add constraint events_same_day_time_order
    check (
      start_date is null
      or end_date > start_date
      or start_time is null
      or end_time is null
      or end_time >= start_time
    );

create index events_start_date_idx on public.events (start_date);
create index events_visibility_start_idx on public.events (visibility, start_date);

-- 4. Points of contact: staff only
create table public.event_contacts (
  event_id uuid primary key references public.events (id) on delete cascade,
  poc1_name text,
  poc1_phone text,
  poc1_email text,
  poc2_name text,
  poc2_phone text,
  poc2_email text,
  updated_at timestamptz not null default now()
);

revoke all on table public.event_contacts from anon, authenticated;
grant select, insert, update, delete on table public.event_contacts to authenticated;

alter table public.event_contacts enable row level security;
alter table public.event_contacts force row level security;

create policy event_contacts_staff_all
on public.event_contacts
for all
to authenticated
using (public.is_staff())
with check (public.is_staff());

create trigger event_contacts_set_updated_at
before update on public.event_contacts
for each row execute function public.set_updated_at();