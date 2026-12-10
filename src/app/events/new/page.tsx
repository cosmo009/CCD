import { redirect } from "next/navigation";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { createEvent } from "../actions";
import EventForm from "../event-form";

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, profile } = await requireProfile();
  if (!isStaff(profile.role)) redirect("/events");

  const { error } = await searchParams;
  const { data: companies } = await supabase
    .from("companies")
    .select("name")
    .order("name");

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <h1 className="text-2xl font-semibold tracking-tight">New event</h1>
        <EventForm
          action={createEvent}
          companies={companies ?? []}
          error={error}
          submitLabel="Create event"
        />
      </main>
    </>
  );
}