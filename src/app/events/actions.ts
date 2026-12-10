"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const CATEGORIES = ["online", "offline", "training"] as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const PHONE_RE = /^[0-9+()\-\s]{6,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

type Contacts = {
  poc1_name: string | null;
  poc1_phone: string | null;
  poc1_email: string | null;
  poc2_name: string | null;
  poc2_phone: string | null;
  poc2_email: string | null;
};

type ContactResult =
  | { ok: false; error: string }
  | { ok: true; name: string | null; phone: string | null; email: string | null };

function readContact(formData: FormData, n: 1 | 2): ContactResult {
  const name = text(formData, `poc${n}_name`);
  const phone = text(formData, `poc${n}_phone`);
  const email = text(formData, `poc${n}_email`);
  if (phone && !PHONE_RE.test(phone))
    return { ok: false, error: `POC ${n}: invalid phone number.` };
  if (email && !EMAIL_RE.test(email))
    return { ok: false, error: `POC ${n}: invalid email address.` };
  return { ok: true, name: name || null, phone: phone || null, email: email || null };
}

type Parsed =
  | { ok: false; error: string }
  | {
      ok: true;
      company: string;
      event: {
        title: string;
        description: string | null;
        location: string | null;
        visibility: "internal" | "students";
        category: (typeof CATEGORIES)[number];
        start_date: string | null;
        end_date: string | null;
        start_time: string | null;
        end_time: string | null;
      };
      contacts: Contacts;
    };

function bad(error: string): Parsed {
  return { ok: false, error };
}

function parse(formData: FormData): Parsed {
  const title = text(formData, "title");
  if (!title) return bad("Name is required.");

  const category =
    CATEGORIES.find((c) => c === text(formData, "category")) ?? "offline";
  const visibility =
    text(formData, "visibility") === "students" ? "students" : "internal";

  let start_date: string | null = null;
  let end_date: string | null = null;
  let start_time: string | null = null;
  let end_time: string | null = null;

  if (formData.get("no_date") !== "on") {
    const s = text(formData, "start_date");
    const e = text(formData, "end_date");
    if (!s) return bad('Choose a start date, or tick "No date yet".');
    if (!DATE_RE.test(s) || (e && !DATE_RE.test(e))) return bad("Invalid date.");
    start_date = s;
    end_date = e || s;
    if (end_date < start_date)
      return bad("The end date cannot be before the start date.");

    if (formData.get("no_time") !== "on") {
      const st = text(formData, "start_time");
      const et = text(formData, "end_time");
      if ((st && !TIME_RE.test(st)) || (et && !TIME_RE.test(et)))
        return bad("Invalid time.");
      if (et && !st) return bad("Add a start time too, or clear the end time.");
      if (st && et && end_date === start_date && et < st)
        return bad("The end time cannot be before the start time.");
      start_time = st || null;
      end_time = et || null;
    }
  }

  const c1 = readContact(formData, 1);
  if (!c1.ok) return bad(c1.error);
  const c2 = readContact(formData, 2);
  if (!c2.ok) return bad(c2.error);

  return {
    ok: true,
    company: text(formData, "company"),
    event: {
      title,
      description: text(formData, "description") || null,
      location: text(formData, "location") || null,
      visibility,
      category,
      start_date,
      end_date,
      start_time,
      end_time,
    },
    contacts: {
      poc1_name: c1.name,
      poc1_phone: c1.phone,
      poc1_email: c1.email,
      poc2_name: c2.name,
      poc2_phone: c2.phone,
      poc2_email: c2.email,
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

async function saveContacts(
  supabase: Supabase,
  eventId: string,
  contacts: Contacts
): Promise<string | undefined> {
  const hasAny = Object.values(contacts).some(Boolean);
  if (!hasAny) {
    const { error } = await supabase
      .from("event_contacts")
      .delete()
      .eq("event_id", eventId);
    return error?.message;
  }
  const { error } = await supabase
    .from("event_contacts")
    .upsert({ event_id: eventId, ...contacts }, { onConflict: "event_id" });
  return error?.message;
}

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

function refresh() {
  revalidatePath("/events");
  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function createEvent(formData: FormData) {
  const p = parse(formData);
  if (!p.ok) fail("/events/new", p.error);

  const supabase = await createClient();
  const company = await resolveCompanyId(supabase, p.company);
  if (company.error) fail("/events/new", company.error);

  const { data, error } = await supabase
    .from("events")
    .insert({ ...p.event, company_id: company.id })
    .select("id")
    .single();
  if (error || !data)
    fail("/events/new", error?.message ?? "Could not create the event.");

  const contactError = await saveContacts(supabase, data.id, p.contacts);
  if (contactError)
    fail(`/events/${data.id}/edit`, `Event saved, but contacts failed: ${contactError}`);

  refresh();
  redirect("/events");
}

export async function updateEvent(formData: FormData) {
  const id = text(formData, "id");
  if (!id) redirect("/events");
  const editPath = `/events/${id}/edit`;

  const p = parse(formData);
  if (!p.ok) fail(editPath, p.error);

  const supabase = await createClient();
  const company = await resolveCompanyId(supabase, p.company);
  if (company.error) fail(editPath, company.error);

  const { error } = await supabase
    .from("events")
    .update({ ...p.event, company_id: company.id })
    .eq("id", id);
  if (error) fail(editPath, error.message);

  const contactError = await saveContacts(supabase, id, p.contacts);
  if (contactError) fail(editPath, `Contacts failed: ${contactError}`);

  refresh();
  redirect("/events");
}

export async function setCancelled(formData: FormData) {
  const id = text(formData, "id");
  if (!id) redirect("/events");
  const cancel = text(formData, "cancelled") === "1";

  const supabase = await createClient();
  const { error } = await supabase
    .from("events")
    .update({
      is_cancelled: cancel,
      cancelled_at: cancel ? new Date().toISOString() : null,
    })
    .eq("id", id);
  if (error) fail(`/events/${id}/edit`, error.message);

  refresh();
  redirect(`/events/${id}/edit`);
}

export async function deleteEvent(formData: FormData) {
  const id = text(formData, "id");
  if (!id) redirect("/events");

  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) fail(`/events/${id}/edit`, error.message);

  refresh();
  redirect("/events");
}