import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { todayIST } from "@/lib/tasks";
import {
  CATEGORY_LABEL,
  eventTone,
  eventAccent,
  whenLabel,
} from "@/lib/events";

type Contacts = {
  poc1_name: string | null;
  poc1_phone: string | null;
  poc1_email: string | null;
  poc2_name: string | null;
  poc2_phone: string | null;
  poc2_email: string | null;
};

type Row = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  visibility: string;
  category: string;
  is_cancelled: boolean;
  start_date: string | null;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  companies: { name: string } | null;
  event_contacts: Contacts | Contacts[] | null;
};

function EventCard({ e, staff }: { e: Row; staff: boolean }) {
  const c = Array.isArray(e.event_contacts)
    ? (e.event_contacts[0] ?? null)
    : e.event_contacts;
  const pocs = c
    ? [
        { label: "POC 1", name: c.poc1_name, phone: c.poc1_phone, email: c.poc1_email },
        { label: "POC 2", name: c.poc2_name, phone: c.poc2_phone, email: c.poc2_email },
      ].filter((p) => p.name || p.phone || p.email)
    : [];

  return (
    <li
      className={`card space-y-1.5 border-l-4 ${eventAccent(
        e.category,
        e.is_cancelled
      )}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className={`font-medium ${e.is_cancelled ? "line-through text-slate-500" : ""}`}>
          {e.title}
        </h3>
        <div className="flex gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 text-xs ${eventTone(
              e.category,
              e.is_cancelled
            )}`}
          >
            {e.is_cancelled ? "Cancelled" : CATEGORY_LABEL[e.category]}
          </span>
          <span className="rounded-full border px-2 py-0.5 text-xs text-slate-600">
            {e.visibility === "students" ? "Students" : "Internal"}
          </span>
        </div>
      </div>

      <p className="text-sm text-slate-600">{whenLabel(e)}</p>
      {e.companies?.name && (
        <p className="text-sm">Company: {e.companies.name}</p>
      )}
      {e.location && <p className="text-sm">Location: {e.location}</p>}
      {e.description && (
        <p className="whitespace-pre-line text-sm text-slate-700">
          {e.description}
        </p>
      )}

      {pocs.length > 0 && (
        <div className="space-y-0.5 pt-1 text-sm">
          {pocs.map((p) => (
            <p key={p.label} className="text-slate-700">
              <span className="font-medium">{p.label}:</span> {p.name}
              {p.phone && (
                <>
                  {" · "}
                  <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="underline">
                    {p.phone}
                  </a>
                </>
              )}
              {p.email && (
                <>
                  {" · "}
                  <a href={`mailto:${p.email}`} className="underline">
                    {p.email}
                  </a>
                </>
              )}
            </p>
          ))}
        </div>
      )}

      {staff && (
        <Link
          href={`/events/${e.id}/edit`}
          className="inline-block pt-1 text-sm text-indigo-600 underline"
        >
          Edit
        </Link>
      )}
    </li>
  );
}

function Section({
  title,
  rows,
  staff,
  empty,
}: {
  title: string;
  rows: Row[];
  staff: boolean;
  empty?: string;
}) {
  if (rows.length === 0 && !empty) return null;
  return (
    <section className="space-y-3">
      <h2 className="font-medium">{title}</h2>
      {rows.length === 0 && (
        <p className="text-sm text-slate-600">{empty}</p>
      )}
      <ul className="space-y-3">
        {rows.map((e) => (
          <EventCard key={e.id} e={e} staff={staff} />
        ))}
      </ul>
    </section>
  );
}

export default async function EventsPage() {
  const supabase = await createClient();
  const today = todayIST();

  const [{ profile }, { data }] = await Promise.all([
    requireProfile(),
    supabase
      .from("events")
      .select(
        "id, title, description, location, visibility, category, is_cancelled, start_date, end_date, start_time, end_time, companies(name), event_contacts(*)"
      )
      .order("start_date", { ascending: true, nullsFirst: false })
      .order("start_time", { ascending: true, nullsFirst: false }),
  ]);
  const staff = isStaff(profile.role);

  const rows = (data ?? []) as unknown as Row[];
  const dated = rows.filter((r) => r.start_date);
  const undated = rows.filter((r) => !r.start_date);
  const endOf = (r: Row) => r.end_date ?? (r.start_date as string);
  const upcoming = dated.filter((r) => endOf(r) >= today);
  const past = dated.filter((r) => endOf(r) < today).reverse();

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">Events</h1>
          {staff && (
            <Link href="/events/new" className="btn btn-primary">
              New event
            </Link>
          )}
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-yellow-300 bg-yellow-100 px-2 py-0.5 text-yellow-900">Online</span>
          <span className="rounded-full border border-red-300 bg-red-100 px-2 py-0.5 text-red-900">Offline</span>
          <span className="rounded-full border border-blue-300 bg-blue-100 px-2 py-0.5 text-blue-900">Training</span>
          <span className="rounded-full border border-slate-300 bg-slate-200 px-2 py-0.5 text-slate-600">Cancelled</span>
        </div>

        <Section title="Upcoming" rows={upcoming} staff={staff} empty="No upcoming events." />
        <Section title="No date yet" rows={undated} staff={staff} />
        <Section title="Past" rows={past} staff={staff} />
      </main>
    </>
  );
}