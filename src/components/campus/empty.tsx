import { House, ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function Empty({
  title,
  description,
  action = "Explore accommodation",
  to = "/explore",
}: {
  title: string;
  description: string;
  action?: string;
  to?: "/explore" | "/auth" | "/dashboard" | "/roommates";
}) {
  return (
    <div className="empty-state rounded-[16px] border border-border bg-card px-6 py-12 text-center">
      <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full border border-border bg-secondary text-[var(--primary-strong)]">
        <House size={26} strokeWidth={1.6} />
      </div>
      <h3 className="mb-2 text-[22px] font-bold text-foreground">{title}</h3>
      <p className="mx-auto mb-6 max-w-[440px] text-sm text-muted-foreground">{description}</p>
      <Button variant="outline" asChild>
        <Link to={to}>
          {action}
          <ArrowUpRight />
        </Link>
      </Button>
    </div>
  );
}

export const EmptyState = Empty;

