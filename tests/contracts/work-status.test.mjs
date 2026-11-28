import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDateSubmitted,
  getWorkItemSubmittedAt,
  isPersonalTask,
  isWorkItemDone,
} from "../../src/features/academic-items/work-status.ts";
import { providerItems } from "../../src/features/academic-items/live-data.ts";
import { taskSnapshot } from "../../src/features/personal-tasks/client.ts";
import { useAcademicStore } from "../../src/stores/academic-store.ts";

const googleCourse = {
  id: "c1000000-1111-4000-8000-000000000001",
  name: "Database Systems",
  code: "DB201",
  source: "google_classroom",
  provider: "google_classroom",
  itemCount: 0,
  upcomingCount: 0,
  isDemo: false,
  stale: false,
};

const simCourse = {
  id: "c2000000-1111-4000-8000-000000000001",
  name: "Networking Fundamentals",
  code: "NET101",
  source: "simulated_lms",
  provider: "simulated_lms",
  itemCount: 0,
  upcomingCount: 0,
  isDemo: false,
  stale: false,
};

const googleRow = (overrides = {}) => ({
  id: "a1000000-1111-4000-8000-000000000001",
  course_id: googleCourse.id,
  title: "ER Diagram",
  description: "Submit PDF",
  due_at: "2026-08-10T15:59:00Z",
  source_url: "https://classroom.google.com/c/abc/a/def/details",
  created_at: "2026-08-01T00:00:00Z",
  updated_at: "2026-08-02T00:00:00Z",
  synced_at: "2026-08-08T00:00:00Z",
  stale: false,
  provider_metadata: { submission: null },
  progress: "todo",
  completed_at: null,
  version: 1,
  ...overrides,
});

const simRow = (overrides = {}) => ({
  id: "a2000000-1111-4000-8000-000000000001",
  course_id: simCourse.id,
  title: "Subnetting Lab",
  description: "Upload packet trace",
  due_at: "2026-08-12T15:59:00Z",
  source_url: null,
  created_at: "2026-08-01T00:00:00Z",
  updated_at: "2026-08-02T00:00:00Z",
  synced_at: "2026-08-08T00:00:00Z",
  stale: false,
  progress: "todo",
  completed_at: null,
  version: 1,
  provider: "simulated_lms",
  type: "assignment",
  provider_metadata: {
    mode: "simulation",
    style: "teams_style",
    webUrl: "http://127.0.0.1:3555/student/assignments/a",
  },
  ...overrides,
});

test("isPersonalTask only matches personal items", () => {
  assert.equal(isPersonalTask({ source: "personal", type: "personal_task" }), true);
  assert.equal(isPersonalTask({ source: "personal", type: "assignment" }), false);
  for (const source of ["google_classroom", "microsoft_teams", "simulated_lms", "imported"]) {
    assert.equal(isPersonalTask({ source, type: "personal_task" }), false);
  }
});

test("isWorkItemDone distinguishes personal checklists from provider-verified completion", () => {
  assert.equal(isWorkItemDone({ source: "personal", personalProgress: "done" }), true);
  assert.equal(isWorkItemDone({ source: "personal", personalProgress: "todo" }), false);

  for (const source of ["google_classroom", "microsoft_teams"]) {
    assert.equal(
      isWorkItemDone({ source, personalProgress: "todo", officialStatus: "submitted" }),
      true
    );
    assert.equal(
      isWorkItemDone({ source, personalProgress: "todo", officialStatus: "returned" }),
      true
    );
    assert.equal(
      isWorkItemDone({ source, personalProgress: "done", officialStatus: "not_submitted" }),
      false
    );
    assert.equal(
      isWorkItemDone({ source, personalProgress: "done", officialStatus: "unknown" }),
      false
    );
  }

  assert.equal(
    isWorkItemDone({
      source: "simulated_lms",
      personalProgress: "todo",
      simulated: {
        state: "turned_in",
        submissionId: "s1",
        confirmedAt: "2026-08-07T04:00:00Z",
        feedback: null,
        verifiedAt: "2026-08-07T04:00:00Z",
      },
    }),
    true
  );
  assert.equal(
    isWorkItemDone({
      source: "simulated_lms",
      personalProgress: "todo",
      simulated: {
        state: "returned",
        submissionId: "s1",
        confirmedAt: "2026-08-07T04:00:00Z",
        feedback: null,
        verifiedAt: "2026-08-07T04:00:00Z",
      },
    }),
    true
  );
  assert.equal(
    isWorkItemDone({
      source: "simulated_lms",
      personalProgress: "done",
      simulated: {
        state: "turned_in",
        submissionId: "s1",
        confirmedAt: null,
        feedback: null,
        verifiedAt: "2026-08-07T04:00:00Z",
      },
    }),
    false
  );
  assert.equal(
    isWorkItemDone({
      source: "simulated_lms",
      personalProgress: "done",
      simulated: {
        state: "assigned",
        submissionId: null,
        confirmedAt: "2026-08-07T04:00:00Z",
        feedback: null,
        verifiedAt: "2026-08-07T04:00:00Z",
      },
    }),
    false
  );
  assert.equal(isWorkItemDone({ source: "imported", personalProgress: "done" }), false);
});

