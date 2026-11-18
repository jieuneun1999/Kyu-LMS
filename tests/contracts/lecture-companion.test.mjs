import assert from "node:assert/strict";
import test from "node:test";
import { safeMeetUrl } from "../../src/features/lectures/meet-link.ts";
import {
  getCourseLectures,
  getLectureFixture,
  isKnownFixtureLectureId,
} from "../../src/features/lectures/fixtures.ts";
import {
  deriveCompanionMetadata,
  getLineAtCaret,
  insertTimestampAtCaret,
  toggleBookmarkItem,
  toggleBulletAtLine,
} from "../../src/features/lectures/companion-logic.ts";
import {
  MEET_PREVIEW_OPTIONS,
  MEET_STATE_META,
} from "../../src/features/lectures/meet-connection.ts";

test("safeMeetUrl validates strict https://meet.google.com links only", () => {
  assert.equal(safeMeetUrl("https://meet.google.com/abc-defg-hij"), "https://meet.google.com/abc-defg-hij");
  assert.equal(safeMeetUrl("http://meet.google.com/abc-defg-hij"), null);
  assert.equal(safeMeetUrl("https://evil.example/meet.google.com"), null);
  assert.equal(safeMeetUrl("https://user@meet.google.com/abc-defg-hij"), null);
  assert.equal(safeMeetUrl("javascript:alert(1)"), null);
  assert.equal(safeMeetUrl(null), null);
});

test("getCourseLectures scopes fixture lectures exclusively to Networking Fundamentals / NET101", () => {
  const net = getCourseLectures({
    id: "023c2453-088c-4090-b06c-87718fcd1874",
    code: "NET101",
    name: "Networking Fundamentals",
  });
  assert.equal(net.length, 4);
  assert.equal(net.filter((l) => l.phase === "scheduled").length, 2);
  assert.equal(net.filter((l) => l.phase === "ended").length, 2);
  assert.equal(net.every((l) => l.isFixture === true && l.meetUrl === null), true);

  const dsa = getCourseLectures({
    id: "11111111-1111-4111-8111-111111111111",
    code: "DSA301",
    name: "Data Structures and Algorithms",
  });
  assert.deepEqual(dsa, []);

  assert.ok(
    getLectureFixture(
      { id: "023c2453-088c-4090-b06c-87718fcd1874", code: "NET101", name: "Networking Fundamentals" },
      "ipv4-subnetting-vlan-routing"
    )
  );
  assert.equal(isKnownFixtureLectureId("ipv4-subnetting-vlan-routing"), true);
  assert.equal(isKnownFixtureLectureId("arbitrary-id"), false);
});

test("notes editor pure helpers toggle bullets, insert timestamps, and toggle bookmarks", () => {
  const base = "First line\n• Second line\nThird";
  assert.deepEqual(getLineAtCaret(base, 14), { start: 11, end: 24, text: "• Second line" });

  const toggledOff = toggleBulletAtLine(base, 14);
  assert.equal(toggledOff?.next, "First line\nSecond line\nThird");

  const toggledOn = toggleBulletAtLine(toggledOff.next, 11);
  assert.equal(toggledOn?.next, base);

  const stamped = insertTimestampAtCaret("Hello world", 5, "10:15 AM");
  assert.equal(stamped.next, "Hello[10:15 AM]  world");
  assert.equal(stamped.caret, 16);

  const added = toggleBookmarkItem([], {
    id: "t1",
    source: "TRANSCRIPT",
    sourceLabel: "TRANSCRIPT · 00:02:14",
    text: "Passage",
  });
  assert.equal(added.added, true);
  assert.equal(added.next.length, 1);

  const removed = toggleBookmarkItem(added.next, added.next[0]);
  assert.equal(removed.added, false);
  assert.equal(removed.next.length, 0);
});

test("companion metadata preserves honest provenance and AI source eligibility across all states", () => {
  const before = deriveCompanionMetadata("scheduled", "available", "NET101");
  assert.equal(before.eligibilityAllowed, false);
  assert.equal(before.summaryEmptyBefore, true);

  const available = deriveCompanionMetadata("ended", "available", "NET101");
  assert.equal(available.eligibilityAllowed, true);
  assert.equal(available.showSummaryBody, true);
  assert.equal(available.summaryNotesOnly, false);

  const unavailable = deriveCompanionMetadata("ended", "unavailable", "NET101");
  assert.equal(unavailable.eligibilityAllowed, false);
  assert.equal(unavailable.summaryNotesOnly, true);

  const simulated = deriveCompanionMetadata("ended", "simulated", "NET101");
  assert.equal(simulated.eligibilityAllowed, false);
  assert.equal(simulated.summaryPreparedDemo, true);
  assert.equal(simulated.summaryPillLabel, "Prepared demo summary");
  assert.equal(simulated.summarySourcesDesktop, "Not AI-generated");
});

test("Google Meet state metadata covers all seven preview states without missing handlers", () => {
  assert.equal(Object.keys(MEET_STATE_META).length, 6);
  assert.equal(MEET_PREVIEW_OPTIONS.length, 7);
  assert.equal(MEET_STATE_META.not_connected.canConnect, true);
  assert.equal(MEET_STATE_META.permissions_required.canGrantTranscripts, true);
  assert.equal(MEET_STATE_META.reconnect_required.canReconnect, true);
});
