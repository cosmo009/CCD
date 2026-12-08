-- CCD Training & Placement — phase 1 schema and RLS.
-- Run in the Supabase SQL editor, or with the Supabase CLI.
-- After this file: set app_config.allowed_email_domain (see PROJECT_SPEC.md).

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.user_role as enum ('admin', 'department', 'student');
create type public.visibility as enum ('internal', 'students');
create type public.task_status as enum ('todo', 'in_progress', 'done');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null,
  role public.user_role not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_format check (
    email = lower(email)
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  )
);

create table public.app_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- Empty string fails closed: sign-up is rejected until an operator sets this
-- to the same domain as ALLOWED_EMAIL_DOMAIN (no leading @).
insert into public.app_config (key, value)
values ('allowed_email_domain', '');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_person text,
  contact_email text,
  contact_phone text,
  notes text,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  company_id uuid references public.companies (id) on delete set null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  location text,
  visibility public.visibility not null default 'internal',
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_time_order check (end_time >= start_time)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  assigned_to uuid references public.profiles (id) on delete set null,
  due_date date,
  status public.task_status not null default 'todo',
  event_id uuid references public.events (id) on delete set null,
  visibility public.visibility not null default 'internal',
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index events_start_time_idx on public.events (start_time);
create index events_visibility_start_idx on public.events (visibility, start_time);
create index tasks_due_date_idx on public.tasks (due_date);
create index tasks_assigned_to_idx on public.tasks (assigned_to);
create index tasks_visibility_due_idx on public.tasks (visibility, due_date);
create index tasks_event_id_idx on public.tasks (event_id);
create index profiles_role_idx on public.profiles (role);

-- ---------------------------------------------------------------------------
-- Role helpers
-- security definer so policies on profiles can call them without recursion.
-- ---------------------------------------------------------------------------

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() in ('admin'::public.user_role, 'department'::public.user_role)
$$;

revoke all on function public.current_user_role() from public, anon;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_staff() to authenticated;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.protect_created_by()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.created_by is distinct from old.created_by then
    raise exception 'created_by is immutable';
  end if;
  -- When a user JWT is present, the row must belong to that user.
  -- Service-role jobs (no JWT) may set created_by explicitly later.
  if tg_op = 'INSERT'
     and auth.uid() is not null
     and new.created_by is distinct from auth.uid() then
    raise exception 'created_by must be the signed-in user';
  end if;
  return new;
end;
$$;

-- Blocks role and email changes from clients. Email sync from Auth sets
-- app.allow_profile_email_sync for the current transaction first.
create or replace function public.protect_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'profile id is immutable';
  end if;

  if new.email is distinct from old.email
     and current_setting('app.allow_profile_email_sync', true) is distinct from '1' then
    raise exception 'email can only be changed from the auth account';
  end if;

  if new.role is distinct from old.role
   and auth.uid() is not null
   and public.current_user_role() is distinct from 'admin'::public.user_role then
    raise exception 'only admins can change roles';
  end if;

  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_domain text;
  email_domain text;
  display_name text;
begin
  if new.email is null then
    raise exception 'An email address is required';
  end if;

  select value into allowed_domain
  from public.app_config
  where key = 'allowed_email_domain';

  allowed_domain := lower(btrim(coalesce(allowed_domain, '')));
  email_domain := lower(regexp_replace(btrim(new.email), '^.*@', ''));

  if allowed_domain = '' then
    raise exception 'Sign-up is disabled until allowed_email_domain is configured';
  end if;

  if email_domain is distinct from allowed_domain then
    raise exception 'Email domain is not allowed';
  end if;

  display_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(new.email, '@', 1)
  );

  insert into public.profiles (id, full_name, email, role)
  values (new.id, display_name, lower(btrim(new.email)), 'student');

  return new;
end;
$$;

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_domain text;
  email_domain text;
begin
  if new.email is distinct from old.email then
    select value into allowed_domain
    from public.app_config
    where key = 'allowed_email_domain';

    allowed_domain := lower(btrim(coalesce(allowed_domain, '')));
    email_domain := lower(regexp_replace(btrim(coalesce(new.email, '')), '^.*@', ''));

    if allowed_domain = '' or email_domain is distinct from allowed_domain then
      raise exception 'Email domain is not allowed';
    end if;

    perform set_config('app.allow_profile_email_sync', '1', true);
    update public.profiles
    set email = lower(btrim(new.email))
    where id = new.id;
  end if;
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger profiles_protect
before update on public.profiles
for each row execute function public.protect_profile();

