# CCD — Training & Placement

Web app (installable PWA) for the college Training & Placement committee.
Phase 1 serves about 30 department users. The schema, auth, and permission
model are built so roughly 700 students and 50 admins can be added later
without replacing the data model or the access rules.

## Stack

- Next.js (App Router, TypeScript), mobile-first UI with Tailwind CSS
- Supabase: Postgres, Auth, Row Level Security
- Deployed on Vercel
- Google sign-in only

Package managers, folder layout, and generated files follow the Next.js
App Router conventions created by `create-next-app` (`src/app`, `@/` imports).

## Roles

Stored on `profiles.role`, not in app-only state.

| Role | Who | Phase 1 |
| --- | --- | --- |
| `admin` | Committee leads (~50 later) | Full access. Only admins may change another user's role. |
| `department` | Department coordinators (~30 now) | Same data access as admin, except role changes. |
| `student` | Students (~700 later) | Default for every new sign-up. Cannot read `internal` rows or company contact fields. |

`admin` and `department` together are **staff**. Staff checks live in
Postgres (`is_staff()`), and the UI must not be the only gate.

There is no self-serve role picker. An operator promotes the first account
to `admin` in SQL. After that, admins change roles.

## Auth

- Provider: Google only. No email/password UI or API.
- College domain: `ALLOWED_EMAIL_DOMAIN` (for example `college.edu`).
  The value is not hardcoded. The same value must also be stored in
  `app_config.allowed_email_domain` so Postgres can reject other domains
  even if the app check is skipped.
- Google `hd` is only a hint. Enforcement is:
  1. Database trigger on `auth.users` insert (fails closed if the domain
     is unset or does not match).
  2. Auth callback, which signs the session out when the email domain
     does not match the env var.
- New `auth.users` row inserts a `profiles` row with `role = 'student'`
  via a trigger. The app does not trust the client to create profiles.

## Data model (phase 1)

Identifiers are `uuid`. Timestamps are `timestamptz`. `created_at` and
`updated_at` are included on mutable tables so later audit and sync
features do not need a migration that rewrites history.

Enums:

- `user_role`: `admin` | `department` | `student`
- `visibility`: `internal` | `students`
- `task_status`: `todo` | `in_progress` | `done`

### `profiles`

Linked 1:1 to `auth.users`.

| Column | Notes |
| --- | --- |
| `id` | `auth.users.id` |
| `full_name` | From Google on first sign-in; user may edit their own |
| `email` | Copied from Auth. Clients cannot change it |
| `role` | Default `student`. Only an admin can change it |

### `app_config`

Single-row settings that must be enforced inside Postgres. Phase 1 key:
`allowed_email_domain`. Only admins may read or update it. The sign-up
trigger reads it as a security definer.

### `companies`

| Column | Notes |
| --- | --- |
| `id` | |
| `name` | Safe to show to students later |
| `contact_person` | Staff only |
| `contact_email` | Staff only |
| `contact_phone` | Staff only |
| `notes` | Staff only |
| `created_by` | Staff profile. Immutable after insert |

Students have no `SELECT` policy on this table, so contact columns are
never returned to them. `companies_public` is a separate view (`id`, `name`
only) that bypasses row filters solely to expose those two columns. Student
features added later must read company names from that view, not from
`companies`.

### `events`

| Column | Notes |
| --- | --- |
| `id` | |
| `title` | |
| `description` | |
| `company_id` | Nullable. `ON DELETE SET NULL` |
| `start_time` | |
| `end_time` | Must be `>= start_time` |
| `location` | |
| `visibility` | Default `internal` |
| `created_by` | Immutable after insert |

### `tasks`

| Column | Notes |
| --- | --- |
| `id` | |
| `title` | |
| `description` | |
| `assigned_to` | Nullable profile id |
| `due_date` | `date`, nullable |
| `status` | Default `todo` |
| `event_id` | Nullable. `ON DELETE SET NULL` |
| `visibility` | Default `internal` |
| `created_by` | Immutable after insert |

Visibility defaults to `internal` so a missed field does not publish data
to students.

## Row Level Security

RLS is enabled on every application table. Permissions are not implemented
by hiding buttons.

