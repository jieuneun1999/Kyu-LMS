import Link from "next/link";
import type { AnnouncementAccess } from "@/features/updates/announcements";

export function AnnouncementAccessNotice({ access }: { access: AnnouncementAccess }) {
  if (access === "available") return null;
  return (
    <p role="status" className="rounded-xl border border-warning-border bg-warning-bg px-3.5 py-2.5 text-xs leading-relaxed text-textPrimary">
      {access === "permission" ? (
        <>
          Kyu needs your permission to show Google Classroom announcements.{" "}
          <Link href="/settings?tab=account-connections" className="font-semibold text-link underline">Open Settings</Link>
          {" "}and choose Allow more class content.
        </>
      ) : "Some announcements could not be read. Kyu will try again on the next sync."}
    </p>
  );
}
