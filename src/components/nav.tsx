import Brand from "./brand";
import NavLinks from "./nav-links";

export default function Nav({ name, role }: { name: string; role: string }) {
  const initial = name?.trim()?.[0]?.toUpperCase() ?? "?";

  return (
    <header className="sticky top-0 z-10 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
        <Brand />
        <div className="flex-1 overflow-x-auto">
          <NavLinks isAdmin={role === "admin"} />
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right text-xs sm:block">
            <div className="font-medium">{name}</div>
            <div className="capitalize text-slate-500">{role}</div>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-medium text-white">
            {initial}
          </div>
          <form action="/auth/sign-out" method="post">
            <button className="btn btn-secondary">Sign out</button>
          </form>
        </div>
      </div>
    </header>
  );
}