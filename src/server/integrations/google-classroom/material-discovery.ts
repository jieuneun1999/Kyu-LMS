import { isObject } from "@/features/personal-tasks/contract";

export type GoogleMaterial = { key: string; courseId: string; title: string; url: string | null; state: "permission_required" | "unsupported" };
export type GoogleMaterialKind = "assignment" | "material" | "announcement";
export type GoogleDiscovery = { materials: GoogleMaterial[]; scopes: string[]; completed: { courseId: string; kind: GoogleMaterialKind }[] };

export type GoogleNormalizedAttachmentKind = "drive_file" | "youtube" | "link" | "form" | "unknown";
export type GoogleNormalizedAttachment = {
  kind: GoogleNormalizedAttachmentKind;
  externalId?: string;
  title: string;
  url: string | null;
  mimeType?: string | null;
  thumbnailUrl?: string | null;
};

export const classroomPdfPosts = {
  material: { endpoint: "courseWorkMaterials", field: "courseWorkMaterial", states: "courseWorkMaterialStates" },
  assignment: { endpoint: "courseWork", field: "courseWork", states: "courseWorkStates" },
} as const;
export type ClassroomPdfPostKind = keyof typeof classroomPdfPosts;

function approvedUrl(input: unknown) {
  if (typeof input !== "string" || input.length > 4096) return null;
  try {
    const url = new URL(input);
    if (!["https://drive.google.com", "https://docs.google.com", "https://classroom.google.com"].includes(url.origin) || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

function httpsUrl(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 4096) return null;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

function attachmentTitle(input: unknown, fallback: string): string {
  if (typeof input !== "string") return fallback;
  const trimmed = input.trim();
  return trimmed ? trimmed.slice(0, 300) : fallback;
}

export function normalizeGoogleAttachments(value: unknown, courseId: string): GoogleNormalizedAttachment[] {
  if (!isObject(value) || value.state !== "PUBLISHED" || value.courseId !== courseId ||
      typeof value.id !== "string" || !/^[A-Za-z0-9_-]{1,256}$/.test(value.id) || !Array.isArray(value.materials)) return [];
  return value.materials.slice(0, 20).flatMap<GoogleNormalizedAttachment>((material: unknown) => {
    if (!isObject(material)) return [];
    const drive = isObject(material.driveFile) && isObject(material.driveFile.driveFile) ? material.driveFile.driveFile : null;
    if (drive && typeof drive.id === "string" && /^[A-Za-z0-9_-]{1,256}$/.test(drive.id)) {
      const thumb = httpsUrl(drive.thumbnailUrl);
      return [{
        kind: "drive_file",
        externalId: drive.id,
        title: attachmentTitle(drive.title, "Google Drive file"),
        url: httpsUrl(drive.alternateLink),
        ...(thumb ? { thumbnailUrl: thumb } : {}),
      }];
    }
    const yt = isObject(material.youtubeVideo) ? material.youtubeVideo : null;
    if (yt) {
      const thumb = httpsUrl(yt.thumbnailUrl);
      const ytId = typeof yt.id === "string" && /^[A-Za-z0-9_-]{1,256}$/.test(yt.id) ? yt.id : undefined;
      return [{
        kind: "youtube",
        ...(ytId ? { externalId: ytId } : {}),
        title: attachmentTitle(yt.title, "YouTube video"),
        url: httpsUrl(yt.alternateLink),
        ...(thumb ? { thumbnailUrl: thumb } : {}),
      }];
    }
    const lnk = isObject(material.link) ? material.link : null;
    if (lnk) {
      const url = httpsUrl(lnk.url);
      const thumb = httpsUrl(lnk.thumbnailUrl);
      return [{
        kind: "link",
        title: attachmentTitle(lnk.title, url ? url.slice(0, 300) : "Link attachment"),
        url,
        ...(thumb ? { thumbnailUrl: thumb } : {}),
      }];
    }
    const form = isObject(material.form) ? material.form : null;
    if (form) {
      const thumb = httpsUrl(form.thumbnailUrl);
      return [{
        kind: "form",
        title: attachmentTitle(form.title, "Google Form"),
        url: httpsUrl(form.formUrl),
        ...(thumb ? { thumbnailUrl: thumb } : {}),
      }];
    }
    return [{
      kind: "unknown",
      title: "Classroom attachment",
      url: httpsUrl(value.alternateLink),
    }];
  });
}

export function googleAttachments(value: unknown, courseId: string, kind: GoogleMaterialKind): GoogleMaterial[] {
  if (!isObject(value) || value.state !== "PUBLISHED" || value.courseId !== courseId ||
      typeof value.id !== "string" || !/^[A-Za-z0-9_-]{1,256}$/.test(value.id) || !Array.isArray(value.materials)) return [];
  return value.materials.slice(0, 20).flatMap<GoogleMaterial>((material: unknown, index) => {
    if (!isObject(material)) return [];
    const drive = isObject(material.driveFile) && isObject(material.driveFile.driveFile) ? material.driveFile.driveFile : null;
    if (drive && typeof drive.id === "string" && /^[A-Za-z0-9_-]{1,256}$/.test(drive.id)) {
      return [{ key: `${kind}:${value.id}:${drive.id}`, courseId, title: typeof drive.title === "string" ? drive.title.slice(0, 300) : "Google Drive file",
        url: approvedUrl(drive.alternateLink), state: "permission_required" } satisfies GoogleMaterial];
    }
    const named = [material.link, material.form, material.youtubeVideo].find(isObject);
    return [{ key: `${kind}:${value.id}:${index}`, courseId, title: attachmentTitle(named?.title, "Classroom attachment"),
      url: approvedUrl(value.alternateLink), state: "unsupported" } satisfies GoogleMaterial];
  });
}
