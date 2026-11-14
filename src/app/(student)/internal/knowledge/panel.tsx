"use client";

import { useCallback, useEffect, useState } from "react";
import { workspaceApi } from "@/features/personal-tasks/client";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

const operations = { retry: "Retry", reprocess: "Reprocess", rechunk: "Re-chunk", reembed: "Re-embed", suppress: "Stop indexing", delete: "Delete index" };
type Operation = keyof typeof operations;
type Source = { id: string; title: string; provider: string; course: string; revision: string; status: string; failure?: string; chunks: number;
  indexVersion?: string; model?: string; dimensions?: number; processedAt?: string };

export function KnowledgePanel({ owner }: { owner: string }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [filter, setFilter] = useState("");
  const [feedback, setFeedback] = useState("");
  const [selected, setSelected] = useState<{ source: Source; action: Operation }>();
  const [busy, setBusy] = useState(false);
  const readSources = useCallback(async () => {
    const rows = await workspaceApi(owner, "/api/ai/knowledge?admin=1");
    if (!Array.isArray(rows)) throw new Error("Knowledge status could not be read.");
    return rows.flatMap((item: unknown) => isObject(item) && isUuid(item.id) && typeof item.title === "string" &&
      typeof item.provider === "string" && typeof item.course === "string" && typeof item.revision === "string" && typeof item.status === "string"
      ? [{ id: item.id, title: item.title, provider: item.provider, course: item.course, revision: item.revision, status: item.status,
          failure: typeof item.failure === "string" ? item.failure : undefined, chunks: Number(item.chunks) || 0,
          indexVersion: isUuid(item.indexVersion) ? item.indexVersion : undefined,
          model: typeof item.model === "string" ? item.model : undefined,
          dimensions: typeof item.dimensions === "number" ? item.dimensions : undefined,
          processedAt: typeof item.processedAt === "string" && Number.isFinite(Date.parse(item.processedAt)) ? item.processedAt : undefined }] : []);
  }, [owner]);
  useEffect(() => {
    let active = true;
    void readSources().then(rows => { if (active) setSources(rows); })
      .catch(error => { if (active) setFeedback(error.message); });
    return () => { active = false; };
  }, [readSources]);

  async function load() {
    setSources(await readSources());
  }

  async function run() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const response = await workspaceApi(owner, "/api/ai/knowledge", "POST", { action: selected.action, sourceId: selected.source.id, confirm: true });
      if (!isObject(response) || response.accepted !== true) throw new Error("The operation was not accepted.");
      setSelected(undefined);
      await load();
      setFeedback("Operation recorded. The list shows the current index status.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Maintenance failed."); }
    finally { setBusy(false); }
  }

  return <section className="mx-auto max-w-4xl space-y-4 p-5 text-textPrimary">
    <h1 className="text-xl font-semibold">Course knowledge</h1>
    <div className="flex flex-wrap gap-2">
      <input aria-label="Filter by course, provider or title" placeholder="Filter sources" value={filter} onChange={e => setFilter(e.target.value)}
        className="min-w-0 rounded-lg border border-border bg-canvas px-3 py-2 text-sm" />
      <button type="button" onClick={() => void load().catch(error => setFeedback(error.message))}
        className="rounded-lg border border-border px-3 py-2 text-sm">Refresh status</button>
    </div>
    {feedback && <p role="status" className="text-sm">{feedback}</p>}
    {selected && <div role="group" aria-label="Confirm maintenance" className="space-y-2 rounded-lg border border-border p-3">
      <p className="text-sm">{operations[selected.action]} for {selected.source.title}?</p>
      <button className="mr-3 text-sm font-semibold text-link" disabled={busy} onClick={() => void run()}>Confirm</button>
      <button className="text-sm" disabled={busy} onClick={() => setSelected(undefined)}>Cancel</button>
    </div>}
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {sources.filter(source => `${source.title} ${source.provider} ${source.course}`.toLowerCase().includes(filter.toLowerCase())).map(source => (
        <li key={source.id} className="space-y-2 p-3">
          <h2 className="break-words text-sm font-semibold">{source.title}</h2>
          <p className="break-words text-xs text-textSecondary">{source.provider} · {source.course} · {source.status} · {source.chunks} chunks</p>
          <p className="break-all text-xs text-textSecondary">{source.revision}{source.failure ? ` · ${source.failure}` : ""}</p>
          {source.indexVersion && <p className="break-words text-xs text-textSecondary">
            Index {source.indexVersion.slice(0, 8)}{source.model ? ` · ${source.model}` : ""}
            {source.dimensions ? ` · ${source.dimensions} dimensions` : ""}
            {source.processedAt ? ` · ${new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(source.processedAt))}` : ""}
          </p>}
          <div className="flex flex-wrap gap-2">
            {(Object.keys(operations) as Operation[]).map(action => <button type="button" key={action} disabled={busy}
              onClick={() => setSelected({ source, action })} className="rounded-md border border-border px-2 py-1.5 text-xs">{operations[action]}</button>)}
          </div>
        </li>
      ))}
    </ul>
  </section>;
}
