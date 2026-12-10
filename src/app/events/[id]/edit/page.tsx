import { notFound, redirect } from "next/navigation";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { updateEvent, deleteEvent, setCancelled } from "../../actions";
import EventForm from "../../event-form";
import DeleteButton from "./delete-button";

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

export default async function EditEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const { supabase, profile } = await requireProfile();
  if (!isStaff(profile.role)) redirect("/events");

  const { data } = await supabase
    .from("events")
    .select(
      "id, title, description, location, visibility, category, is_cancelled, start_date, end_date, start_time, end_time, companies(name), event_contacts(*)"
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const e = data as unknown as Row;
  const contacts = Array.isArray(e.event_contacts)
    ? (e.event_contacts[0] ?? null)
    : e.event_contacts;

  const { data: companies } = await supabase
    .from("companies")
    .select("name")
    .order("name");

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-semibold tracking-tight">Edit event</h1>

        <EventForm
          action={updateEvent}
          companies={companies ?? []}
          error={error}
          submitLabel="Save changes"
          event={{
            id: e.id,
            title: e.title,
            description: e.description,
            location: e.location,
            visibility: e.visibility,
            category: e.category,
            start_date: e.start_date,
            end_date: e.end_date,
            start_time: e.start_time,
            end_time: e.end_time,
            companyName: e.companies?.name ?? "",
            contacts,
          }}
        />

        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">
              {e.is_cancelled ? "This event is cancelled" : "Cancel this event"}
            </p>
            <p className="text-sm text-slate-600">
              {e.is_cancelled
                ? "It shows in grey. Restore it to bring its colour back."
                : "It turns grey but is kept, so you can restore it later."}
            </p>
          </div>
          <form action={setCancelled}>
            <input type="hidden" name="id" value={e.id} />
            <input
              type="hidden"
              name="cancelled"
              value={e.is_cancelled ? "0" : "1"}
            />
            <button className="btn btn-secondary">
              {e.is_cancelled ? "Restore event" : "Cancel event"}
            </button>
          </form>
        </div>

        <form action={deleteEvent}>
          <input type="hidden" name="id" value={e.id} />
          <DeleteButton />
        </form>
      </main>
    </>
  );
}