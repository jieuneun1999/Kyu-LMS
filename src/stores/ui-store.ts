import { create } from "zustand";

export interface AIContext {
  title: string;
  itemId?: string;
  lectureId?: string;
  recordingId?: string;
  courseId?: string;
  courseCode?: string;
  url?: string;
  sourceNote?: string;
}

interface UIStore {
  // Sidebar
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  // Courses tree dropdown state (persisted)
  coursesOpen: boolean;
  setCoursesOpen: (open: boolean) => void;
  toggleCoursesOpen: () => void;

  // Teacher My Classes tree dropdown state (persisted independently)
  teacherClassesOpen: boolean;
  setTeacherClassesOpen: (open: boolean) => void;
  toggleTeacherClassesOpen: () => void;

  // Teacher classroom assignment modal (triggered from Teacher Workspace or tray)
  teacherAssignmentModalOpen: boolean;
  setTeacherAssignmentModalOpen: (open: boolean) => void;

  // Search dialog (U01)
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  // AI drawer (S09)
  aiDrawerOpen: boolean;
  setAIDrawerOpen: (open: boolean) => void;
  /** False for professor-only accounts: the student study assistant is not offered to them. */
  assistantEnabled: boolean;
  setAssistantEnabled: (enabled: boolean) => void;
  aiContext: AIContext | null;
  setAIContext: (context: AIContext | null) => void;
  openAIWithContext: (context?: AIContext | null) => void;

  // Personal task sheet (U02)
  taskSheetOpen: boolean;
  editingTaskId: string | null;
  editTask: (itemId: string) => void;
  setTaskSheetOpen: (open: boolean) => void;

  // Active detail item
  activeItemId: string | null;
  setActiveItemId: (id: string | null) => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: true,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

  coursesOpen: true,
  setCoursesOpen: (open) => {
    set({ coursesOpen: open });
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("qcu-courses-open", String(open));
      } catch {}
    }
  },
  toggleCoursesOpen: () =>
    set((state) => {
      const next = !state.coursesOpen;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("qcu-courses-open", String(next));
        } catch {}
      }
      return { coursesOpen: next };
    }),

  teacherClassesOpen: true,
  setTeacherClassesOpen: (open) => {
    set({ teacherClassesOpen: open });
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("kyu-teacher-classes-open", String(open));
      } catch {}
    }
  },
  toggleTeacherClassesOpen: () =>
    set((state) => {
      const next = !state.teacherClassesOpen;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("kyu-teacher-classes-open", String(next));
        } catch {}
      }
      return { teacherClassesOpen: next };
    }),

  teacherAssignmentModalOpen: false,
  setTeacherAssignmentModalOpen: (open) => set({ teacherAssignmentModalOpen: open }),

  searchOpen: false,
  setSearchOpen: (open) => set({ searchOpen: open }),

  aiDrawerOpen: false,
  setAIDrawerOpen: (open) => set(state => ({ aiDrawerOpen: open && state.assistantEnabled })),
  assistantEnabled: true,
  setAssistantEnabled: (enabled) => set(state => ({ assistantEnabled: enabled, aiDrawerOpen: enabled && state.aiDrawerOpen })),
  aiContext: null,
  setAIContext: (context) => set({ aiContext: context }),
  openAIWithContext: (context) =>
    set(state => state.assistantEnabled ? {
      aiDrawerOpen: true,
      aiContext: context !== undefined ? context : null,
    } : {}),

  taskSheetOpen: false,
  editingTaskId: null,
  editTask: (itemId) => set({ taskSheetOpen: true, editingTaskId: itemId }),
  setTaskSheetOpen: (open) => set({ taskSheetOpen: open, editingTaskId: null }),

  activeItemId: null,
  setActiveItemId: (id) => set({ activeItemId: id }),
}));