Helper functions (security definer, fixed `search_path`):

- `current_user_role()` reads the caller's profile role without recursing
  through profile policies.
- `is_staff()` is true for `admin` and `department`.

| Table | Staff (`admin`, `department`) | Student |
| --- | --- | --- |
| `profiles` | Read all (needed for assignment). Update own name. Admin may update any row; trigger rejects role changes from anyone else. No client inserts or deletes. | Read and update own row only. Cannot change `role` or `email`. |
| `app_config` | Admin read/update only. | No access. |
| `companies` | Select, insert, update, delete. | No rows. Use `companies_public` for `id` and `name` only. |
| `events` | Select, insert, update, delete, any visibility. | `SELECT` only where `visibility = 'students'`. |
| `tasks` | Select, insert, update, delete, any visibility. | `SELECT` only where `visibility = 'students'`. |

Inserts must set `created_by` to `auth.uid()`. Deletes of auth users cascade
to profiles. Companies, events, and tasks keep their row if the creator's
profile is removed only when the FK allows it; `created_by` uses
`ON DELETE RESTRICT`, so staff profiles that still own rows cannot be
removed until those rows are reassigned or deleted. `assigned_to`,
`company_id`, and `event_id` use `ON DELETE SET NULL`.

Student task updates (for example marking their own task done) are
intentionally not granted yet. Add a new policy later; do not widen the
staff policies.

## Phase 1 product

In scope once setup is finished:

- Google login and sign-out, session refresh in middleware
- Shared calendar, month and week, showing events and task due dates
- Create, update, and delete events, tasks, and companies (staff only)
- Assign tasks and change task status
- "My Tasks" (tasks whose `assigned_to` is the signed-in user)
- Mobile-first layout

This repository pass stops earlier, on purpose: project scaffold, SQL
migration, and auth. Calendar and CRUD come after Supabase and env vars
are in place.

## Explicitly later (do not build in phase 1)

Keep seams for these. Do not add their tables, providers, or pages yet.

- Google Calendar sync
- Push notifications (no service worker yet)
- Voice assistant
- Student-facing pages beyond what RLS already allows

Suggested future homes, when those features start:

- `src/features/calendar`
- `src/features/tasks`
- `src/features/companies`
- `src/features/notifications`
- `src/features/assistant`
- `src/features/student`

The PWA manifest is registered now. A service worker waits until push
notifications are actually in scope.

## App structure for auth

- `src/lib/supabase/client.ts` — browser client
- `src/lib/supabase/server.ts` — server client (cookies)
- `src/lib/supabase/middleware.ts` — session refresh and route gate
- `src/lib/auth/domain.ts` — college-domain check
- `src/app/login` — Google sign-in
- `src/app/auth/callback` — code exchange plus domain check
- `src/app/auth/sign-out` — sign out
- `src/middleware.ts` — runs the session gate
- `supabase/migrations/*_init.sql` — tables, triggers, RLS

Signed-in users land on a plain home page that shows their name, email,
and role. That page is the proof that auth works. It is not the calendar.

## Environment

See `.env.example`.

| Variable | Where |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server. Not the service role key. |
| `ALLOWED_EMAIL_DOMAIN` | Server only. College domain, no `@`. |

The service role key is not required for phase 1 and must not be added to
client code or `NEXT_PUBLIC_*` variables.

## Operator setup

Do this before any feature work past auth. Details also live in the
handoff after the first scaffold.

1. Create a Supabase project.
2. Enable the Google provider. In Google Cloud, restrict nothing that
   would replace the domain check; the app and the database both enforce
   `ALLOWED_EMAIL_DOMAIN`.
3. Run `supabase/migrations/*_init.sql` in the SQL editor (or via the
   Supabase CLI against this project).
4. Set `app_config.allowed_email_domain` to the same domain as
   `ALLOWED_EMAIL_DOMAIN`.
5. Put the three env vars in `.env.local` and in Vercel.
6. Sign in once with a college Google account, then promote that profile
   to `admin`:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'you@college.edu';
   ```

7. Confirm a non-college Google account cannot obtain a session, and that
   a student JWT cannot `select` contact columns or `internal` events.
