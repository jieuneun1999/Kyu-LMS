import type { Lecture } from "./domain";
import type { LectureSession } from "./types";

const timeZone = "Asia/Manila";
const date = new Intl.DateTimeFormat("en-PH", { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric" });
const time = new Intl.DateTimeFormat("en-PH", { timeZone, hour: "numeric", minute: "2-digit", hour12: true });
const parts = new Intl.DateTimeFormat("en-GB", { timeZone, month: "short", day: "2-digit" });
const input = new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

export function lectureFormValues(lecture?: Lecture) {
  const start = lecture ? input.format(new Date(lecture.starts_at)).split(" ") : [];
  return {
    title: lecture?.title ?? "", date: start[0] ?? "", start: start[1] ?? "",
    end: lecture?.ends_at ? input.format(new Date(lecture.ends_at)).split(" ")[1] : "",
    meetUrl: lecture?.meet_url ?? "",
  };
}

export function presentLecture(lecture: Lecture, courseId: string, now = new Date()): LectureSession {
  const start = new Date(lecture.starts_at);
  const end = lecture.ends_at && new Date(lecture.ends_at);
  const phase = lecture.status === "cancelled" ? "cancelled" :
    lecture.capture_ended_at || (end ? end < now : input.format(start).slice(0, 10) < input.format(now).slice(0, 10)) ? "ended" : "scheduled";
  const when = date.format(start) + " · " + time.format(start) + (end ? "–" + time.format(end) : "");
  const segment = (key: "month" | "day") => parts.formatToParts(start).find(part => part.type === key)?.value ?? "";
  return {
    id: lecture.id, courseId, title: lecture.title, phase, monthLabel: segment("month"), dayLabel: segment("day"),
    whenLabel: when, whenCompact: when, sourceNote: "Meeting link shared by your instructor",
    meetUrl: phase === "cancelled" ? null : lecture.meet_url,
    tags: [{ label: phase === "cancelled" ? "Cancelled" : phase === "ended" ? "Past lecture" : "Google Meet", tone: phase === "scheduled" ? "info" : "neutral" }],
    actionLabel: phase === "scheduled" ? "Open companion" : "Review lecture",
  };
}
