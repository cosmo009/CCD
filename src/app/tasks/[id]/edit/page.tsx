import { notFound, redirect } from "next/navigation";
import Nav from "@/components/nav";
import { requireProfile, isStaff } from "@/lib/auth/session";
import { updateTask, deleteTask } from "../../actions";
import TaskForm from "../../task-form";
import DeleteButton from "./delete-button";

export default async function EditTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const { supabase, profile } = await requireProfile();
  if (!isStaff(profile.role)) redirect("/tasks");

  const { data: task } = await supabase
    .from("tasks")
    .select(
      "id, title, description, assigned_to, due_date, status, event_id, visibility"
    )
    .eq("id", id)
    .maybeSingle();
  if (!task) notFound();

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
      <main className="mx-auto max-w-2xl space-y-6 p-4">
        <h1 className="text-2xl font-semibold">Edit task</h1>
        <TaskForm
          action={updateTask}
          people={people ?? []}
          events={events ?? []}
          error={error}
          submitLabel="Save changes"
          task={task}
        />
        <form action={deleteTask}>
          <input type="hidden" name="id" value={task.id} />
          <DeleteButton />
        </form>
      </main>
    </>
  );
}