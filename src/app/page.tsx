import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role")
    .eq("id", user.id)
    .single();

  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <h1 className="text-2xl font-semibold">Signed in</h1>
      <p>Name: {profile?.full_name}</p>
      <p>Email: {profile?.email}</p>
      <p>Role: {profile?.role}</p>
      <form action="/auth/sign-out" method="post">
        <button className="rounded-lg border px-4 py-2">Sign out</button>
      </form>
    </main>
  );
}