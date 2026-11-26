"use client";

import { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 touch-manipulation cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white hover:bg-primary-hover active:scale-[0.98]",
        secondary: "bg-primary-light text-primary hover:bg-primary-border active:scale-[0.98]",
        outline: "border border-primary text-primary bg-white hover:bg-primary-light active:scale-[0.98]",
        ghost: "bg-transparent text-primary hover:bg-primary-light active:scale-[0.98]",
        danger: "bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.98] focus:ring-rose-500",
        success: "bg-emerald-600 text-white hover:bg-emerald-700 active:scale-[0.98] focus:ring-emerald-500",
        link: "bg-transparent text-primary hover:underline underline-offset-4 p-0 h-auto min-h-0",
      },
      size: {
        sm: "h-9 px-4 text-xs sm:text-sm min-h-[40px] sm:min-h-9",
        md: "h-11 px-5 py-2.5 text-sm sm:text-base min-h-[44px]",
        lg: "h-12 px-6 py-3 text-base sm:text-lg min-h-[48px]",
      },
      rounded: {
        sm: "rounded",
        md: "rounded-md",
        lg: "rounded-lg",
        full: "rounded-full",
      },
      fullWidth: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      rounded: "md",
      fullWidth: false,
    },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  label?: string;
  children?: ReactNode;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  loading?: boolean;
}

export default function Button({
  label,
  children,
  leftIcon,
  rightIcon,
  size,
  variant,
  loading = false,
  fullWidth,
  rounded,
  className,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size, rounded, fullWidth }), className)}
      {...props}
    >
      {loading ? (
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <>
          {leftIcon}
          {children ?? label}
          {rightIcon}
        </>
      )}
    </button>
  );
}

export { buttonVariants };