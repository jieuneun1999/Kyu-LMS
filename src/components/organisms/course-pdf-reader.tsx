"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

const control = "min-h-11 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-textPrimary hover:border-primary disabled:opacity-50";

export function CoursePdfReader({ itemId, initialPage }: { itemId: string; initialPage: number }) {
  const source = `/api/ai/citations/${itemId}`;
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(initialPage);
  const [width, setWidth] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [painted, setPainted] = useState("");
  const [failed, setFailed] = useState(false);
  const renderKey = `${page}:${width}:${zoomed}`;

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let disposed = false;
    let task: PDFDocumentLoadingTask | undefined;
    async function load() {
      const pdf = await import("pdfjs-dist");
      if (disposed) return;
      pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs?kyu-pdf-worker", import.meta.url).href;
      task = pdf.getDocument({ url: source, disableRange: true, disableStream: true });
      const result = await task.promise;
      if (disposed) return;
      setPage(Math.min(initialPage, result.numPages));
      setDocument(result);
    }
    void load().catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      void task?.destroy().catch(() => undefined);
    };
  }, [source, initialPage]);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !document || !width || failed) return;
    let disposed = false;
    let render: RenderTask | undefined;
    async function paint(pdf: PDFDocumentProxy, output: HTMLCanvasElement) {
      const selected = await pdf.getPage(page);
      if (disposed) return;
      const fit = width / selected.getViewport({ scale: 1 }).width;
      const display = selected.getViewport({ scale: fit * (zoomed ? 1.5 : 1) });
      const density = Math.min(window.devicePixelRatio || 1, 2);
      output.width = Math.ceil(display.width * density);
      output.height = Math.ceil(display.height * density);
      output.style.width = `${Math.floor(display.width)}px`;
      output.style.height = `${Math.floor(display.height)}px`;
      render = selected.render({ canvas: output, viewport: display, transform: [density, 0, 0, density, 0, 0] });
      await render.promise;
      if (!disposed) setPainted(renderKey);
    }
    void paint(document, surface).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      render?.cancel();
    };
  }, [document, failed, page, renderKey, width, zoomed]);

  const ready = !failed && painted === renderKey;
  return (
    <section aria-label="Course material" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-textPrimary">Course material</h1>
        <a className={`${control} inline-flex items-center`} href={`${source}#page=${page}`}>Open PDF</a>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={control} type="button" disabled={!ready || page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="text-sm text-textSecondary" aria-live="polite">{document ? `Page ${page} of ${document.numPages}` : `Page ${page}`}</span>
        <button className={control} type="button" disabled={!ready || page >= (document?.numPages ?? 0)} onClick={() => setPage(page + 1)}>Next</button>
        <button className={control} type="button" disabled={!ready} onClick={() => setZoomed(!zoomed)}>{zoomed ? "Fit width" : "Zoom in"}</button>
      </div>
      {failed && <p role="alert" className="text-sm text-textSecondary">The preview could not load. Open the PDF to try again.</p>}
      {!failed && !ready && <p role="status" className="text-sm text-textSecondary">Loading PDF…</p>}
      <div ref={viewport} className="w-full min-w-0 overflow-x-auto">
        <canvas ref={canvas} aria-label={`PDF page ${page}`} data-ready={ready} className={ready ? "block bg-white" : "invisible block"} />
      </div>
    </section>
  );
}
