import type { Course } from "@/features/courses/types";
import type {
  LectureBookmark,
  LectureSession,
  LectureSummaryContent,
  LectureTranscriptEntry,
} from "./types";

export const FIXTURE_NOTES_DEFAULT =
  "IPv4 Subnetting and VLAN Routing\n\n" +
  "• Subnet masks determine the network and host portions of an IPv4 address.\n" +
  "• CIDR notation expresses the number of network bits — /24, /26, /27.\n" +
  "• VLANs logically separate broadcast domains on the same switch.\n" +
  "• Inter-VLAN routing allows permitted communication between VLANs.\n\n" +
  "To ask in class\n" +
  "• How many usable hosts does a /27 leave after the network and broadcast addresses?";

export const FIXTURE_DEFAULT_BOOKMARKS: LectureBookmark[] = [
  {
    id: "b0",
    source: "NOTES",
    sourceLabel: "NOTES",
    text: "CIDR notation expresses the number of network bits — /24, /26, /27.",
  },
];

export const FIXTURE_TRANSCRIPT_ENTRIES: LectureTranscriptEntry[] = [
  {
    id: "t1",
    timestamp: "00:02:14",
    speaker: "Instructor",
    text: "Today we connect two ideas: subnetting divides IPv4 address space, and VLANs divide a switched network into separate broadcast domains.",
  },
  {
    id: "t2",
    timestamp: "00:04:12",
    speaker: "Instructor",
    text: "A subnet mask marks which bits belong to the network. In CIDR we just count them, so 255.255.255.224 is written as /27.",
  },
  {
    id: "t3",
    timestamp: "00:06:40",
    speaker: "Instructor",
    text: "A /27 leaves five host bits. Two to the fifth is thirty-two addresses, and thirty of those are usable for hosts.",
  },
  {
    id: "t4",
    timestamp: "00:09:05",
    speaker: "Instructor",
    text: "Why subtract two? The first address identifies the network and the last one is the broadcast address.",
  },
  {
    id: "t5",
    timestamp: "00:15:22",
    speaker: "Instructor",
    text: "Now the switch side. Ports in VLAN 10 and VLAN 20 can sit on the same switch but never share broadcast traffic.",
  },
  {
    id: "t6",
    timestamp: "00:18:47",
    speaker: "Instructor",
    text: "To let those VLANs talk, traffic has to be routed — with a router-on-a-stick or a layer-3 switch.",
  },
  {
    id: "t7",
    timestamp: "00:24:30",
    speaker: "Instructor",
    text: "Inter-VLAN routing should be deliberate. Permit only the traffic each group actually needs.",
  },
  {
    id: "t8",
    timestamp: "00:31:58",
    speaker: "Instructor",
    text: "For Friday’s lab, plan a /26 per department and map each one to its own VLAN.",
  },
];

export const FIXTURE_SIMULATED_SEGMENTS: string[] = [
  "Good morning. Today’s simulated session reviews subnetting before we move to VLANs.",
  "Start from the prefix. A /26 keeps twenty-six network bits and leaves six for hosts.",
  "Six host bits give sixty-four addresses, and sixty-two of them are usable.",
  "Each department gets its own subnet, and each subnet maps to one VLAN on the switch.",
  "Hosts in different VLANs need a router or a layer-3 switch to reach each other.",
  "That’s the end of the simulated segment. The prepared demo summary is now available.",
];

export const FIXTURE_SUMMARY: LectureSummaryContent = {
  overview:
    "Subnetting organizes IPv4 address space into smaller networks, while VLANs provide logical segmentation on a switch. Routing determines which of those networks are permitted to communicate.",
  keyConcepts: [
    "CIDR prefix length — the count of network bits, e.g. /27 = 255.255.255.224.",
    "Usable hosts = 2^(host bits) − 2 (network and broadcast addresses).",
    "A VLAN is a separate broadcast domain, even on a shared switch.",
    "Inter-VLAN routing uses a router-on-a-stick or a layer-3 switch.",
  ],
  takeaways: [
    "Understand CIDR prefix length.",
    "Calculate usable addresses in common subnets.",
    "Distinguish VLAN segmentation from inter-VLAN routing.",
  ],
  reviewQuestions: [
    "What does a /27 subnet mask indicate?",
    "Why is inter-VLAN routing necessary?",
    "How does a subnet mask affect host capacity?",
  ],
  references: [
    { tag: "NOTES", text: "Your notes — 4 bullet points" },
    { tag: "FILE", text: "Course material — Subnetting Practice Set" },
  ],
};

function isNetworkingCourse(course: Pick<Course, "code" | "name">): boolean {
  return (
    course.code.trim().toUpperCase() === "NET101" ||
    course.name.trim().toLowerCase().includes("networking fundamentals")
  );
}

