import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("animate-pulse rounded-[12px] bg-[#DCEDEA] dark:bg-[#1E3A3B]", className)} {...props} />;
}

export { Skeleton };
