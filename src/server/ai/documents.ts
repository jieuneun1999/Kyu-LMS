import "server-only";
import { strFromU8, unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { posix } from "node:path";

export const PARSER_VERSION = "kyu-documents-v1";
export const CHUNKER_VERSION = "kyu-sections-v1";
export type Location = { page?: number; slide?: number; section?: string };
type Section = { location: Location; text: string };
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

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
      sections = [];
      for (let page = 1; page <= document.numPages; page++) {
        const content = await (await document.getPage(page)).getTextContent();
        sections.push({ location: { page }, text: content.items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("") });
      }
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
  const usable = sections.map(section => ({ ...section, text: section.text.replace(/\0/g, "").trim() })).filter(section => section.text);
  if (!usable.length) throw new Error("EMPTY");
  return usable;
}

export function chunkSections(sections: Section[]) {
  const chunks: { sequence: number; location: Location; text: string }[] = [];
  for (const section of sections) {
    const words = section.text.match(/\S{1,1200}/g) ?? [];
    for (let offset = 0; offset < words.length;) {
      let end = offset, size = 0;
      while (end < words.length && end - offset < 420 && size + words[end].length < 3900) {
        size += words[end++].length + 1;
      }
      chunks.push({ sequence: chunks.length, location: section.location, text: words.slice(offset, end).join(" ") });
      if (chunks.length > 120) throw new Error("FILE_TOO_LARGE");
      if (end === words.length) break;
      offset = Math.max(offset + 1, end - 35);
    }
  }
  return chunks;
}