/**
 * Returns approved Claude Design fixture lectures strictly for Networking Fundamentals (NET101).
 * Other courses intentionally return [] so no arbitrary lectures are invented.
 */
export function getCourseLectures(course: Pick<Course, "id" | "code" | "name">): LectureSession[] {
  if (!isNetworkingCourse(course)) return [];
  const courseCode = course.code || "NET101";
  return [
    {
      id: "ipv4-subnetting-vlan-routing",
      courseId: course.id,
      courseCode,
      title: "IPv4 Subnetting and VLAN Routing",
      phase: "scheduled",
      monthLabel: "NOV",
      dayLabel: "20",
      whenLabel: "Fri, Nov 20, 2026 · 10:00–11:30 AM · Google Meet",
      whenCompact: "Fri, Nov 20 · 10:00–11:30 AM · Google Meet",
      sourceNote: "Meet link from your instructor’s Google Classroom post",
      meetUrl: null,
      hasFixtureMeetLink: true,
      defaultTranscriptState: "available",
      tags: [
        { label: "Scheduled", tone: "info", dot: true },
        { label: "In 2 days", tone: "neutral" },
        { label: "Notes started", tone: "neutral" },
      ],
      mobileTags: [
        { label: "Scheduled", tone: "info", dot: true },
        { label: "In 2 days", tone: "neutral" },
      ],
      actionLabel: "Open companion",
      isFixture: true,
    },
    {
      id: "static-routing-lab-briefing",
      courseId: course.id,
      courseCode,
      title: "Static Routing Lab Briefing",
      phase: "scheduled",
      monthLabel: "NOV",
      dayLabel: "24",
      whenLabel: "Tue, Nov 24, 2026 · 1:00–2:00 PM",
      whenCompact: "Tue, Nov 24 · 1:00–2:00 PM",
      sourceNote: "Scheduled in Google Classroom · no meeting link posted",
      meetUrl: null,
      hasFixtureMeetLink: false,
      noLinkReason: "Your instructor hasn’t posted a Meet link yet.",
      defaultTranscriptState: "available",
      tags: [
        { label: "Scheduled", tone: "info", dot: true },
        { label: "No meeting link yet", tone: "warning" },
      ],
      actionLabel: "Open companion",
      isFixture: true,
    },
    {
      id: "network-addressing-fundamentals",
      courseId: course.id,
      courseCode,
      title: "Network Addressing Fundamentals",
      phase: "ended",
      monthLabel: "NOV",
      dayLabel: "16",
      whenLabel: "Mon, Nov 16, 2026 · 10:00–11:30 AM · Google Meet",
      whenCompact: "Mon, Nov 16 · 10:00–11:30 AM",
      endedAtLabel: "Meeting ended 11:30 AM",
      sourceNote: "Meeting ended · transcript status checked in Google Meet",
      meetUrl: null,
      hasFixtureMeetLink: false,
      defaultTranscriptState: "unavailable",
      tags: [
        { label: "Ended", tone: "neutral" },
        { label: "Notes available", tone: "success", dot: true },
        { label: "Transcript unavailable", tone: "neutral" },
      ],
      actionLabel: "Open companion",
      isFixture: true,
    },
    {
      id: "binary-math-ip-addressing",
      courseId: course.id,
      courseCode,
      title: "Binary Math for IP Addressing",
      phase: "ended",
      monthLabel: "NOV",
      dayLabel: "12",
      whenLabel: "Thu, Nov 12, 2026 · 10:00–11:30 AM · Google Meet",
      whenCompact: "Thu, Nov 12 · 10:00–11:30 AM",
      endedAtLabel: "Meeting ended 11:30 AM",
      sourceNote: "Meeting ended · transcript available from Google Meet",
      meetUrl: null,
      hasFixtureMeetLink: false,
      defaultTranscriptState: "available",
      tags: [
        { label: "Ended", tone: "neutral" },
        { label: "Transcript available", tone: "success", dot: true },
        { label: "Summary available", tone: "success", dot: true },
      ],
      actionLabel: "Review lecture",
      isFixture: true,
    },
  ];
}

export function getLectureFixture(
  course: Pick<Course, "id" | "code" | "name">,
  lectureId: string
): LectureSession | null {
  return getCourseLectures(course).find((lecture) => lecture.id === lectureId) ?? null;
}

export function isKnownFixtureLectureId(lectureId: string): boolean {
  return [
    "ipv4-subnetting-vlan-routing",
    "static-routing-lab-briefing",
    "network-addressing-fundamentals",
    "binary-math-ip-addressing",
  ].includes(lectureId);
}
