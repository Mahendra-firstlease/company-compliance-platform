"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Home, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  separator?: React.ReactNode;
  showHomeIcon?: boolean;
  className?: string;
}

export default function Breadcrumb({
  items,
  separator = <ChevronRight size={14} className="text-slate-400 shrink-0" />,
  showHomeIcon = true,
  className,
}: BreadcrumbProps) {
  if (!items || items.length === 0) return null;

  const previousItem = items.length > 1 ? items[items.length - 2] : null;
  const currentItem = items[items.length - 1];

  return (
    <nav aria-label="Breadcrumb" className={cn("py-2", className)}>
      {/* Mobile Compact View (< sm): Back to parent or compact route */}
      <div className="flex sm:hidden items-center gap-1.5 text-xs font-semibold">
        {previousItem && previousItem.href ? (
          <Link
            href={previousItem.href}
            className="inline-flex items-center gap-1 py-1 px-2 -ml-2 rounded-lg text-slate-600 hover:text-primary hover:bg-slate-100 transition-colors cursor-pointer min-h-[36px]"
          >
            <ChevronLeft size={15} className="text-slate-400 shrink-0" />
            <span className="truncate max-w-[200px]">Back to {previousItem.label}</span>
          </Link>
        ) : (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 py-1 px-2 -ml-2 rounded-lg text-slate-600 hover:text-primary transition-colors cursor-pointer min-h-[36px]"
          >
            <Home size={14} className="text-slate-400" />
            <span>Home</span>
          </Link>
        )}
      </div>

      {/* Desktop Full View (sm+): Full Breadcrumb Trail */}
      <ol className="hidden sm:flex items-center flex-wrap gap-x-2 text-xs font-semibold text-slate-500">
        {/* Optional Home Icon Link */}
        {showHomeIcon && (
          <li className="flex items-center">
            <Link
              href="/"
              className="flex items-center text-slate-400 hover:text-primary transition-colors"
            >
              <Home size={14} />
              <span className="sr-only">Home</span>
            </Link>
          </li>
        )}

        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={index} className="flex items-center gap-x-2">
              {/* Render Separator if it is not the very first element (or after home icon) */}
              {(showHomeIcon || index > 0) && separator}

              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="hover:text-primary text-slate-500 transition-colors"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className="text-slate-900 font-semibold truncate max-w-xs md:max-w-md"
                  aria-current={isLast ? "page" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
