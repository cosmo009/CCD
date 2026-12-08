import GoogleButton from "./google-button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const domain = process.env.ALLOWED_EMAIL_DOMAIN ?? "";

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">CCD Training &amp; Placement</h1>
      <p className="text-sm text-gray-600">
        Sign in with your @{domain} Google account.
      </p>
      {error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-700">
          Sign-in failed. Make sure you use your @{domain} account.
        </p>
      )}
      <GoogleButton domain={domain} />
    </main>
  );
}