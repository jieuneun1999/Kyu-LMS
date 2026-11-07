"use client";

import { createContext, useContext } from "react";
import type { authenticatedStudent } from "@/server/auth/identity";

type Student = NonNullable<Awaited<ReturnType<typeof authenticatedStudent>>>;
const StudentContext = createContext<Student | null>(null);

export function StudentProvider({ student, children }: { student: Student; children: React.ReactNode }) {
  return <StudentContext.Provider value={student}>{children}</StudentContext.Provider>;
}

export function useStudent() {
  const student = useContext(StudentContext);
  if (!student) throw new Error("Student identity requires an authenticated server boundary.");
  return student;
}
