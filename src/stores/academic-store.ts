import { create } from "zustand";
import type { AcademicItem, PersonalProgress, ItemSource } from "@/features/academic-items/types";
import type { Course } from "@/features/courses/types";
import type { ActivityEvent } from "@/features/updates/types";
import { DEMO_ITEMS } from "@/features/academic-items/mock-data";
import { DEMO_COURSES } from "@/features/courses/mock-data";
import { DEMO_EVENTS } from "@/features/updates/mock-data";

interface AcademicFilters {
  source: ItemSource | "all";
  personalStatus: PersonalProgress | "all";
  courseId: string | "all";
}

interface AcademicStore {
  // Data
  items: AcademicItem[];
  courses: Course[];
  events: ActivityEvent[];

  // Filters (My Work)
  filters: AcademicFilters;
  viewMode: "list" | "calendar";

  // Actions
  setFilter: <K extends keyof AcademicFilters>(key: K, value: AcademicFilters[K]) => void;
  setViewMode: (mode: "list" | "calendar") => void;
  updatePersonalProgress: (itemId: string, status: PersonalProgress) => void;
  markEventRead: (eventId: string) => void;
}

export const useAcademicStore = create<AcademicStore>((set) => ({
  // Initialize with mock data
  items: DEMO_ITEMS,
  courses: DEMO_COURSES,
  events: DEMO_EVENTS,

  // Default filters
  filters: {
    source: "all",
    personalStatus: "all",
    courseId: "all",
  },
  viewMode: "list",

  // Actions
  setFilter: (key, value) =>
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    })),

  setViewMode: (mode) => set({ viewMode: mode }),

  updatePersonalProgress: (itemId, status) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === itemId ? { ...item, personalProgress: status } : item
      ),
    })),

  markEventRead: (eventId) =>
    set((state) => ({
      events: state.events.map((event) =>
        event.id === eventId ? { ...event, isRead: true } : event
      ),
    })),
}));
