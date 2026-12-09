import Link from "next/link";
import GoogleButton from "./google-button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const domain = process.env.ALLOWED_EMAIL_DOMAIN ?? "";

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm space-y-5 p-6">
        <div className="space-y-1 text-center">
          <p className="font-semibold tracking-tight">
            CCD <span className="text-indigo-600">T&amp;P</span>
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="text-sm text-slate-600">
            Use your @{domain} account, or the email an admin invited.
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            Sign-in failed. This account does not have access. Ask an admin to
            invite your email.
          </p>
        )}

        <GoogleButton />

        <p className="text-center text-sm">
          <Link href="/" className="text-slate-500 underline">
            Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}