test("getWorkItemSubmittedAt and formatDateSubmitted return truthful Manila dates only for done items", () => {
  const completedAt = new Date("2026-08-06T16:30:00Z"); // Aug 7, 2026 00:30 in Asia/Manila
  const submittedAt = new Date("2026-08-07T08:00:00Z");

  assert.equal(
    getWorkItemSubmittedAt({
      source: "personal",
      personalProgress: "done",
      completedAt,
      submittedAt,
    }),
    completedAt
  );
  assert.equal(
    getWorkItemSubmittedAt({
      source: "personal",
      personalProgress: "todo",
      completedAt,
      submittedAt,
    }),
    undefined
  );

  assert.equal(
    getWorkItemSubmittedAt({
      source: "google_classroom",
      personalProgress: "todo",
      officialStatus: "submitted",
      completedAt,
      submittedAt,
    }),
    submittedAt
  );
  assert.equal(
    getWorkItemSubmittedAt({
      source: "google_classroom",
      personalProgress: "done",
      officialStatus: "not_submitted",
      completedAt,
      submittedAt,
    }),
    undefined
  );

  assert.equal(formatDateSubmitted(completedAt), "Aug 7, 2026");
  assert.equal(formatDateSubmitted(submittedAt), "Aug 7, 2026");
  assert.equal(formatDateSubmitted(undefined), null);
  assert.equal(formatDateSubmitted(new Date("not-a-date")), null);
});

