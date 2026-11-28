import "server-only";
import { strFromU8, unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { posix } from "node:path";

export const PARSER_VERSION = "kyu-documents-v2";
export const CHUNKER_VERSION = "kyu-structure-v2";
export type Location = { page?: number; pageEnd?: number; slide?: number; section?: string; headingPath?: string[] };
type Section = { location: Location; text: string };
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const INVISIBLE_FORMAT_CHARS = /[\0\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function sanitizeDocumentText(text: string): string {
  return text.replace(INVISIBLE_FORMAT_CHARS, "").trim();
}

type PdfLine = { y: number; height: number; text: string };
type PdfPage = { page: number; height: number; lines: PdfLine[] };

function sectionedPdf(pages: PdfPage[]): Section[] {
  const repeat = new Map<string, number>();
  const marginal = (line: PdfLine, page: PdfPage) => line.y > page.height * 0.94 || line.y < page.height * 0.07;
  const key = (line: PdfLine) => line.text.replace(/\b\d+\b/g, "#");
  for (const page of pages) {
    for (const text of new Set(page.lines.filter(l => marginal(l, page)).map(key))) repeat.set(text, (repeat.get(text) ?? 0) + 1);
  }
  const fonts = pages.flatMap(p => p.lines.filter(l => !marginal(l, p) && l.text.length >= 36).map(l => l.height)).sort((a, b) => a - b);
  const body = fonts[Math.floor(fonts.length / 2)] ?? 10;
  let title = "", major = "", minor = "";
  const sections: Section[] = [];
  for (const page of pages) {
    const lines = page.lines.filter(l => !marginal(l, page) || (repeat.get(key(l)) ?? 0) < 2);
    const buffered: string[] = [];
    let last: PdfLine | undefined;
    function emit() {
      if (!buffered.length) return;
      const headingPath = [title, major, minor].filter(Boolean);
      const text = buffered.join("").trim();
      if (text && (headingPath.length || text.length >= 25 || (pages.length === 1 && lines.length === 1))) {
        sections.push({ location: { page: page.page, ...(headingPath.length ? { headingPath } : {}) }, text });
      }
      buffered.length = 0;
      last = undefined;
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.height >= body * 1.7 && line.text.length <= 150) {
        emit();
        let heading = line.text;
        while (lines[i + 1]?.height >= body * 1.7 && lines[i + 1].y < line.y &&
          line.y - lines[i + 1].y <= line.height * 1.6 && heading.length < 150) heading += " " + lines[++i].text;
        if (!title && page.page === 1) title = heading;
        else major = heading;
        minor = "";
        continue;
      }
      if (line.height >= body * 1.12 && line.text.length <= 140 && !/[.!]$/.test(line.text)) {
        emit();
        minor = line.text;
        continue;
      }
      const row = line.text.includes(" | ");
      const gap = last ? last.y - line.y : 0;
      buffered.push(last ? row || last.text.includes(" | ") ? "\n" :
        gap > body * 2.15 || /^(?:[•*-]|\d+[.)])\s/.test(line.text) ? "\n\n" : " " : "", line.text);
      last = line;
    }
    emit();
  }
  return sections;
}

function xmlText(xml: string, tags: string[]) {
  const lines: string[] = [];
  const elements: string[] = [];
  const parser = new SaxesParser();
  parser.on("doctype", () => { throw new Error("CORRUPT"); });
  parser.on("opentag", ({ name }) => {
    if (elements.length >= 80) throw new Error("CORRUPT");
    elements.push(name);
  });
  const appendText = (value: string) => { if (tags.includes(elements.at(-1) ?? "")) lines.push(value); };
  parser.on("text", appendText);
  parser.on("cdata", appendText);
  parser.on("closetag", ({ name }) => {
    elements.pop();
    if (name === "w:p" || name === "a:p" || name === "w:tr") lines.push("\n");
    else if (name === "w:tc") lines.push(" | ");
  });
  parser.write(xml).close();
  return lines.join("");
}

function orderedSlides(files: Record<string, Uint8Array>) {
  const presentation = files["ppt/presentation.xml"];
  const relationships = files["ppt/_rels/presentation.xml.rels"];
  if (!presentation || !relationships) return [];
  const ids: string[] = [];
  const targets = new Map<string, string>();
  for (const [data, kind] of [[presentation, "order"], [relationships, "targets"]] as const) {
    const parser = new SaxesParser();
    parser.on("doctype", () => { throw new Error("CORRUPT"); });
    parser.on("opentag", ({ name, attributes }) => {
      if (kind === "order" && name === "p:sldId" && attributes["r:id"]) ids.push(attributes["r:id"]);
      if (kind === "targets" && name === "Relationship" && attributes.Id && attributes.Target &&
          attributes.TargetMode !== "External" && attributes.Type?.endsWith("/slide")) {
        const path = attributes.Target.startsWith("/") ? posix.normalize(attributes.Target).slice(1) : posix.join("ppt", attributes.Target);
        if (/^ppt\/slides\/slide\d+\.xml$/.test(path)) targets.set(attributes.Id, path);
      }
    });
    parser.write(strFromU8(data)).close();
  }
  const slides = ids.map(id => targets.get(id));
  if (!slides.length || slides.some(s => !s || !files[s]) || new Set(slides).size !== slides.length) return [];
  return slides as string[];
}

