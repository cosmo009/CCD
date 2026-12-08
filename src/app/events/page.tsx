import Link from "next/link";
import Nav from "@/components/nav";
import { requireProfile } from "@/lib/auth/session";

export default async function Home() {
  const { profile } = await requireProfile();

  return (
    <>
      <Nav name={profile.full_name} role={profile.role} />
      <main className="mx-auto max-w-2xl space-y-3 p-4">
        <h1 className="text-2xl font-semibold">
          Welcome, {profile.full_name}
        </h1>
        <p>
          <Link href="/events" className="underline">
            Go to events
          </Link>
        </p>
      </main>
    </>
  );
}