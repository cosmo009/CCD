"use client";

import { createClient } from "@/lib/supabase/client";

export default function GoogleButton() {
  async function signIn() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: "select_account" },
      },
    });
  }

  return (
    <button onClick={signIn} className="btn btn-primary w-full py-3">
      Continue with Google
    </button>
  );
}