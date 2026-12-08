"use client";

import { createClient } from "@/lib/supabase/client";

export default function GoogleButton({ domain }: { domain: string }) {
  async function signIn() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { hd: domain, prompt: "select_account" },
      },
    });
  }

  return (
    <button
      onClick={signIn}
      className="w-full rounded-lg bg-black px-4 py-3 text-white"
    >
      Continue with Google
    </button>
  );
}