create trigger companies_set_updated_at
before update on public.companies
for each row execute function public.set_updated_at();

create trigger companies_protect_created_by
before insert or update on public.companies
for each row execute function public.protect_created_by();

create trigger events_set_updated_at
before update on public.events
for each row execute function public.set_updated_at();

create trigger events_protect_created_by
before insert or update on public.events
for each row execute function public.protect_created_by();

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

create trigger tasks_protect_created_by
before insert or update on public.tasks
for each row execute function public.protect_created_by();

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create trigger on_auth_user_email_updated
after update of email on auth.users
for each row execute function public.handle_user_email_change();

-- Trigger functions must not be callable through the Data API.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.protect_created_by() from public, anon, authenticated;
revoke all on function public.protect_profile() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Student-safe company names
-- The view owner bypasses RLS on companies and exposes id + name only.
-- Staff read contact fields from public.companies, which students cannot.
-- ---------------------------------------------------------------------------

create view public.companies_public
with (security_invoker = false) as
select id, name
from public.companies;

comment on view public.companies_public is
  'Student-safe company directory. Contact fields stay on public.companies.';

-- ---------------------------------------------------------------------------
-- Grants
-- Supabase grants table access to anon/authenticated by default. Re-assert
-- explicit grants, then let RLS decide rows.
-- ---------------------------------------------------------------------------

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.app_config from anon, authenticated;
revoke all on table public.companies from anon, authenticated;
revoke all on table public.events from anon, authenticated;
revoke all on table public.tasks from anon, authenticated;
revoke all on table public.companies_public from anon, authenticated, public;

grant select, update on table public.profiles to authenticated;
grant select, update on table public.app_config to authenticated;
grant select, insert, update, delete on table public.companies to authenticated;
grant select, insert, update, delete on table public.events to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;
grant select on table public.companies_public to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.app_config enable row level security;
alter table public.companies enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;

alter table public.profiles force row level security;
alter table public.app_config force row level security;
alter table public.companies force row level security;
alter table public.events force row level security;
alter table public.tasks force row level security;

-- profiles: own row, or any row for staff (assignment lists).
create policy profiles_select
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_staff());

create policy profiles_update_own
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy profiles_update_admin
on public.profiles
for update
to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

-- app_config: admins only. The sign-up trigger bypasses RLS.
create policy app_config_admin_select
on public.app_config
for select
to authenticated
using (public.current_user_role() = 'admin');

create policy app_config_admin_update
on public.app_config
for update
to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

-- companies: staff only. No student policy, so students receive zero rows.
create policy companies_staff_select
on public.companies
for select
to authenticated
using (public.is_staff());

create policy companies_staff_insert
on public.companies
for insert
to authenticated
with check (public.is_staff() and created_by = auth.uid());

create policy companies_staff_update
on public.companies
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy companies_staff_delete
on public.companies
for delete
to authenticated
using (public.is_staff());

-- events
create policy events_staff_select
on public.events
for select
to authenticated
using (public.is_staff());

create policy events_student_select
on public.events
for select
to authenticated
using (
  public.current_user_role() = 'student'
  and visibility = 'students'
);

create policy events_staff_insert
on public.events
for insert
to authenticated
with check (public.is_staff() and created_by = auth.uid());

create policy events_staff_update
on public.events
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy events_staff_delete
on public.events
for delete
to authenticated
using (public.is_staff());

-- tasks
create policy tasks_staff_select
on public.tasks
for select
to authenticated
using (public.is_staff());

create policy tasks_student_select
on public.tasks
for select
to authenticated
using (
  public.current_user_role() = 'student'
  and visibility = 'students'
);

create policy tasks_staff_insert
on public.tasks
for insert
to authenticated
with check (public.is_staff() and created_by = auth.uid());

create policy tasks_staff_update
on public.tasks
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy tasks_staff_delete
on public.tasks
for delete
to authenticated
using (public.is_staff());
