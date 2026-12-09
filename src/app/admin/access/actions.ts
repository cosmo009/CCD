"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";

const ROLES = ["admin", "department", "student"] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAGE = "/admin/access";

function done(kind: "ok" | "error", message: string): never {
  redirect(`${PAGE}?${kind}=${encodeURIComponent(message)}`);
}

export async function addAccess(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "admin") redirect("/");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roleRaw = String(formData.get("role") ?? "");
  const role = ROLES.find((r) => r === roleRaw);
  const note = String(formData.get("note") ?? "").trim();

  if (!EMAIL_RE.test(email)) done("error", "Enter a valid email address.");
  if (!role) done("error", "Choose a role.");

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (existing) {
    done(
      "error",
      "That person already has an account. Change their role in the Users list below."
    );
  }

  const { error } = await supabase
    .from("access_list")
    .insert({ email, role, note: note || null });
  if (error) {
    done(
      "error",
      error.code === "23505" ? "That email is already invited." : error.message
    );
  }

  revalidatePath(PAGE);
  done("ok", `${email} can now sign in as ${role}.`);
}

export async function removeAccess(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "admin") redirect("/");

  const email = String(formData.get("email") ?? "");
  if (!email) done("error", "Missing email.");

  const { error } = await supabase
    .from("access_list")
    .delete()
    .eq("email", email);
  if (error) done("error", error.message);

  revalidatePath(PAGE);
  done("ok", `Removed the invite for ${email}.`);
}

export async function setUserRole(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "admin") redirect("/");

  const id = String(formData.get("id") ?? "");
  const roleRaw = String(formData.get("role") ?? "");
  const role = ROLES.find((r) => r === roleRaw);

  if (!id || !role) done("error", "Invalid request.");
  if (id === profile.id && role !== "admin") {
    done("error", "You cannot remove your own admin role.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", id)
    .select("id");
  if (error) done("error", error.message);
  if (!data || data.length === 0) done("error", "No change was made.");

  revalidatePath(PAGE);
  done("ok", "Role updated.");
}