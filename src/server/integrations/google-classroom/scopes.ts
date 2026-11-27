export const CLASSROOM_PDF_SCOPES = [
  "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
] as const;

export const CLASSROOM_OPTIONAL_READ_SCOPES = [
  "https://www.googleapis.com/auth/classroom.announcements.readonly",
  CLASSROOM_PDF_SCOPES[0],
  "https://www.googleapis.com/auth/classroom.topics.readonly",
  CLASSROOM_PDF_SCOPES[1],
] as const;
