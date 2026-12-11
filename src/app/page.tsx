import Link from "next/link";
import Nav from "@/components/nav";
import { createClient } from "@/lib/supabase/server";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { whenLabel } from "@/lib/events";
import { todayIST, formatDue } from "@/lib/tasks";
import Brand from "@/components/brand";
import Image from "next/image";

export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ? <Dashboard /> : <Landing />;
}

function Landing() {
  const domain = process.env.ALLOWED_EMAIL_DOMAIN ?? "";
  const features = [
    {
      title: "Shared schedule",
      text: "Every company visit, test and interview in one place, with times everyone agrees on.",
    },
    {
      title: "Clear task ownership",
      text: "Assign work to committee members, set due dates and track what is done and what is overdue.",
    },
    {
      title: "Role-based access",
      text: "Committee members see everything. Students only see what the cell chooses to share.",
    },
  ];

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Brand />
        <Link href="/login" className="btn btn-primary">
          Sign in
        </Link>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="py-16 text-center sm:py-24">
          <Image
            src="/spit-logo.png"
            alt="Sardar Patel Institute of Technology logo"
            width={96}
            height={96}
            className="mx-auto mb-4"
            priority
          />
          <p className="mb-4 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            Training &amp; Placement Cell
          </p>
          <h1 className="mx-auto max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
            One place for every drive, deadline and task.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            Coordinate with companies, share the schedule and assign work
            across the committee, without chasing people over calls and
            messages.
          </p>
          <div className="mt-8">
            <Link href="/login" className="btn btn-primary px-6 py-3">
              Sign in with Google
            </Link>
          </div>
        </section>

        <section className="grid gap-4 pb-16 sm:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card">
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t py-6 text-center text-sm text-slate-500">
        Access is limited to @{domain} accounts and members invited by an
        admin.
      </footer>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "alert";
}) {
  return (
    <div className="card">
      <p className="text-sm text-slate-600">{label}</p>
      <p
        className={`mt-1 text-3xl font-semibold ${
          tone === "alert" && value > 0 ? "text-red-600" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

async function Dashboard() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub ?? "";
  const today = todayIST();

  const [{ profile }, eventsRes, tasksRes, overdueRes] = await Promise.all([
    requireProfile(),
      supabase
      .from("events")
      .select(
        "id, title, start_date, end_date, start_time, end_time, location",
        { count: "exact" }
      )
      .gte("end_date", today)
      .eq("is_cancelled", false)
      .order("start_date", { ascending: true })
      .order("start_time", { ascending: true, nullsFirst: false })
      .limit(5),
    supabase
      .from("tasks")
      .select("id, title, due_date, status", { count: "exact" })
      .eq("assigned_to", userId)
      .neq("status", "done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(5),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("assigned_to", userId)
      .neq("status", "done")
      .lt("due_date", today),
  ]);
  const staff = isStaff(profile.role);
  const events = eventsRes.data ?? [];
  const tasks = tasksRes.data ?? [];

  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date())
  );
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = profile.full_name.split(" ")[0] || "there";

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {greeting}, {firstName}
            </h1>
            <p className="text-sm text-slate-600">
              Here is what is coming up.
            </p>
          </div>
          {staff && (
            <div className="flex gap-2">
              <Link href="/events/new" className="btn btn-primary">
                New event
              </Link>
              <Link href="/tasks/new" className="btn btn-secondary">
                New task
              </Link>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Upcoming events" value={eventsRes.count ?? 0} />
          <Stat label="My open tasks" value={tasksRes.count ?? 0} />
          <Stat
            label="My overdue tasks"
            value={overdueRes.count ?? 0}
            tone="alert"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Next events</h2>
              <Link href="/events" className="text-sm text-indigo-600 underline">
                View all
              </Link>
            </div>
            {events.length === 0 && (
              <p className="text-sm text-slate-600">No upcoming events.</p>
            )}
            <ul className="divide-y">
              {events.map((e) => (
                <li key={e.id} className="py-2">
                  <p className="font-medium">{e.title}</p>
                  <p className="text-sm text-slate-600">
                    {whenLabel(e)}
                  </p>
                  {e.location && (
                    <p className="text-sm text-slate-500">{e.location}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">My tasks</h2>
              <Link
                href="/tasks?view=mine"
                className="text-sm text-indigo-600 underline"
              >
                View all
              </Link>
            </div>
            {tasks.length === 0 && (
              <p className="text-sm text-slate-600">
                Nothing assigned to you right now.
              </p>
            )}
            <ul className="divide-y">
              {tasks.map((t) => {
                const overdue = !!t.due_date && t.due_date < today;
                return (
                  <li key={t.id} className="py-2">
                    <p className="font-medium">{t.title}</p>
                    {t.due_date && (
                      <p
                        className={`text-sm ${
                          overdue ? "text-red-600" : "text-slate-600"
                        }`}
                      >
                        Due {formatDue(t.due_date)}
                        {overdue ? " (overdue)" : ""}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}