test("providerItems hydrates submittedAt only from real provider submission timestamps", () => {
  const turnedInWithTime = providerItems(
    [
      googleRow({
        provider_metadata: {
          submission: { state: "TURNED_IN", submittedAt: "2026-08-07T02:15:00Z", updatedAt: "2026-08-07T03:15:00Z" },
        },
      }),
    ],
    [googleCourse]
  )[0];
  assert.equal(turnedInWithTime.officialStatus, "submitted");
  assert.equal(turnedInWithTime.submittedAt?.toISOString(), "2026-08-07T02:15:00.000Z");

  const returnedWithTime = providerItems(
    [
      googleRow({
        provider_metadata: {
          submission: { state: "RETURNED", submittedAt: "2026-08-07T12:00:00Z", updatedAt: "2026-08-08T05:00:00Z" },
        },
      }),
    ],
    [googleCourse]
  )[0];
  assert.equal(returnedWithTime.officialStatus, "returned");
  assert.equal(returnedWithTime.submittedAt?.toISOString(), "2026-08-07T12:00:00.000Z");

  // Without a turn-in time, verification and sync timestamps do not fill in the date.
  const turnedInWithoutTime = providerItems(
    [
      googleRow({
        provider_metadata: { submission: { state: "TURNED_IN" } },
      }),
    ],
    [googleCourse],
    [
      {
        item_id: "a1000000-1111-4000-8000-000000000001",
        google_state: "TURNED_IN",
        last_verified_at: "2026-08-08T01:00:00Z",
      },
    ]
  )[0];
  assert.equal(turnedInWithoutTime.officialStatus, "submitted");
  assert.equal(turnedInWithoutTime.submittedAt, undefined);

  // Not submitted -> must stay undefined even if submission.updatedAt is present
  const reclaimedWithTime = providerItems(
    [
      googleRow({
        provider_metadata: {
          submission: { state: "RECLAIMED_BY_STUDENT", updatedAt: "2026-08-07T02:15:00Z" },
        },
      }),
    ],
    [googleCourse]
  )[0];
  assert.equal(reclaimedWithTime.officialStatus, "not_submitted");
  assert.equal(reclaimedWithTime.submittedAt, undefined);

  // The CourseBridge snapshot only has confirmation time. It can prove Done without a submission date.
  const simConfirmed = providerItems(
    [
      simRow({
        simulated: {
          state: "turned_in",
          submissionId: "s1",
          confirmedAt: "2026-08-07T03:00:00Z",
          feedback: null,
          verifiedAt: "2026-08-07T03:00:00Z",
        },
      }),
    ],
    [simCourse]
  )[0];
  assert.equal(isWorkItemDone(simConfirmed), true);
  assert.equal(simConfirmed.submittedAt, undefined);

  const simUnconfirmed = providerItems(
    [
      simRow({
        simulated: {
          state: "turned_in",
          submissionId: "s1",
          confirmedAt: null,
          feedback: null,
          verifiedAt: "2026-08-07T03:00:00Z",
        },
      }),
    ],
    [simCourse]
  )[0];
  assert.equal(simUnconfirmed.submittedAt, undefined);

  const simAssignedWithConfirmedAt = providerItems(
    [
      simRow({
        simulated: {
          state: "assigned",
          submissionId: null,
          confirmedAt: "2026-08-07T03:00:00Z",
          feedback: null,
          verifiedAt: "2026-08-07T03:00:00Z",
        },
      }),
    ],
    [simCourse]
  )[0];
  assert.equal(simAssignedWithConfirmedAt.submittedAt, undefined);
});

test("taskSnapshot computes course.upcomingCount from isWorkItemDone instead of personalProgress", () => {
  const snap = taskSnapshot({
    tasks: [],
    courses: [
      {
        id: googleCourse.id,
        name: googleCourse.name,
        code: googleCourse.code,
        provider: "google_classroom",
        provider_metadata: { sourceUrl: "https://classroom.google.com/c/abc" },
        synced_at: "2026-08-08T00:00:00Z",
        stale: false,
      },
      {
        id: simCourse.id,
        name: simCourse.name,
        code: simCourse.code,
        provider: "simulated_lms",
        provider_metadata: { mode: "simulation" },
        synced_at: "2026-08-08T00:00:00Z",
        stale: false,
      },
    ],
    providerItems: [
      // Submitted in Classroom even though personalProgress is still todo -> NOT upcoming
      googleRow({
        id: "a1000000-1111-4000-8000-000000000001",
        progress: "todo",
        provider_metadata: {
          submission: { state: "TURNED_IN", updatedAt: "2026-08-07T02:15:00Z" },
        },
      }),
      // Not submitted in Classroom even though personalProgress was todo -> upcoming
      googleRow({
        id: "a1000000-1111-4000-8000-000000000002",
        progress: "done",
        provider_metadata: {
          submission: { state: "CREATED", updatedAt: "2026-08-07T02:15:00Z" },
        },
      }),
      // Confirmed CourseBridge -> NOT upcoming
      simRow({
        id: "a2000000-1111-4000-8000-000000000001",
        progress: "todo",
        simulated: {
          state: "turned_in",
          submissionId: "s1",
          confirmedAt: "2026-08-07T03:00:00Z",
          feedback: null,
          verifiedAt: "2026-08-07T03:00:00Z",
        },
      }),
      // Unconfirmed CourseBridge -> upcoming
      simRow({
        id: "a2000000-1111-4000-8000-000000000002",
        progress: "done",
        simulated: {
          state: "turned_in",
          submissionId: "s2",
          confirmedAt: null,
          feedback: null,
          verifiedAt: "2026-08-07T03:00:00Z",
        },
      }),
    ],
  });

  const gCourse = snap.courses.find((c) => c.id === googleCourse.id);
  const sCourse = snap.courses.find((c) => c.id === simCourse.id);
  assert.equal(gCourse?.itemCount, 2);
  assert.equal(gCourse?.upcomingCount, 1);
  assert.equal(sCourse?.itemCount, 2);
  assert.equal(sCourse?.upcomingCount, 1);
});

