import Link from "next/link";

export default function Nav({ name, role }: { name: string; role: string }) {
  return (
    <nav className="flex items-center justify-between border-b px-4 py-3">
      <div className="flex gap-4">
        <Link href="/">Home</Link>
        <Link href="/events">Events</Link>
        <Link href="/tasks">Tasks</Link>
      </div>
      <div className="flex items-center gap-3 text-sm">
        <span>
          {name} ({role})
        </span>
        <form action="/auth/sign-out" method="post">
          <button className="underline">Sign out</button>
        </form>
      </div>
    </nav>
  );
}