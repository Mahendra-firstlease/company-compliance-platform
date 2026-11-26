"use client";

import React, { ReactNode, HTMLAttributes, ButtonHTMLAttributes } from "react";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  Loader2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import Button from "@/components/common/Button";
import { NotificationVariant } from "@/types/notification";

// --- Notification Title ---
export interface NotificationTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
}

export function NotificationTitle({ className, children, ...props }: NotificationTitleProps) {
  return (
    <h4
      className={cn("text-xs sm:text-sm font-semibold text-slate-900 tracking-tight leading-snug", className)}
      {...props}
    >
      {children}
    </h4>
  );
}

// --- Notification Description ---
export interface NotificationDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  className?: string;
  children: ReactNode;
}

export function NotificationDescription({ className, children, ...props }: NotificationDescriptionProps) {
  return (
    <p className={cn("text-xs text-slate-500 font-normal leading-relaxed mt-0.5 break-words", className)} {...props}>
      {children}
    </p>
  );
}

// --- Notification Action ---
export interface NotificationActionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function NotificationAction({ children, ...props }: NotificationActionProps) {
  return (
    <Button
      size="sm"
      variant="outline"
      className="h-6.5 px-2.5 text-[11px] font-semibold rounded-md border-slate-200 text-slate-700 hover:text-primary hover:border-primary/40 hover:bg-primary-light/30 transition-all shadow-3xs cursor-pointer active:scale-95"
      {...props}
    >
      {children}
    </Button>
  );
}

// --- Notification Close ---
export interface NotificationCloseProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
}

export function NotificationClose({ className, ...props }: NotificationCloseProps) {
  return (
    <button
      type="button"
      className={cn(
        "size-6 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 transition-colors cursor-pointer shrink-0 ml-auto active:scale-95",
        className,
      )}
      aria-label="Dismiss notification"
      {...props}
    >
      <X size={14} />
    </button>
  );
}

// --- Notification Progress ---
export interface NotificationProgressProps {
  variant?: NotificationVariant;
  className?: string;
}

const variantProgressColors: Record<NotificationVariant, string> = {
  success: "bg-emerald-500",
  error: "bg-rose-500",
  warning: "bg-amber-500",
  info: "bg-primary",
  loading: "bg-slate-400",
};

export function NotificationProgress({ variant = "info", className }: NotificationProgressProps) {
  return (
    <div className={cn("h-[2px] w-full overflow-hidden bg-slate-100", className)}>
      <div className={cn("h-full w-full origin-left animate-pulse", variantProgressColors[variant])} />
    </div>
  );
}

// --- Notification Icon ---
export interface NotificationIconProps {
  variant: NotificationVariant;
  icon?: ReactNode;
  className?: string;
}

const variantStyles: Record<
  NotificationVariant,
  {
    icon: ReactNode;
    iconColor: string;
    badgeBg: string;
  }
> = {
  success: {
    icon: <CheckCircle2 size={16} />,
    iconColor: "text-emerald-600",
    badgeBg: "bg-emerald-50 ring-1 ring-emerald-500/20",
  },
  error: {
    icon: <AlertCircle size={16} />,
    iconColor: "text-rose-600",
    badgeBg: "bg-rose-50 ring-1 ring-rose-500/20",
  },
  warning: {
    icon: <AlertTriangle size={16} />,
    iconColor: "text-amber-600",
    badgeBg: "bg-amber-50 ring-1 ring-amber-500/20",
  },
  info: {
    icon: <Info size={16} />,
    iconColor: "text-primary",
    badgeBg: "bg-primary-light ring-1 ring-primary/20",
  },
  loading: {
    icon: <Loader2 size={16} className="animate-spin" />,
    iconColor: "text-slate-500",
    badgeBg: "bg-slate-100 ring-1 ring-slate-200",
  },
};

export function NotificationIcon({ variant, icon, className }: NotificationIconProps) {
  const currentVariant = variantStyles[variant] || variantStyles.info;
  return (
    <div
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full transition-colors",
        currentVariant.badgeBg,
        currentVariant.iconColor,
        className,
      )}
    >
      {icon ?? currentVariant.icon}
    </div>
  );
}

// --- Main Notification Component ---
export interface NotificationProps {
  id?: string | number;
  variant?: NotificationVariant;
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
  onClose?: () => void;
  showCloseButton?: boolean;
  showProgress?: boolean;
  className?: string;
  children?: ReactNode;
}

export default function Notification({
  variant = "info",
  title,
  description,
  icon,
  action,
  onClose,
  showCloseButton = true,
  showProgress = false,
  className,
  children,
}: NotificationProps) {
  const hasSubtitle = Boolean(description || children || action);

  return (
    <div
      className={cn(
        "relative w-full sm:w-[356px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200/80 bg-white/98 backdrop-blur-md shadow-md shadow-slate-900/5 ring-1 ring-black/5 transition-all duration-200",
        className,
      )}
    >
      <div
        className={cn(
          "flex gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5",
          hasSubtitle ? "items-start" : "items-center",
        )}
      >
        <NotificationIcon variant={variant} icon={icon} />

        <div className="flex-1 min-w-0">
          {title && <NotificationTitle>{title}</NotificationTitle>}

          {description && (
            <NotificationDescription>{description}</NotificationDescription>
          )}

          {children}

          {action && (
            <div className="pt-2">
              <NotificationAction onClick={action.onClick}>
                {action.label}
              </NotificationAction>
            </div>
          )}
        </div>

        {showCloseButton && (
          <NotificationClose
            onClick={onClose}
            className={hasSubtitle ? "-mt-0.5" : ""}
          />
        )}
      </div>

      {showProgress && <NotificationProgress variant={variant} />}
    </div>
  );
}
