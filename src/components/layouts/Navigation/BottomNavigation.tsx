"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Home,
  LayoutGrid,
  FileText,
  User,
  LayoutDashboard,
  FolderCheck,
  Calendar,
  PhoneCall,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomNavItem {
  label: string;
  href?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badge?: number | string;
  onClick?: () => void;
  matchPrefix?: boolean;
}

interface BottomNavigationProps {
  onOpenMobileMenu?: () => void;
  className?: string;
}

export default function BottomNavigation({
  onOpenMobileMenu,
  className,
}: BottomNavigationProps) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const userRole = (session?.user as { role?: string } | undefined)?.role;
  const isAdmin = userRole === "ADMIN";
  const isAuthenticated = Boolean(session?.user);

  const isAdminSection = pathname.startsWith("/admin");
  const isDashboardSection = pathname.startsWith("/dashboard");

  // Determine navigation item set based on active route context
  const navItems: BottomNavItem[] = React.useMemo(() => {
    if (isAdminSection) {
      return [
        {
          label: "Overview",
          href: "/admin",
          icon: LayoutDashboard,
          matchPrefix: false,
        },
        {
          label: "Queue",
          href: "/admin/applications",
          icon: FileText,
          matchPrefix: true,
        },
        {
          label: "Vault",
          href: "/admin/documents",
          icon: FolderCheck,
          matchPrefix: true,
        },
        {
          label: "CRM",
          href: "/admin/crm",
          icon: User,
          matchPrefix: true,
        },
        {
          label: "More",
          icon: Menu,
          onClick: onOpenMobileMenu,
        },
      ];
    }

    if (isDashboardSection) {
      return [
        {
          label: "Home",
          href: "/dashboard",
          icon: LayoutDashboard,
          matchPrefix: false,
        },
        {
          label: "Filings",
          href: "/dashboard/applications",
          icon: FileText,
          matchPrefix: true,
        },
        {
          label: "Vault",
          href: "/dashboard/documents",
          icon: FolderCheck,
          matchPrefix: true,
        },
        {
          label: "Calendar",
          href: "/dashboard/calendar",
          icon: Calendar,
          matchPrefix: true,
        },
        {
          label: "More",
          icon: Menu,
          onClick: onOpenMobileMenu,
        },
      ];
    }

    // Public website navigation
    return [
      {
        label: "Home",
        href: "/",
        icon: Home,
        matchPrefix: false,
      },
      {
        label: "Services",
        href: "/services",
        icon: LayoutGrid,
        matchPrefix: true,
      },
      {
        label: "Filings",
        href: isAuthenticated ? "/dashboard/applications" : "/applications",
        icon: FileText,
        matchPrefix: true,
      },
      {
        label: "Contact",
        href: "/contact",
        icon: PhoneCall,
        matchPrefix: true,
      },
      {
        label: isAuthenticated ? (isAdmin ? "Admin" : "Profile") : "Sign In",
        href: isAuthenticated ? (isAdmin ? "/admin" : "/profile") : "/login",
        icon: User,
        matchPrefix: true,
      },
    ];
  }, [isAdminSection, isDashboardSection, isAuthenticated, isAdmin, onOpenMobileMenu]);

  const isItemActive = (item: BottomNavItem) => {
    if (!item.href) return false;
    if (item.href === "/" || item.href === "/admin" || item.href === "/dashboard") {
      return pathname === item.href;
    }
    return item.matchPrefix ? pathname.startsWith(item.href) : pathname === item.href;
  };

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className={cn(
        "fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-lg lg:hidden transition-transform duration-200",
        "pb-[env(safe-area-inset-bottom,0px)]",
        className,
      )}
    >
      <div className="flex h-16 items-center justify-around px-1 max-w-lg mx-auto">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const active = isItemActive(item);

          const content = (
            <div className="relative flex flex-col items-center justify-center gap-1 w-full py-1">
              <div
                className={cn(
                  "flex items-center justify-center size-8 rounded-full transition-all duration-200",
                  active
                    ? "bg-primary-light text-primary scale-105"
                    : "text-slate-500 hover:text-slate-800",
                )}
              >
                <Icon size={19} className="shrink-0" />
              </div>
              <span
                className={cn(
                  "text-[10px] font-bold tracking-tight truncate max-w-[58px] transition-colors",
                  active ? "text-primary font-extrabold" : "text-slate-500",
                )}
              >
                {item.label}
              </span>

              {/* Active Indicator Bar */}
              {active && (
                <span className="absolute -bottom-1 h-0.5 w-6 rounded-full bg-primary" />
              )}
            </div>
          );

          if (item.onClick) {
            return (
              <button
                key={`btn-${index}`}
                type="button"
                onClick={item.onClick}
                className="flex-1 flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
                aria-label={item.label}
              >
                {content}
              </button>
            );
          }

          return (
            <Link
              key={item.href || `link-${index}`}
              href={item.href || "#"}
              className="flex-1 flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
              aria-current={active ? "page" : undefined}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
