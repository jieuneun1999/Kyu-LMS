import { cn } from "@/lib/utils";
import Link from "next/link";

interface SectionHeadingProps {
  title: string;
  action?: { label: string; href: string };
  className?: string;
}

export function SectionHeading({
  title,
  action,
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn("flex items-center justify-between", className)}>
      <h2 className="text-sm font-semibold uppercase tracking-wider text-faint">
        {title}
      </h2>
      {action && (
        <Link
          href={action.href}
          className="text-xs font-medium text-campus-blue hover:underline"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
