"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const STATUSES = ["todo", "in_progress", "done"] as const;
type Status = (typeof STATUSES)[number];

type ParsedTask =
  | { ok: false; error: string }
  | {
      ok: true;
      value: {
        title: string;
        description: string | null;
        assigned_to: string | null;
        due_date: string | null;
        status: Status;
        event_id: string | null;
        visibility: "internal" | "students";
      };
    };

function parseTask(formData: FormData): ParsedTask {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const assigned = String(formData.get("assigned_to") ?? "");
  const due = String(formData.get("due_date") ?? "");
  const eventId = String(formData.get("event_id") ?? "");
  const statusRaw = String(formData.get("status") ?? "todo");
  const status: Status = STATUSES.find((s) => s === statusRaw) ?? "todo";
  const visibility: "internal" | "students" =
    formData.get("visibility") === "students" ? "students" : "internal";

  if (!title) return { ok: false, error: "Title is required." };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due))
    return { ok: false, error: "Invalid due date." };

  return {
    ok: true,
    value: {
      title,
      description: description || null,
      assigned_to: assigned || null,
      due_date: due || null,
      status,
      event_id: eventId || null,
      visibility,
    },
  };
}

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function createTask(formData: FormData) {
  const parsed = parseTask(formData);
  if (!parsed.ok) fail("/tasks/new", parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert(parsed.value);
  if (error) fail("/tasks/new", error.message);

  revalidatePath("/tasks");
  redirect("/tasks");
}

export async function updateTask(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/tasks");
  const editPath = `/tasks/${id}/edit`;

  const parsed = parseTask(formData);
  if (!parsed.ok) fail(editPath, parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update(parsed.value)
    .eq("id", id);
  if (error) fail(editPath, error.message);

  revalidatePath("/tasks");
  redirect("/tasks");
}

export async function deleteTask(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/tasks");

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) fail(`/tasks/${id}/edit`, error.message);

  revalidatePath("/tasks");
  redirect("/tasks");
}

export async function setTaskStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const statusRaw = String(formData.get("status") ?? "");
  const status = STATUSES.find((s) => s === statusRaw);
  if (!id || !status) return;

  const supabase = await createClient();
  await supabase.from("tasks").update({ status }).eq("id", id);
  revalidatePath("/tasks");
}