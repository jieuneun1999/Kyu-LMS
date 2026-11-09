import { cn } from "@/lib/utils";

interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
}

export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <div
      className={cn(
        "w-full px-4 sm:px-6 py-6 md:px-10 md:py-8",
        className
      )}
    >
      {children}
    </div>
  );
}