test("useAcademicStore.updatePersonalProgress rejects non-personal items while preserving personal updates", async () => {
  const store = () => useAcademicStore.getState();
  const originalFetch = globalThis.fetch;

  const personalTaskRow = {
    id: "a4000000-1111-4000-8000-000000000001",
    title: "Buy notebook",
    description: "Before Monday",
    due_at: "2026-08-10T15:59:59Z",
    created_at: "2026-08-01T00:00:00Z",
    updated_at: "2026-08-01T00:00:00Z",
    progress: "todo",
    priority: "normal",
    completed_at: null,
    version: 1,
    course_id: null,
    course_name: null,
    course_code: null,
  };

  try {
    store().startSession("A");
    let fetchCalls = 0;
    globalThis.fetch = async (url, options) => {
      fetchCalls++;
      if (url === "/api/academic-data") {
        return Response.json({
          ok: true,
          ownerId: "A",
          data: {
            tasks: [personalTaskRow],
            courses: [
              {
                id: googleCourse.id,
                name: googleCourse.name,
                code: googleCourse.code,
                provider: "google_classroom",
                provider_metadata: { sourceUrl: "https://classroom.google.com/c/abc" },
                synced_at: "2026-08-08T00:00:00Z",
                stale: false,
              },
              {
                id: simCourse.id,
                name: simCourse.name,
                code: simCourse.code,
                provider: "simulated_lms",
                provider_metadata: { mode: "simulation" },
                synced_at: "2026-08-08T00:00:00Z",
                stale: false,
              },
            ],
            providerItems: [googleRow(), simRow()],
          },
        });
      }
      if (url === `/api/personal-tasks/${personalTaskRow.id}` && options?.method === "PATCH") {
        return Response.json({
          ok: true,
          ownerId: "A",
          data: {
            ...personalTaskRow,
            progress: "done",
            completed_at: "2026-08-07T04:00:00Z",
            version: 2,
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    await store().loadTasks();
    assert.equal(fetchCalls, 1);

    // Non-personal LMS items must be rejected immediately with zero network calls
    assert.equal(await store().updatePersonalProgress("a1000000-1111-4000-8000-000000000001", "done"), false);
    assert.equal(await store().updatePersonalProgress("a2000000-1111-4000-8000-000000000001", "done"), false);
    assert.equal(fetchCalls, 1);
    assert.equal(store().items.find((i) => i.id === "a1000000-1111-4000-8000-000000000001")?.personalProgress, "todo");
    assert.equal(store().items.find((i) => i.id === "a2000000-1111-4000-8000-000000000001")?.personalProgress, "todo");

    // Personal task continues to update normally
    assert.equal(await store().updatePersonalProgress(personalTaskRow.id, "done"), true);
    assert.equal(fetchCalls, 2);
    const updatedPersonal = store().items.find((i) => i.id === personalTaskRow.id);
    assert.equal(updatedPersonal?.personalProgress, "done");
    assert.equal(updatedPersonal?.completedAt?.toISOString(), "2026-08-07T04:00:00.000Z");
  } finally {
    globalThis.fetch = originalFetch;
    store().resetSession();
  }
});

test("returned CourseBridge work shows the read-back confirmation time as its submitted date", () => {
  const returned = {
    source: "simulated_lms", personalProgress: "todo",
    simulated: { state: "returned", submissionId: "s1", confirmedAt: "2026-11-28T14:40:25Z", feedback: { text: "Grade: 95/100", at: "2026-11-28T14:49:10Z" }, verifiedAt: "2026-11-28T14:51:32Z" },
  };
  assert.equal(getWorkItemSubmittedAt(returned)?.toISOString(), "2026-11-28T14:40:25.000Z");
  assert.equal(getWorkItemSubmittedAt({ ...returned, submittedAt: new Date("2026-11-28T14:40:21Z") })?.toISOString(), "2026-11-28T14:40:21.000Z");
  assert.equal(getWorkItemSubmittedAt({ ...returned, simulated: { ...returned.simulated, state: "assigned", confirmedAt: null } }), undefined);
});
