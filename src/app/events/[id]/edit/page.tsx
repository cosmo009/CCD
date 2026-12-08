import { notFound, redirect } from "next/navigation";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { updateEvent, deleteEvent } from "../../actions";
import EventForm from "../../event-form";
import DeleteButton from "./delete-button";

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
      "id, title, description, start_time, end_time, location, visibility, companies(name)"
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const event = data as unknown as {
    id: string;
    title: string;
    description: string | null;
    start_time: string;
    end_time: string;
    location: string | null;
    visibility: string;
    companies: { name: string } | null;
  };

  const { data: companies } = await supabase
    .from("companies")
    .select("name")
    .order("name");

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-2xl space-y-6 p-4">
        <h1 className="text-2xl font-semibold">Edit event</h1>
        <EventForm
          action={updateEvent}
          companies={companies ?? []}
          error={error}
          submitLabel="Save changes"
          event={{ ...event, companyName: event.companies?.name ?? "" }}
        />
        <form action={deleteEvent}>
          <input type="hidden" name="id" value={event.id} />
          <DeleteButton />
        </form>
      </main>
    </>
  );
}