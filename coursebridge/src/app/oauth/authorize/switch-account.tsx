"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/client";

/** Ends only the Simulated Microsoft Teams browser session, then returns to sign-in with the same pending authorization. */
export function SwitchAccount({ next, label = "Switch account", create = false }: { next: string; label?: string; create?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn-link" disabled={busy} onClick={async () => {
      setBusy(true);
      await api("POST", "/api/auth/logout");
      router.push(`${create ? "/register" : "/login"}?next=${encodeURIComponent(next)}`);
      router.refresh();
    }}>{busy ? "Signing out…" : label}</button>
  );
}
