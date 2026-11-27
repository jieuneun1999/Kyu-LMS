import {
  PERSONAL_ATTACHMENT_MAX_BYTES,
  PERSONAL_ATTACHMENT_MIME_TYPES,
} from "@/features/personal-tasks/contract";

const MIME_BY_EXT = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
} as const;

type AllowedExtension = keyof typeof MIME_BY_EXT;

const OOXML_MARKER: Record<"docx" | "pptx" | "xlsx", string> = {
  docx: "word/document.xml",
  pptx: "ppt/presentation.xml",
  xlsx: "xl/workbook.xml",
};

export class AttachmentFileError extends Error {
  readonly status: 400 | 413;
  constructor(message: string, status: 400 | 413 = 400) {
    super(message);
    this.status = status;
  }
}

function isOoxml(bytes: Buffer, kind: "docx" | "pptx" | "xlsx"): boolean {
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) return false;
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > bytes.length || end + 22 + bytes.readUInt16LE(end + 20) !== bytes.length) {
    return false;
  }
  const count = bytes.readUInt16LE(end + 10);
  const start = bytes.readUInt32LE(end + 16);
  if (
    bytes.readUInt32LE(end + 4) !== 0 ||
    bytes.readUInt16LE(end + 8) !== count ||
    count > 1000 ||
    start + bytes.readUInt32LE(end + 12) !== end
  ) {
    return false;
  }
  const required = new Set(["[Content_Types].xml", OOXML_MARKER[kind]]);
  let cursor = start;
  let uncompressed = 0;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) return false;
    const flags = bytes.readUInt16LE(cursor + 8);
    const compression = bytes.readUInt16LE(cursor + 10);
    const nameLength = bytes.readUInt16LE(cursor + 28);
    const local = bytes.readUInt32LE(cursor + 42);
    const next =
      cursor + 46 + nameLength + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
    uncompressed += bytes.readUInt32LE(cursor + 24);
    if (
      (flags & 1) ||
      ![0, 8].includes(compression) ||
      next > end ||
      local + 30 > start ||
      bytes.readUInt32LE(local) !== 0x04034b50 ||
      uncompressed > 24 * 1024 * 1024
    ) {
      return false;
    }
    const name = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const localNameLength = bytes.readUInt16LE(local + 26);
    const payloadStart = local + 30 + localNameLength + bytes.readUInt16LE(local + 28);
    if (
      payloadStart + bytes.readUInt32LE(cursor + 20) > start ||
      !name.equals(bytes.subarray(local + 30, local + 30 + localNameLength))
    ) {
      return false;
    }
    const entry = name.toString("utf8");
    if (
      entry.split("/").includes("..") ||
      entry.startsWith("/") ||
      /[\\:\x00-\x1f]/.test(entry) ||
      /(^|\/)vbaProject\.bin$/i.test(entry)
    ) {
      return false;
    }
    required.delete(entry);
    cursor = next;
  }
  return cursor === end && required.size === 0;
}

function isValidUtf8Text(bytes: Buffer): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

function matchesMagic(ext: AllowedExtension, bytes: Buffer): boolean {
  switch (ext) {
    case "png":
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case "jpg":
    case "jpeg":
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "gif": {
      const hdr = bytes.subarray(0, 6).toString("ascii");
      return bytes.length >= 6 && (hdr === "GIF87a" || hdr === "GIF89a");
    }
    case "webp":
      return (
        bytes.length >= 12 &&
        bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "pdf":
      return (
        /^%PDF-[12]\.\d/.test(bytes.subarray(0, 8).toString("ascii")) &&
        /%%EOF[\s\0]*$/.test(bytes.subarray(-1024).toString("latin1"))
      );
    case "docx":
    case "pptx":
    case "xlsx":
      return isOoxml(bytes, ext);
    case "txt":
    case "md":
    case "csv":
      return isValidUtf8Text(bytes);
  }
}

export function validatePersonalAttachmentFile(
  rawName: string,
  rawContentType: string,
  bytes: Buffer
) {
  const fileName = rawName.normalize("NFC").trim();
  if (!fileName || fileName.length > 200 || /[\\/\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(fileName)) {
    throw new AttachmentFileError("Choose a file with a valid name.");
  }
  if (bytes.length < 1) {
    throw new AttachmentFileError("The selected file is empty.");
  }
  if (bytes.length > PERSONAL_ATTACHMENT_MAX_BYTES) {
    throw new AttachmentFileError("Each attachment must be 5 MB or smaller.", 413);
  }
  const dotIdx = fileName.lastIndexOf(".");
  const ext = (dotIdx > 0 ? fileName.slice(dotIdx + 1).toLowerCase() : "") as AllowedExtension;
  if (!(ext in MIME_BY_EXT)) {
    throw new AttachmentFileError(
      "Supported files: PNG, JPG, GIF, WebP, PDF, DOCX, PPTX, XLSX, TXT, MD, or CSV."
    );
  }
  const expectedMime = MIME_BY_EXT[ext];
  const declared = rawContentType.trim().toLowerCase().split(";")[0];
  const allowedDeclared = new Set<string>([
    expectedMime,
    "application/octet-stream",
    ...(ext === "jpg" || ext === "jpeg" ? ["image/jpg"] : []),
    ...(ext === "md" ? ["text/x-markdown", "text/plain"] : []),
    ...(ext === "csv" ? ["application/vnd.ms-excel", "text/plain"] : []),
  ]);
  if (declared && !allowedDeclared.has(declared)) {
    throw new AttachmentFileError("The file type does not match its extension.");
  }
  if (!matchesMagic(ext, bytes)) {
    throw new AttachmentFileError(`The file contents do not match a valid ${ext.toUpperCase()} file.`);
  }
  if (!(PERSONAL_ATTACHMENT_MIME_TYPES as readonly string[]).includes(expectedMime)) {
    throw new AttachmentFileError("Unsupported attachment file type.");
  }
  return {
    fileName,
    mimeType: expectedMime,
    sizeBytes: bytes.length,
    contentBase64: bytes.toString("base64"),
  };
}
