import { isObject } from "@/features/personal-tasks/contract";

export type GoogleMaterial = { key: string; courseId: string; title: string; url: string | null; state: "permission_required" | "unsupported" };
export type GoogleMaterialKind = "assignment" | "material" | "announcement";
export type GoogleDiscovery = { materials: GoogleMaterial[]; scopes: string[]; completed: { courseId: string; kind: GoogleMaterialKind }[] };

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
    return [{ key: `${kind}:${value.id}:${index}`, courseId, title: "Classroom attachment", url: approvedUrl(value.alternateLink), state: "unsupported" } satisfies GoogleMaterial];
  });
}
