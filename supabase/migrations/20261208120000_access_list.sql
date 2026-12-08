-- Emails (any domain) that are allowed to sign in, with the role they get.
create table public.access_list (
  email text primary key,
  role public.user_role not null default 'department',
  note text,
  added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint access_list_email_format check (
    email = lower(email)
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  )
);

revoke all on table public.access_list from anon, authenticated;
grant select, insert, update, delete on table public.access_list to authenticated;

alter table public.access_list enable row level security;
alter table public.access_list force row level security;

create policy access_list_admin_all
on public.access_list
for all
to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

-- Sign-up: allow the college domain OR an invited email, and apply the invited role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_domain text;
  email_domain text;
  clean_email text;
  invited_role public.user_role;
  display_name text;
begin
  if new.email is null then
    raise exception 'An email address is required';
  end if;

  clean_email := lower(btrim(new.email));
  email_domain := lower(regexp_replace(clean_email, '^.*@', ''));

  select role into invited_role
  from public.access_list
  where email = clean_email;

  if invited_role is null then
    select value into allowed_domain
    from public.app_config
    where key = 'allowed_email_domain';

    allowed_domain := lower(btrim(coalesce(allowed_domain, '')));

    if allowed_domain = '' then
      raise exception 'Sign-up is disabled until allowed_email_domain is configured';
    end if;

    if email_domain is distinct from allowed_domain then
      raise exception 'Email domain is not allowed';
    end if;
  end if;

  display_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(new.email, '@', 1)
  );

  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    display_name,
    clean_email,
    coalesce(invited_role, 'student'::public.user_role)
  );

  return new;
end;
$$;

-- Email changes: same rule.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_domain text;
  email_domain text;
  clean_email text;
  invited boolean;
begin
  if new.email is distinct from old.email then
    clean_email := lower(btrim(coalesce(new.email, '')));
    email_domain := lower(regexp_replace(clean_email, '^.*@', ''));

    select exists (
      select 1 from public.access_list where email = clean_email
    ) into invited;

    if not invited then
      select value into allowed_domain
      from public.app_config
      where key = 'allowed_email_domain';

      allowed_domain := lower(btrim(coalesce(allowed_domain, '')));

      if allowed_domain = '' or email_domain is distinct from allowed_domain then
        raise exception 'Email domain is not allowed';
      end if;
    end if;

    perform set_config('app.allow_profile_email_sync', '1', true);
    update public.profiles
    set email = clean_email
    where id = new.id;
  end if;
  return new;
end;
$$;