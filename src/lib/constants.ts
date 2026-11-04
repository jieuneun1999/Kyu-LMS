import {
  SoftHomeIcon,
  SoftTaskIcon,
  SoftBookIcon,
  SoftBellIcon,
} from "@/components/atoms";

export const NAV_ITEMS = [
  { label: "Home", href: "/home", icon: SoftHomeIcon },
  { label: "My Work", href: "/work", icon: SoftTaskIcon },
  { label: "Courses", href: "/courses", icon: SoftBookIcon },
  { label: "Updates", href: "/updates", icon: SoftBellIcon },
] as const;

export const DEMO_REFERENCE_DATE = new Date("2026-10-24T15:00:00+08:00");

/**
 * Authoritative Demo Student Profile
 */
export const DEMO_STUDENT = {
  fullName: "Heaven Lee",
  firstName: "Heaven",
  lastName: "Lee",
  initials: "HL",
  email: "czrnaworks@gmail.com",
  studentNumber: "25-0250",
  institution: "Quezon City University",
  department: "Department of Information Technology",
} as const;

export const DEMO_STUDENT_NAME = DEMO_STUDENT.fullName;
export const DEMO_STUDENT_FIRST_NAME = DEMO_STUDENT.firstName;
export const DEMO_STUDENT_EMAIL = DEMO_STUDENT.email;
export const DEMO_STUDENT_NUMBER = DEMO_STUDENT.studentNumber;
export const DEMO_STUDENT_INITIALS = DEMO_STUDENT.initials;

export const DEMO_WORKSPACE_LABEL = "Demo workspace";
