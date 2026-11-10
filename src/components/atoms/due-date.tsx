"use client";
import { cn } from "@/lib/utils";
import { useStudentNow } from "@/components/auth/student-provider";
import { academicDate, manilaDay } from "@/features/academic-items/schedule";
interface DueDateProps {date:Date;variant?:"relative"|"absolute";referenceDate?:Date;className?:string;}
export function DueDate({date,variant="relative",referenceDate,className}:DueDateProps) {
  const clock=useStudentNow();
  const now=referenceDate ?? clock;
  const today=manilaDay(now);
  const due=manilaDay(date);
  const tomorrow=manilaDay(new Date(now.getTime()+86400000));
  const text=variant==="absolute" ? academicDate(date,{month:"short",day:"numeric",year:"numeric"}) : due===today ? "Due today" : due===tomorrow ? "Due tomorrow" : date<now ? "Overdue" : academicDate(date,{month:"short",day:"numeric"});
  const color=variant==="absolute" ? "text-muted" : due===today ? "text-warning font-medium" : date<now ? "text-danger font-medium" : "text-muted";
  return <time dateTime={date.toISOString()} title={academicDate(date,{dateStyle:"medium",timeStyle:"short"})+" Asia/Manila"} className={cn("text-xs tabular-nums",color,className)}>{text}</time>;
}
