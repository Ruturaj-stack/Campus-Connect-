import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] text-sm font-bold cursor-pointer transition-[transform,box-shadow,background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-(--primary-strong) text-[var(--primary-foreground)] border border-[#096B65] shadow-[0_3px_0_#085E59] hover:-translate-y-px hover:shadow-[0_4px_0_#085E59] active:translate-y-0.5 active:shadow-none dark:border-[#1A8A82] dark:shadow-[0_3px_0_#178A82] dark:hover:shadow-[0_4px_0_#178A82]",
        destructive:
          "bg-destructive text-destructive-foreground border border-[#B83A30] shadow-[0_3px_0_#A0332A] hover:-translate-y-px hover:shadow-[0_4px_0_#A0332A] active:translate-y-0.5 active:shadow-none",
        outline:
          "border border-border bg-card text-foreground shadow-none hover:bg-secondary hover:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground border border-border shadow-none hover:bg-[#DCEDEA] dark:hover:bg-[#204243]",
        ghost: "text-foreground hover:bg-secondary hover:text-foreground shadow-none",
        link: "text-(--primary-strong) underline-offset-4 hover:underline shadow-none px-0 h-auto",
      },
      size: {
        default: "h-11 px-5 py-2.5",
        sm: "h-9 rounded-[10px] px-3.5 text-xs",
        lg: "h-12 rounded-[12px] px-7 text-base",
        icon: "h-10 w-10",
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

