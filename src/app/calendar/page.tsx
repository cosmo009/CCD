import Link from "next/link";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { todayIST } from "@/lib/tasks";
import {
  parseMonth,
  addMonths,
  monthGrid,
  keysBetween,
  istDateKey,
  timeFmt,
  monthLabel,
  dayLabel,
} from "@/lib/calendar";

type Item = {
  id: string;
  kind: "event" | "task";
  title: string;
  href: string;
  time?: string;
  done?: boolean;
};

type EventRow = {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
};

type TaskRow = {
  id: string;
  title: string;
  due_date: string;
  status: string;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Chip({ item }: { item: Item }) {
  const tone =
    item.kind === "event"
      ? "bg-indigo-50 text-indigo-800"
      : "bg-amber-50 text-amber-800";
  const label = `${
    item.kind === "task" ? "Task: " : item.time ? `${item.time} ` : ""
  }${item.title}`;
  return (
    <Link
      href={item.href}
      title={label}
      className={`block truncate rounded px-1.5 py-0.5 text-xs ${tone} ${
        item.done ? "line-through opacity-60" : ""
      }`}
    >
      {label}
    </Link>
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const { m } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const staff = isStaff(profile.role);

  const today = todayIST();
  const { value, year, month } = parseMonth(m, today);
  const days = monthGrid(year, month);
  const firstKey = days[0];
  const lastKey = days[days.length - 1];

  const gridStartIso = new Date(`${firstKey}T00:00:00+05:30`).toISOString();
  const gridEndIso = new Date(
    new Date(`${lastKey}T00:00:00+05:30`).getTime() + 86_400_000
  ).toISOString();

  const [eventsRes, tasksRes] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, start_time, end_time")
      .lt("start_time", gridEndIso)
      .gte("end_time", gridStartIso)
      .order("start_time", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, title, due_date, status")
      .gte("due_date", firstKey)
      .lte("due_date", lastKey)
      .order("due_date", { ascending: true }),
  ]);

  const events = (eventsRes.data ?? []) as EventRow[];
  const tasks = (tasksRes.data ?? []) as TaskRow[];

  const inGrid = new Set(days);
  const byDay = new Map<string, Item[]>();
  const add = (key: string, item: Item) => {
    if (!inGrid.has(key)) return;
    const list = byDay.get(key) ?? [];
    list.push(item);
    byDay.set(key, list);
  };

  for (const e of events) {
    const start = new Date(e.start_time).getTime();
    const end = new Date(e.end_time).getTime();
    const startKey = istDateKey(e.start_time);
    // An event ending exactly at midnight belongs to the previous day.
    const endKey = istDateKey(
      new Date(Math.max(end - 60_000, start)).toISOString()
    );
    keysBetween(startKey, endKey).forEach((key) =>
      add(key, {
        id: e.id,
        kind: "event",
        title: e.title,
        href: staff ? `/events/${e.id}/edit` : "/events",
        time: key === startKey ? timeFmt.format(new Date(start)) : undefined,
      })
    );
  }

  for (const t of tasks) {
    add(t.due_date, {
      id: t.id,
      kind: "task",
      title: t.title,
      href: staff ? `/tasks/${t.id}/edit` : "/tasks",
      done: t.status === "done",
    });
  }

  const agendaDays = days.filter(
    (key) => key.startsWith(value) && (byDay.get(key)?.length ?? 0) > 0
  );

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {monthLabel(value)}
          </h1>
          <div className="flex items-center gap-2">
            <Link
              href={`/calendar?m=${addMonths(value, -1)}`}
              className="btn btn-secondary"
            >
              Prev
            </Link>
            <Link href="/calendar" className="btn btn-secondary">
              Today
            </Link>
            <Link
              href={`/calendar?m=${addMonths(value, 1)}`}
              className="btn btn-secondary"
            >
              Next
            </Link>
          </div>
        </div>

        <div className="flex gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-indigo-200" /> Events
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-amber-200" /> Task due dates
          </span>
        </div>

        {/* Month grid (tablet and larger) */}
        <div className="hidden overflow-hidden rounded-xl border bg-white sm:block">
          <div className="grid grid-cols-7 border-b bg-slate-50 text-center text-xs font-medium text-slate-500">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((key) => {
              const items = byDay.get(key) ?? [];
              const inMonth = key.startsWith(value);
              const isToday = key === today;
              return (
                <div
                  key={key}
                  className={`min-h-28 border-b border-r p-1.5 ${
                    inMonth ? "bg-white" : "bg-slate-50"
                  }`}
                >
                  <div className="mb-1 flex justify-end">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                        isToday
                          ? "bg-indigo-600 font-medium text-white"
                          : inMonth
                          ? "text-slate-700"
                          : "text-slate-400"
                      }`}
                    >
                      {Number(key.slice(8))}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {items.slice(0, 3).map((item) => (
                      <Chip key={`${item.kind}-${item.id}`} item={item} />
                    ))}
                    {items.length > 3 && (
                      <p className="px-1 text-xs text-slate-500">
                        +{items.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Day-by-day list (phones) */}
        <div className="space-y-3 sm:hidden">
          {agendaDays.length === 0 && (
            <p className="card text-sm text-slate-600">
              Nothing scheduled this month.
            </p>
          )}
          {agendaDays.map((key) => (
            <section key={key} className="card space-y-2">
              <h2
                className={`text-sm font-semibold ${
                  key === today ? "text-indigo-600" : ""
                }`}
              >
                {dayLabel(key)}
                {key === today ? " (today)" : ""}
              </h2>
              <div className="space-y-1">
                {(byDay.get(key) ?? []).map((item) => (
                  <Chip key={`${item.kind}-${item.id}`} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}