import {
  SoftHomeIcon,
  SoftTaskIcon,
  SoftBookIcon,
} from "@/components/atoms";

export const NAV_ITEMS = [
  { label: "Home", href: "/home", icon: SoftHomeIcon },
  { label: "My Work", href: "/work", icon: SoftTaskIcon },
  { label: "Courses", href: "/courses", icon: SoftBookIcon },
] as const;
