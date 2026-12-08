"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const IST_OFFSET = "+05:30";

type Supabase = Awaited<ReturnType<typeof createClient>>;

type ParsedEvent =
  | { ok: false; error: string }
  | {
      ok: true;
      company: string;
      value: {
        title: string;
        description: string | null;
        location: string | null;
        start_time: string;
        end_time: string;
        visibility: "internal" | "students";
      };
    };

function parseEvent(formData: FormData): ParsedEvent {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim();
  const start = String(formData.get("start_time") ?? "");
  const end = String(formData.get("end_time") ?? "");
  const visibility: "internal" | "students" =
    formData.get("visibility") === "students" ? "students" : "internal";

  if (!title) return { ok: false, error: "Title is required." };
  if (!start || !end)
    return { ok: false, error: "Start and end time are required." };

  const startDate = new Date(`${start}:00${IST_OFFSET}`);
  const endDate = new Date(`${end}:00${IST_OFFSET}`);
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()))
    return { ok: false, error: "Invalid date or time." };
  if (endDate < startDate)
    return { ok: false, error: "End time must not be before the start time." };

  return {
    ok: true,
    company,
    value: {
      title,
      description: description || null,
      location: location || null,
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      visibility,
    },
  };
}

async function resolveCompanyId(
  supabase: Supabase,
  name: string
): Promise<{ id: string | null; error?: string }> {
  if (!name) return { id: null };

  const { data: all, error: listError } = await supabase
    .from("companies")
    .select("id, name");
  if (listError) return { id: null, error: listError.message };

  const match = (all ?? []).find(
    (c) => c.name.trim().toLowerCase() === name.toLowerCase()
  );
  if (match) return { id: match.id as string };

  const { data: created, error } = await supabase
    .from("companies")
    .insert({ name })
    .select("id")
    .single();
  if (error) return { id: null, error: error.message };
  return { id: created.id as string };
}

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function createEvent(formData: FormData) {
  const parsed = parseEvent(formData);
  if (!parsed.ok) fail("/events/new", parsed.error);

  const supabase = await createClient();
  const company = await resolveCompanyId(supabase, parsed.company);
  if (company.error) fail("/events/new", company.error);

  const { error } = await supabase
    .from("events")
    .insert({ ...parsed.value, company_id: company.id });
  if (error) fail("/events/new", error.message);

  revalidatePath("/events");
  redirect("/events");
}

export async function updateEvent(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/events");
  const editPath = `/events/${id}/edit`;

  const parsed = parseEvent(formData);
  if (!parsed.ok) fail(editPath, parsed.error);

  const supabase = await createClient();
  const company = await resolveCompanyId(supabase, parsed.company);
  if (company.error) fail(editPath, company.error);

  const { error } = await supabase
    .from("events")
    .update({ ...parsed.value, company_id: company.id })
    .eq("id", id);
  if (error) fail(editPath, error.message);

  revalidatePath("/events");
  redirect("/events");
}

export async function deleteEvent(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/events");

  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) fail(`/events/${id}/edit`, error.message);

  revalidatePath("/events");
  redirect("/events");
}