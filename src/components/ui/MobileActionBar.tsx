"use client";

import React, { ReactNode } from "react";
import Button from "@/components/common/Button";
import { cn } from "@/lib/utils";

export interface MobileActionBarProps {
  primaryAction?: {
    label: string;
    onClick?: () => void;
    loading?: boolean;
    disabled?: boolean;
    icon?: ReactNode;
    type?: "button" | "submit";
    className?: string;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    disabled?: boolean;
    icon?: ReactNode;
  };
  title?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export default function MobileActionBar({
  primaryAction,
  secondaryAction,
  title,
  subtitle,
  children,
  className,
}: MobileActionBarProps) {
  return (
    <div
      className={cn(
        "fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-2xl p-3 sm:p-4 lg:hidden",
        "pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]",
        className,
      )}
    >
      <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
        {/* Optional Title / Price Area */}
        {(title || subtitle) && (
          <div className="min-w-0 flex-1">
            {typeof title === "string" ? (
              <p className="font-extrabold text-sm sm:text-base text-slate-900 truncate">
                {title}
              </p>
            ) : (
              title
            )}
            {subtitle && (
              <p className="text-[11px] text-slate-500 truncate">
                {subtitle}
              </p>
            )}
          </div>
        )}

        {/* Custom Children or Standard Actions */}
        {children ? (
          <div className="flex-1 flex items-center gap-2 justify-end">
            {children}
          </div>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            {secondaryAction && (
              <Button
                variant="outline"
                size="sm"
                onClick={secondaryAction.onClick}
                disabled={secondaryAction.disabled}
                leftIcon={secondaryAction.icon}
                className="text-xs font-bold min-h-[44px]"
              >
                {secondaryAction.label}
              </Button>
            )}

            {primaryAction && (
              <Button
                variant="primary"
                size="md"
                type={primaryAction.type || "button"}
                onClick={primaryAction.onClick}
                disabled={primaryAction.disabled}
                loading={primaryAction.loading}
                leftIcon={primaryAction.icon}
                className={cn("text-xs sm:text-sm font-extrabold min-h-[44px] px-5", primaryAction.className)}
              >
                {primaryAction.label}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
