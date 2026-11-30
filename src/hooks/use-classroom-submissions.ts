"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AcademicItem } from "@/features/academic-items/types";
import type { Course } from "@/features/courses/types";
import { workspaceApi } from "@/features/personal-tasks/client";
import {
  classroomOverview,
  classroomSubmissionPage,
  type ActivityContext,
  type ClassroomOverview,
  type ClassroomSubmissionPage,
} from "@/features/teaching/submissions-client";

const REFRESH_MS = 60_000;
const READ_TIMEOUT_MS = 30_000;

const message = (failure: unknown) =>
  failure instanceof Error ? failure.message : "Google Classroom submissions could not be loaded.";

/** Runs `refresh` when the tab is opened again and, with `poll`, every minute while it stays visible. */
function useVisibleRefresh(refresh: () => void, enabled: boolean, poll: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    const run = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < REFRESH_MS - 1_000) return;
      last = Date.now();
      refresh();
    };
    const interval = poll ? window.setInterval(run, REFRESH_MS) : undefined;
    document.addEventListener("visibilitychange", run);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", run);
    };
  }, [refresh, enabled, poll]);
}

export type ActivityRoster =
  | { phase: "idle" | "loading" }
  | { phase: "error"; message: string }
  | ({ phase: "ready"; busy: boolean; refreshError: string | null } & ClassroomSubmissionPage);

/** One assignment's submissions, read live from the professor's own Google grant, 50 at a time. */
export function useActivitySubmissions(activity: ActivityContext | null, ownerId: string) {
  const key = activity ? JSON.stringify({ ownerId, activity }) : "";
  const [state, setState] = useState<{ key: string; roster: ActivityRoster }>({ key: "", roster: { phase: "idle" } });
  const run = useRef(0);
  const shown = useRef({ key: "", count: 0 });

  const load = useCallback(async (extraPage: boolean) => {
    if (!key) return;
    const current = ++run.current;
    const context = JSON.parse(key) as { ownerId: string; activity: ActivityContext };
    const wanted = (shown.current.key === key ? shown.current.count : 0) + (extraPage ? 1 : 0);
    const read = async (pageToken: string | null) => {
      const query = new URLSearchParams({ itemId: context.activity.itemId, ...(pageToken ? { pageToken } : {}) });
      return classroomSubmissionPage(
        await workspaceApi(context.ownerId, `/api/teaching/submissions?${query}`, "GET", undefined, READ_TIMEOUT_MS), context.activity);
    };
    try {
      let page = await read(null);
      // A refresh re-reads every page already shown, so Load more is not undone.
      while (page.nextPageToken && page.rows.length < wanted && run.current === current) {
        const next = await read(page.nextPageToken);
        page = { ...next, rows: [...page.rows, ...next.rows] };
      }
      if (run.current !== current) return;
      shown.current = { key, count: page.rows.length };
      setState({ key, roster: { phase: "ready", busy: false, refreshError: null, ...page } });
    } catch (failure) {
      if (run.current !== current) return;
      setState((previous) => previous.key === key && previous.roster.phase === "ready"
        ? { key, roster: { ...previous.roster, busy: false, refreshError: message(failure) } }
        : { key, roster: { phase: "error", message: message(failure) } });
    }
  }, [key]);

  useEffect(() => {
    void load(false);
    return () => { run.current += 1; };
  }, [load]);

  const start = useCallback((extraPage: boolean) => {
    setState((previous) => previous.key !== key ? previous
      : previous.roster.phase === "ready" ? { key, roster: { ...previous.roster, busy: true } }
      : { key, roster: { phase: "loading" } });
    void load(extraPage);
  }, [key, load]);
  const refresh = useCallback(() => start(false), [start]);
  const loadMore = useCallback(() => start(true), [start]);
  // Automatic refreshes swap in the new list without changing the buttons.
  const refreshQuietly = useCallback(() => { void load(false); }, [load]);

  const roster: ActivityRoster = !key ? { phase: "idle" } : state.key === key ? state.roster : { phase: "loading" };
  useVisibleRefresh(refreshQuietly, roster.phase === "ready" && !roster.busy, true);
  return { roster, refresh, loadMore };
}

export type ClassOverviewState =
  | ({ status: "ready" } & ClassroomOverview)
  | { status: "error"; message: string };

type RawOverview = { data: unknown } | { failed: string };

export const readsClassroomSubmissions = (course: Course) =>
  course.provider === "google_classroom" && course.classroomRole === "teacher" && !course.stale && !course.isDemo &&
  (course.courseState === undefined || course.courseState === "ACTIVE");

/** Reads each class in `key` (owner and class ids), three at a time. */
function useOverviewReads(key: string) {
  const [state, setState] = useState<{ key: string; byCourse: Record<string, RawOverview> }>({ key: "", byCourse: {} });
  const run = useRef(0);

  const load = useCallback(async () => {
    if (!key) return;
    const current = ++run.current;
    const context = JSON.parse(key) as { ownerId: string; ids: string[] };
    const queue = [...context.ids];
    const worker = async () => {
      for (let id = queue.shift(); id && run.current === current; id = queue.shift()) {
        const courseId = id;
        const result: RawOverview = await workspaceApi(context.ownerId, `/api/teaching/submissions?courseId=${courseId}`, "GET", undefined, READ_TIMEOUT_MS)
          .then((data) => ({ data }), (failure) => ({ failed: message(failure) }));
        if (run.current !== current) return;
        setState((previous) => ({ key, byCourse: { ...(previous.key === key ? previous.byCourse : {}), [courseId]: result } }));
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }, [key]);

  useEffect(() => {
    void load();
    return () => { run.current += 1; };
  }, [load]);
  const refresh = useCallback(() => { void load(); }, [load]);
  useVisibleRefresh(refresh, Boolean(key), false);
  return { state, refresh };
}

/**
 * Who submitted in each Google Classroom class. `complete` is true only when every class passed in was read in full,
 * so callers never show a partial total as the real one.
 */
export function useClassSubmissions(courses: readonly Course[], items: readonly AcademicItem[], ownerId: string | null) {
  const readable = courses.filter(readsClassroomSubmissions);
  const key = ownerId && readable.length ? JSON.stringify({ ownerId, ids: readable.map((course) => course.id).sort() }) : "";
  const { state, refresh } = useOverviewReads(key);

  const byCourse = new Map<string, ClassOverviewState>();
  for (const course of state.key === key ? readable : []) {
    const result = state.byCourse[course.id];
    if (!result) continue;
    if ("failed" in result) {
      byCourse.set(course.id, { status: "error", message: result.failed });
      continue;
    }
    try {
      byCourse.set(course.id, { status: "ready", ...classroomOverview(result.data, course, items) });
    } catch (failure) {
      byCourse.set(course.id, { status: "error", message: message(failure) });
    }
  }
  const loaded = [...byCourse.values()];
  return {
    available: readable.length > 0,
    byCourse,
    rows: loaded.flatMap((overview) => overview.status === "ready" ? overview.rows : []),
    loading: byCourse.size < readable.length,
    complete: readable.length > 0 && byCourse.size === readable.length &&
      loaded.every((overview) => overview.status === "ready" && overview.complete),
    refresh,
  };
}