export async function extractDocument(bytes: Uint8Array, mime: string): Promise<Section[]> {
  if (!bytes.length) throw new Error("EMPTY");
  if (bytes.length > 10 * 1024 * 1024) throw new Error("FILE_TOO_LARGE");
  let sections: Section[];
  if (mime === PDF) {
    if (strFromU8(bytes.subarray(0, 5)) !== "%PDF-") throw new Error("CORRUPT");
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = getDocument({ data: Uint8Array.from(bytes), useSystemFonts: false, disableFontFace: true, stopAtErrors: true });
    try {
      const document = await task.promise;
      if (document.numPages > 100) throw new Error("FILE_TOO_LARGE");
      const pages: PdfPage[] = [];
      for (let page = 1; page <= document.numPages; page++) {
        const source = await document.getPage(page);
        const content = await source.getTextContent();
        const lines: PdfLine[] = [];
        let line: PdfLine | undefined;
        let endX = 0;
        for (const item of content.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const x = item.transform[4], y = item.transform[5];
          if (!line || Math.abs(y - line.y) > Math.max(2, line.height * 0.25) || x < endX - 10) {
            line = { text: item.str.trim(), y, height: item.height };
            lines.push(line);
          } else line.text += (x - endX > 18 ? " | " : " ") + item.str.trim();
          endX = x + item.width;
        }
        pages.push({ page, height: source.getViewport({ scale: 1 }).height, lines });
      }
      sections = sectionedPdf(pages);
      if (!sections.some(s => /[\p{L}\p{N}]/u.test(s.text))) throw new Error("NO_TEXT_LAYER");
    } finally { await task.destroy(); }
  } else if (mime === DOCX || mime === PPTX) {
    let unpacked = 0;
    const files = unzipSync(bytes, { filter: file => {
      const selected = mime === DOCX ? file.name === "word/document.xml" :
        /^ppt\/slides\/slide\d+\.xml$/.test(file.name) || ["ppt/presentation.xml", "ppt/_rels/presentation.xml.rels"].includes(file.name);
      if (selected) {
        unpacked += file.originalSize;
        if (unpacked > 8 * 1024 * 1024) throw new Error("FILE_TOO_LARGE");
      }
      return selected;
    } });
    if (mime === DOCX) {
      if (!files["word/document.xml"]) throw new Error("CORRUPT");
      sections = [{ location: { section: "Document body" }, text: xmlText(strFromU8(files["word/document.xml"]), ["w:t"]) }];
    } else {
      const slides = orderedSlides(files);
      const entries = slides.length ? slides : Object.keys(files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name)).sort();
      if (!entries.length || entries.length > 100) throw new Error("CORRUPT");
      sections = entries.map((name, i) => ({ location: slides.length ? { slide: i + 1 } : { section: name.split("/").at(-1) },
        text: xmlText(strFromU8(files[name]), ["a:t"]) }));
    }
  } else if (mime === "text/plain") {
    sections = [{ location: { section: "Description" }, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) }];
  } else throw new Error("UNSUPPORTED");
  const usable = sections.map(section => ({ ...section, text: sanitizeDocumentText(section.text) })).filter(section => section.text);
  if (!usable.length) throw new Error("EMPTY");
  return usable;
}

export const estimateTokens = (text: string) => Math.max(Math.ceil(Buffer.byteLength(text, "utf8") / 3),
  Math.ceil((text.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)?.length ?? 0) * 1.3));

export function chunkSections(sections: Section[], profile = { target: 400, overlap: 60 }) {
  if (![400, 600].includes(profile.target) || profile.overlap < 0 || profile.overlap > 80) throw new Error("INVALID_CHUNK_PROFILE");
  const chunks: { sequence: number; location: Location; text: string; tokenEstimate: number }[] = [];
  const groups: Section[][] = [];
  for (const section of sections) {
    const previous = groups.at(-1)?.at(-1);
    if (previous?.location.page && section.location.page === previous.location.page + 1 &&
        JSON.stringify(section.location.headingPath ?? []) === JSON.stringify(previous.location.headingPath ?? [])) groups.at(-1)!.push(section);
    else groups.push([section]);
  }
  for (const group of groups) {
    const first = group[0].location;
    const heading = first.headingPath?.join(" › ").slice(0, 240);
    const prefix = heading ? heading + "\n\n" : "";
    const budget = 800 - estimateTokens(prefix);
    const atoms = group.flatMap(section => section.text.split(/\n{2,}/).flatMap(block => {
      const sentences = estimateTokens(block) <= budget ? [block] : block.split(/(?<=[.!?])\s+(?=[A-Z])|\n/);
      return sentences.flatMap(value => {
        if (estimateTokens(value) <= budget) return [value];
        const parts: string[] = [];
        let part = "";
        for (const word of value.match(/\S{1,240}/gu) ?? []) {
          if (part && estimateTokens(part + " " + word) > budget) { parts.push(part); part = ""; }
          part += (part ? " " : "") + word;
        }
        if (part) parts.push(part);
        return parts;
      }).filter(Boolean).map(text => ({ text, page: section.location.page }));
    }));
    for (let offset = 0; offset < atoms.length;) {
      let end = offset + 1;
      let text = prefix + atoms[offset].text;
      while (end < atoms.length) {
        const next = text + "\n\n" + atoms[end].text;
        if (estimateTokens(next) > profile.target) break;
        text = next;
        end++;
      }
      const page = atoms[offset].page;
      const pageEnd = atoms[end - 1].page;
      chunks.push({ sequence: chunks.length, location: { ...first, ...(page ? { page } : {}),
        ...(pageEnd && pageEnd !== page ? { pageEnd } : {}) }, text, tokenEstimate: estimateTokens(text) });
      if (chunks.length > 120) throw new Error("FILE_TOO_LARGE");
      if (end === atoms.length) break;
      const tail = end - 1;
      offset = tail > offset && estimateTokens(atoms[tail].text) <= profile.overlap &&
        estimateTokens(prefix + atoms[tail].text + "\n\n" + atoms[end].text) <= profile.target ? tail : end;
    }
  }
  return chunks;
}
