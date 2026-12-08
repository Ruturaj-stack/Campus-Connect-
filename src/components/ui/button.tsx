import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[12px] text-sm font-bold transition-[transform,background-color,border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border border-[var(--primary-strong)] bg-[var(--primary-strong)] text-[var(--primary-foreground)] shadow-[var(--shadow-press)] hover:-translate-y-px hover:shadow-[0_4px_0_var(--primary-strong)] active:translate-y-[2px] active:shadow-none",
        secondary:
          "border-[1.5px] border-[var(--text)] bg-transparent text-[var(--text)] hover:bg-[var(--surface-2)] active:translate-y-px",
        outline:
          "border border-[var(--border-strong)] bg-transparent text-[var(--text)] hover:border-[var(--primary)] hover:bg-[var(--surface-2)] active:translate-y-px",
        ghost:
          "border border-transparent text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]",
        destructive:
          "bg-[var(--destructive)] text-[var(--destructive-foreground)] hover:brightness-95 active:translate-y-px",
        link: "text-[var(--primary-strong)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-[10px] px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
