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
    <div className="empty-state">
      <div className="empty-icon">
        <House size={27} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <Button variant="outline" asChild>
        <Link to={to}>
          {action}
          <ArrowUpRight />
        </Link>
      </Button>
    </div>
  );
}
