import { ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { EmptyIllustration } from "@/components/campus/illustrations";

export function Empty({
  title,
  description,
  action = "Explore rooms",
  to = "/explore",
}: {
  title: string;
  description: string;
  action?: string;
  to?: "/explore" | "/auth" | "/dashboard" | "/roommates";
}) {
  return (
    <div className="empty-state">
      <EmptyIllustration className="empty-illustration text-[var(--text)]" />
      <h3>{title}</h3>
      <p>{description}</p>
      <Button asChild>
        <Link to={to}>
          {action}
          <ArrowUpRight />
        </Link>
      </Button>
    </div>
  );
}

export const EmptyState = Empty;
