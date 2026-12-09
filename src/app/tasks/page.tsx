import Link from "next/link";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { STATUS_LABEL, todayIST, formatDue } from "@/lib/tasks";
import { setTaskStatus } from "./actions";

type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  due_date: string | null;
  status: "todo" | "in_progress" | "done";
  event_id: string | null;
  visibility: string;
};

function StatusButton({
  id,
  status,
  label,
}: {
  id: string;
  status: string;
  label: string;
}) {
  return (
    <form action={setTaskStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className="rounded border px-2 py-1 text-xs">{label}</button>
    </form>
  );
}

function TaskCard({
  t,
  staff,
  today,
  names,
  eventTitles,
}: {
  t: TaskRow;
  staff: boolean;
  today: string;
  names: Map<string, string>;
  eventTitles: Map<string, string>;
}) {
  const overdue = !!t.due_date && t.due_date < today && t.status !== "done";
  const assignee = t.assigned_to ? names.get(t.assigned_to) : null;
  const eventTitle = t.event_id ? eventTitles.get(t.event_id) : null;

  return (
    <li className="card space-y-1">
      <div className="flex items-start justify-between gap-3">
        <h3 className={t.status === "done" ? "font-medium line-through" : "font-medium"}>
          {t.title}
        </h3>
        <span className="shrink-0 rounded-full border px-2 py-0.5 text-xs">
          {STATUS_LABEL[t.status]}
        </span>
      </div>
      {t.due_date && (
        <p className={overdue ? "text-sm text-red-700" : "text-sm text-gray-600"}>
          Due {formatDue(t.due_date)}
          {overdue ? " (overdue)" : ""}
        </p>
      )}
      <p className="text-sm">Assigned to: {assignee ?? "Unassigned"}</p>
      {eventTitle && <p className="text-sm">Event: {eventTitle}</p>}
      {t.description && (
        <p className="whitespace-pre-line text-sm text-gray-700">
          {t.description}
        </p>
      )}
      {staff && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {t.status === "todo" && (
            <StatusButton id={t.id} status="in_progress" label="Start" />
          )}
          {t.status !== "done" && (
            <StatusButton id={t.id} status="done" label="Done" />
          )}
          {t.status === "done" && (
            <StatusButton id={t.id} status="todo" label="Reopen" />
          )}
          <Link href={`/tasks/${t.id}/edit`} className="text-sm underline">
            Edit
          </Link>
        </div>
      )}
    </li>
  );
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const mine = view === "mine";

  const { supabase, profile } = await requireProfile();
  const staff = isStaff(profile.role);

  const base = supabase
    .from("tasks")
    .select(
      "id, title, description, assigned_to, due_date, status, event_id, visibility"
    )
    .order("due_date", { ascending: true, nullsFirst: false });

  const [tasksRes, peopleRes, eventsRes] = await Promise.all([
    mine ? base.eq("assigned_to", profile.id) : base,
    supabase.from("profiles").select("id, full_name"),
    supabase.from("events").select("id, title"),
  ]);
  const tasks = (tasksRes.data ?? []) as TaskRow[];
  const people = peopleRes.data;
  const events = eventsRes.data;


  const names = new Map<string, string>(
    (people ?? []).map((p) => [p.id as string, p.full_name as string])
  );
  const eventTitles = new Map<string, string>(
    (events ?? []).map((e) => [e.id as string, e.title as string])
  );

  const today = todayIST();
  const open = tasks.filter((t) => t.status !== "done");
  const done = tasks.filter((t) => t.status === "done");

  const tab = (active: boolean) =>
    active ? "font-medium underline" : "text-gray-600";

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-2xl space-y-6 p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Tasks</h1>
          {staff && (
            <Link
              href="/tasks/new"
              className="btn btn-primary"
            >
              New task
            </Link>
          )}
        </div>

        <div className="flex gap-4 text-sm">
          <Link href="/tasks" className={tab(!mine)}>
            All tasks
          </Link>
          <Link href="/tasks?view=mine" className={tab(mine)}>
            My tasks
          </Link>
        </div>

        <section className="space-y-3">
          <h2 className="font-medium">Open</h2>
          {open.length === 0 && (
            <p className="text-sm text-gray-600">No open tasks.</p>
          )}
          <ul className="space-y-3">
            {open.map((t) => (
              <TaskCard
                key={t.id}
                t={t}
                staff={staff}
                today={today}
                names={names}
                eventTitles={eventTitles}
              />
            ))}
          </ul>
        </section>

        {done.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-medium">Done</h2>
            <ul className="space-y-3">
              {done.map((t) => (
                <TaskCard
                  key={t.id}
                  t={t}
                  staff={staff}
                  today={today}
                  names={names}
                  eventTitles={eventTitles}
                />
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}