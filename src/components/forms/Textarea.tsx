import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  rows?: number;
  error?: boolean | string;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, rows = 4, error, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={Boolean(error)}
        className={cn(
          "flex w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900",
          "placeholder:text-slate-400",
          "outline-none transition-all duration-200",
          "focus:border-primary focus:ring-2 focus:ring-primary/20",
          "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70",
          error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20",
          "resize-y min-h-[80px]",
          className,
        )}
        {...props}
      />
    );
  },
);

Textarea.displayName = "Textarea";

export default Textarea;
