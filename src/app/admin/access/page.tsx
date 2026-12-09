import { redirect } from "next/navigation";
import Nav from "@/components/nav";
import { requireProfile } from "@/lib/auth/session";
import { addAccess, removeAccess, setUserRole } from "./actions";

const input = "w-full rounded-lg border px-3 py-2";

export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "admin") redirect("/");

  const { data: invites } = await supabase
    .from("access_list")
    .select("email, role, note, created_at")
    .order("created_at", { ascending: false });
  const { data: users } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .order("full_name");

  const signedUp = new Set(
    (users ?? []).map((u) => String(u.email).toLowerCase())
  );

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Access</h1>
          <p className="text-sm text-slate-600">
            Invite people outside the college domain, and manage roles. Only
            admins can see this page.
          </p>
        </div>

        {ok && (
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
            {ok}
          </p>
        )}
        {error && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <section className="card space-y-4">
          <h2 className="font-semibold">Invite an email</h2>
          <form action={addAccess} className="grid gap-3 sm:grid-cols-6">
            <input
              type="email"
              name="email"
              required
              placeholder="name@example.com"
              className={`${input} sm:col-span-3`}
            />
            <select
              name="role"
              defaultValue="department"
              className={`${input} sm:col-span-2`}
            >
              <option value="admin">Admin</option>
              <option value="department">Department</option>
              <option value="student">Student</option>
            </select>
            <button className="btn btn-primary sm:col-span-1">Invite</button>
            <input
              name="note"
              placeholder="Note (optional), e.g. company HR contact"
              className={`${input} sm:col-span-6`}
            />
          </form>
          <p className="text-xs text-slate-500">
            They must sign in with Google using exactly this email. If the
            Google app is in Testing mode, also add the email under Test users
            in Google Cloud.
          </p>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Invited emails</h2>
          {(invites ?? []).length === 0 && (
            <p className="text-sm text-slate-600">No invites yet.</p>
          )}
          <ul className="divide-y">
            {(invites ?? []).map((i) => (
              <li
                key={i.email}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div>
                  <p className="font-medium">{i.email}</p>
                  <p className="text-sm text-slate-600">
                    <span className="capitalize">{i.role}</span>
                    {" · "}
                    {signedUp.has(String(i.email))
                      ? "Signed in"
                      : "Not signed in yet"}
                    {i.note ? ` · ${i.note}` : ""}
                  </p>
                </div>
                <form action={removeAccess}>
                  <input type="hidden" name="email" value={i.email} />
                  <button className="btn btn-danger">Remove invite</button>
                </form>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">
            Removing an invite does not delete an account that already signed
            in. Change that person&apos;s role below instead.
          </p>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Users</h2>
          <ul className="divide-y">
            {(users ?? []).map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div>
                  <p className="font-medium">{u.full_name || u.email}</p>
                  <p className="text-sm text-slate-600">{u.email}</p>
                </div>
                <form action={setUserRole} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={u.id} />
                  <select
                    name="role"
                    defaultValue={u.role}
                    className="rounded-lg border px-2 py-1.5 text-sm"
                  >
                    <option value="admin">Admin</option>
                    <option value="department">Department</option>
                    <option value="student">Student</option>
                  </select>
                  <button className="btn btn-secondary">Save</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}