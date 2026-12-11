import { redirect } from "next/navigation";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { createTask } from "../actions";
import TaskForm from "../task-form";

export default async function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, profile } = await requireProfile();
  if (!isStaff(profile.role)) redirect("/tasks");

  const { error } = await searchParams;

  const { data: people } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("role", ["admin", "department"])
    .order("full_name");
  const { data: events } = await supabase
    .from("events")
    .select("id, title, start_date")
    .order("start_date", { ascending: false, nullsFirst: false })
    .limit(100);

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        <h1 className="text-2xl font-semibold">New task</h1>
        <TaskForm
          action={createTask}
          people={people ?? []}
          events={events ?? []}
          error={error}
          submitLabel="Create task"
        />
      </main>
    </>
  );
}