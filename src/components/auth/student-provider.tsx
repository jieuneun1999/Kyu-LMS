"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { authenticatedStudent } from "@/server/auth/identity";

type Student = NonNullable<Awaited<ReturnType<typeof authenticatedStudent>>>;
const StudentContext = createContext<Student | null>(null);
const ClockContext = createContext<string | null>(null);

export function StudentProvider({ student, initialNow, children }: { student: Student; initialNow: string; children: React.ReactNode }) {
  const [now,setNow]=useState(initialNow);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date().toISOString()),60000);return ()=>window.clearInterval(timer);},[]);
  return <StudentContext.Provider value={student}><ClockContext.Provider value={now}>{children}</ClockContext.Provider></StudentContext.Provider>;
}

export function useStudentNow() {
  const now=useContext(ClockContext);
  if(!now)throw new Error("Workspace clock requires the authenticated boundary.");
  return new Date(now);
}

export function useStudent() {
  const student = useContext(StudentContext);
  if (!student) throw new Error("Student identity requires an authenticated server boundary.");
  return student;
}
