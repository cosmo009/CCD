import Link from "next/link";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/tasks";
import {
  parseMonth,
  addMonths,
  monthGrid,
  keysBetween,
  monthLabel,
  dayLabel,
} from "@/lib/calendar";
import { eventTone, fmtClock, CATEGORY_LABEL } from "@/lib/events";

type EventRow = {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  category: string;
  is_cancelled: boolean;
};
type UndatedRow = {
  id: string;
  title: string;
  category: string;
  is_cancelled: boolean;
};
type TaskRow = { id: string; title: string; due_date: string; status: string };

type Seg = {
  key: string;
  kind: "event" | "task";
  title: string;
  href: string;
  tone: string;
  strike: boolean;
  time?: string;
  startCol: number;
  span: number;
  contLeft: boolean;
  contRight: boolean;
  lane: number;
};

const MAX_LANES = 4;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TASK_TONE = "border-dashed border-slate-400 bg-white text-slate-700";

function buildWeek(
  week: string[],
  events: EventRow[],
  tasks: TaskRow[],
  staff: boolean
) {
  const w0 = week[0];
  const w6 = week[6];
  const segs: Seg[] = [];

  for (const e of events) {
    if (e.start_date > w6 || e.end_date < w0) continue;
    const segStart = e.start_date > w0 ? e.start_date : w0;
    const segEnd = e.end_date < w6 ? e.end_date : w6;
    const startCol = week.indexOf(segStart);
    const endCol = week.indexOf(segEnd);
    segs.push({
      key: `e-${e.id}-${w0}`,
      kind: "event",
      title: e.title,
      href: staff ? `/events/${e.id}/edit` : "/events",
      tone: eventTone(e.category, e.is_cancelled),
      strike: e.is_cancelled,
      time:
        e.start_date === segStart && e.start_time
          ? fmtClock(e.start_time)
          : undefined,
      startCol,
      span: endCol - startCol + 1,
      contLeft: e.start_date < w0,
      contRight: e.end_date > w6,
      lane: 0,
    });
  }

  for (const t of tasks) {
    if (t.due_date < w0 || t.due_date > w6) continue;
    segs.push({
      key: `t-${t.id}`,
      kind: "task",
      title: t.title,
      href: staff ? `/tasks/${t.id}/edit` : "/tasks",
      tone: TASK_TONE,
      strike: t.status === "done",
      startCol: week.indexOf(t.due_date),
      span: 1,
      contLeft: false,
      contRight: false,
      lane: 0,
    });
  }

  segs.sort(
    (a, b) =>
      a.startCol - b.startCol ||
      b.span - a.span ||
      (a.kind === b.kind ? 0 : a.kind === "event" ? -1 : 1)
  );

  const laneEnds: number[] = [];
  for (const s of segs) {
    let lane = laneEnds.findIndex((end) => end < s.startCol);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = s.startCol + s.span - 1;
    s.lane = lane;
  }

  const hidden: number[] = [0, 0, 0, 0, 0, 0, 0];
  for (const s of segs) {
    if (s.lane >= MAX_LANES) {
      for (let c = s.startCol; c < s.startCol + s.span; c++) hidden[c]++;
    }
  }
  return { segs: segs.filter((s) => s.lane < MAX_LANES), hidden };
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const { m } = await searchParams;
  const supabase = await createClient();

  const today = todayIST();
  const { value, year, month } = parseMonth(m, today);
  const days = monthGrid(year, month);
  const firstKey = days[0];
  const lastKey = days[days.length - 1];

  const [auth, eventsRes, undatedRes, tasksRes] = await Promise.all([
    requireProfile(),
    supabase
      .from("events")
      .select("id, title, start_date, end_date, start_time, category, is_cancelled")
      .not("start_date", "is", null)
      .lte("start_date", lastKey)
      .gte("end_date", firstKey)
      .order("start_date", { ascending: true })
      .order("start_time", { ascending: true, nullsFirst: false }),
    supabase
      .from("events")
      .select("id, title, category, is_cancelled")
      .is("start_date", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, title, due_date, status")
      .gte("due_date", firstKey)
      .lte("due_date", lastKey)
      .order("due_date", { ascending: true }),
  ]);
  const { profile } = auth;
  const staff = isStaff(profile.role);

  const events = (eventsRes.data ?? []) as EventRow[];
  const undated = (undatedRes.data ?? []) as UndatedRow[];
  const tasks = (tasksRes.data ?? []) as TaskRow[];

  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  // Day-by-day list for phones.
  type AgendaItem = {
    id: string;
    title: string;
    href: string;
    tone: string;
    strike: boolean;
    time?: string;
    task?: boolean;
  };
  const byDay = new Map<string, AgendaItem[]>();
  const push = (key: string, item: AgendaItem) => {
    if (!key.startsWith(value)) return;
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  };
  for (const e of events) {
    for (const key of keysBetween(e.start_date, e.end_date)) {
      push(key, {
        id: `e-${e.id}`,
        title: e.title,
        href: staff ? `/events/${e.id}/edit` : "/events",
        tone: eventTone(e.category, e.is_cancelled),
        strike: e.is_cancelled,
        time:
          key === e.start_date && e.start_time ? fmtClock(e.start_time) : undefined,
      });
    }
  }
  for (const t of tasks) {
    push(t.due_date, {
      id: `t-${t.id}`,
      title: t.title,
      href: staff ? `/tasks/${t.id}/edit` : "/tasks",
      tone: TASK_TONE,
      strike: t.status === "done",
      task: true,
    });
  }
  const agendaDays = days.filter((k) => byDay.has(k));

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {monthLabel(value)}
          </h1>
          <div className="flex items-center gap-2">
            <Link href={`/calendar?m=${addMonths(value, -1)}`} className="btn btn-secondary">
              Prev
            </Link>
            <Link href="/calendar" className="btn btn-secondary">
              Today
            </Link>
            <Link href={`/calendar?m=${addMonths(value, 1)}`} className="btn btn-secondary">
              Next
            </Link>
            {staff && (
              <Link href="/events/new" className="btn btn-primary">
                New event
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-yellow-300" /> Online</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-red-300" /> Offline</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-blue-300" /> Training</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-slate-300" /> Cancelled</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded border border-dashed border-slate-500" /> Task due</span>
        </div>

        {/* Month grid with multi-day bars (tablet and larger) */}
        <div className="hidden overflow-hidden rounded-xl border bg-white sm:block">
          <div className="grid grid-cols-7 border-b bg-slate-50 text-center text-xs font-medium text-slate-500">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          {weeks.map((week) => {
            const { segs, hidden } = buildWeek(week, events, tasks, staff);
            return (
              <div key={week[0]} className="relative border-b last:border-b-0">
                <div className="absolute inset-0 grid grid-cols-7">
                  {week.map((key) => (
                    <div
                      key={key}
                      className={`border-r last:border-r-0 ${
                        key.startsWith(value) ? "bg-white" : "bg-slate-50"
                      }`}
                    />
                  ))}
                </div>

                <div
                  className="relative grid min-h-28 grid-cols-7 content-start gap-y-0.5 pb-2 pt-1"
                  style={{ gridAutoRows: "min-content" }}
                >
                  {week.map((key, i) => (
                    <div
                      key={key}
                      style={{ gridColumn: i + 1, gridRow: 1 }}
                      className="flex justify-end px-1.5 pb-0.5"
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                          key === today
                            ? "bg-indigo-600 font-medium text-white"
                            : key.startsWith(value)
                            ? "text-slate-700"
                            : "text-slate-400"
                        }`}
                      >
                        {Number(key.slice(8))}
                      </span>
                    </div>
                  ))}

                  {segs.map((s) => {
                    const label = `${
                      s.kind === "task" ? "Task: " : s.time ? `${s.time} ` : ""
                    }${s.title}`;
                    return (
                      <Link
                        key={s.key}
                        href={s.href}
                        title={label}
                        style={{
                          gridColumn: `${s.startCol + 1} / span ${s.span}`,
                          gridRow: s.lane + 2,
                        }}
                        className={`truncate border px-1.5 py-0.5 text-xs ${s.tone} ${
                          s.strike ? "line-through" : ""
                        } ${s.contLeft ? "rounded-l-none border-l-0" : "ml-1 rounded-l"} ${
                          s.contRight ? "rounded-r-none border-r-0" : "mr-1 rounded-r"
                        }`}
                      >
                        {label}
                      </Link>
                    );
                  })}

                  {hidden.map((n, i) =>
                    n > 0 ? (
                      <div
                        key={`more-${i}`}
                        style={{ gridColumn: i + 1, gridRow: MAX_LANES + 2 }}
                        className="px-2 text-xs text-slate-500"
                      >
                        +{n} more
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Day-by-day list (phones) */}
        <div className="space-y-3 sm:hidden">
          {agendaDays.length === 0 && (
            <p className="card text-sm text-slate-600">Nothing scheduled this month.</p>
          )}
          {agendaDays.map((key) => (
            <section key={key} className="card space-y-2">
              <h2 className={`text-sm font-semibold ${key === today ? "text-indigo-600" : ""}`}>
                {dayLabel(key)}
                {key === today ? " (today)" : ""}
              </h2>
              <div className="space-y-1">
                {(byDay.get(key) ?? []).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`block truncate rounded border px-2 py-1 text-xs ${item.tone} ${
                      item.strike ? "line-through" : ""
                    }`}
                  >
                    {item.task ? "Task: " : item.time ? `${item.time} ` : ""}
                    {item.title}
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>

        {undated.length > 0 && (
          <section className="card space-y-2">
            <h2 className="font-semibold">No date yet</h2>
            <div className="flex flex-wrap gap-2">
              {undated.map((e) => (
                <Link
                  key={e.id}
                  href={staff ? `/events/${e.id}/edit` : "/events"}
                  className={`rounded border px-2 py-1 text-xs ${eventTone(
                    e.category,
                    e.is_cancelled
                  )} ${e.is_cancelled ? "line-through" : ""}`}
                  title={CATEGORY_LABEL[e.category]}
                >
                  {e.title}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}