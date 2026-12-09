import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type SectionHeaderProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  actionLabel?: string;
  actionTo?: "/explore" | "/roommates" | "/how-it-works" | "/about" | "/auth" | "/dashboard";
  align?: "left" | "center";
  className?: string;
  children?: ReactNode;
};

export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  actionLabel,
  actionTo,
  align = "left",
  className,
  children,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "section-header",
        align === "center" && "flex-col items-center text-center",
        className,
      )}
    >
      <div className={cn(align === "center" && "max-w-[640px]")}>
        {eyebrow ? <span className={cn("eyebrow", align === "center" && "justify-center")}>{eyebrow}</span> : null}
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
        {children}
      </div>
      {action ? <div className="shrink-0">{action}</div> : actionLabel && actionTo ? (
        <Link to={actionTo}>
          {actionLabel}
          <ArrowUpRight size={15} />
        </Link>
      ) : null}
    </div>
  );
}
