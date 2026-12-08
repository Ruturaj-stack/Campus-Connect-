import type { ReactNode } from "react";

export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  align = "left",
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "mx-auto mb-12 max-w-2xl text-center" : "section-header"}>
      <div>
        {eyebrow ? (
          <span className={align === "center" ? "eyebrow justify-center" : "eyebrow"}>
            {eyebrow}
          </span>
        ) : null}
        <h2 className={align === "center" ? "mt-3 mb-2.5" : undefined}>{title}</h2>
        {description ? (
          <p className={align === "center" ? "mx-auto mb-0 max-w-xl text-base" : undefined}>
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
