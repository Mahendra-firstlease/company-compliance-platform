import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  error?: boolean | string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", leftIcon, rightIcon, error, ...props }, ref) => {
    const inputElement = (
      <input
        ref={ref}
        type={type}
        aria-invalid={Boolean(error)}
        className={cn(
          "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 sm:py-3 text-sm min-h-[44px] text-slate-900 placeholder:text-slate-400 outline-none transition duration-150",
          "focus:border-primary focus:ring-2 focus:ring-primary/20",
          "disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed",
          leftIcon && "pl-10",
          rightIcon && "pr-10",
          error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20",
          className,
        )}
        {...props}
      />
    );

    if (leftIcon || rightIcon) {
      return (
        <div className="relative w-full">
          {leftIcon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex items-center justify-center size-4 shrink-0">
              {leftIcon}
            </div>
          )}
          {inputElement}
          {rightIcon && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 flex items-center justify-center size-4 shrink-0">
              {rightIcon}
            </div>
          )}
        </div>
      );
    }

    return inputElement;
  },
);

Input.displayName = "Input";

export default Input;