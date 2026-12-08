import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type TagTone = "neutral" | "teal" | "coral" | "success" | "warning" | "danger";

const toneClass: Record<TagTone, string> = {
  neutral: "tag-neutral",
  teal: "tag-teal",
  coral: "tag-coral",
  success: "tag-success",
  warning: "tag-warning",
  danger: "tag-danger",
};

export function Tag({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: TagTone;
  className?: string;
}) {
  return <span className={cn("tag", toneClass[tone], className)}>{children}</span>;
}
