"use client";

import React from "react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ChevronLeft, ChevronRight, LogOut, Home, X } from "lucide-react";
import { SidebarItem } from "@/types/sidebar";
import { signOut } from "next-auth/react";
import { notify } from "@/lib/notify";
import CompanyLogo from "@/components/common/CompanyLogo";

interface DashboardSidebarProps {
  menuItems: SidebarItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  mobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export default function DashboardSidebar({
  menuItems,
  activeTab,
  onTabChange,
  mobileMenuOpen,
  onCloseMobileMenu,
  isCollapsed,
  onToggleCollapse,
}: DashboardSidebarProps) {
  const handleLogout = async () => {
    try {
      notify.loading({
        title: "Signing out...",
        description: "Clearing session data.",
      });
      await signOut({ redirect: false });
      window.location.href = "/";
    } catch (err) {
      console.error("Logout error:", err);
      notify.error({
        title: "Sign Out Failed",
        description: "Unable to complete sign out. Please check your connection.",
      });
    }
  };

  return (
    <aside
      className={cn(
        "bg-white flex flex-col justify-between overflow-x-hidden",
        // Mobile Drawer Classes (Slide-in from left with smooth transition)
        "fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] shadow-2xl transition-transform duration-300 ease-in-out",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full",
        // Desktop Static Sidebar Classes
        "lg:static lg:z-20 lg:translate-x-0 lg:shadow-none lg:border-r lg:border-slate-200 lg:shrink-0",
        isCollapsed
          ? "lg:w-16 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)]"
          : "lg:w-64 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)]"
      )}
    >
      {/* Mobile Drawer Header with Close Button */}
      <div className="flex items-center justify-between p-4 border-b border-slate-100 lg:hidden shrink-0">
        <CompanyLogo priority={false} />
        <button
          onClick={onCloseMobileMenu}
          className="size-9 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer min-h-[44px] min-w-[44px]"
          aria-label="Close navigation drawer"
        >
          <X size={18} />
        </button>
      </div>

      {/* Top: Menu Items */}
      <div
        className={cn(
          "p-3 space-y-1.5 flex-1 overflow-y-auto overflow-x-hidden",
          isCollapsed && !mobileMenuOpen ? "px-2" : ""
        )}
      >
        <nav className="space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  onCloseMobileMenu();
                }}
                className={cn(
                  "w-full flex items-center rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                  // Selected classes
                  isActive
                    ? "bg-primary text-white shadow-sm shadow-primary/20"
                    : "text-slate-500 hover:bg-slate-100/75 hover:text-primary",
                  // Padding depending on collapse state
                  isCollapsed && !mobileMenuOpen
                    ? "justify-center py-3 px-2 min-h-[44px]"
                    : "px-3.5 py-3 min-h-[44px]"
                )}
                title={isCollapsed && !mobileMenuOpen ? item.label : undefined}
              >
                <Icon size={16} className="shrink-0" />

                {/* Text Label: Hidden on collapsed desktop */}
                {(!isCollapsed || mobileMenuOpen) && (
                  <span className="ml-3 truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Home Link, Logout & Collapse Toggle */}
      <div className="border-t border-slate-100 p-2.5 space-y-2 overflow-x-hidden">
        <Link
          href="/"
          className={cn(
            "w-full flex items-center rounded-lg text-xs font-semibold text-slate-600 hover:text-primary hover:bg-slate-100 transition-colors cursor-pointer",
            isCollapsed && !mobileMenuOpen
              ? "justify-center py-2.5 px-2"
              : "px-3 py-2 border border-slate-200/60 bg-slate-50/50"
          )}
          title={isCollapsed && !mobileMenuOpen ? "Home Page" : undefined}
        >
          <Home size={16} className="shrink-0 text-slate-500" />
          {(!isCollapsed || mobileMenuOpen) && (
            <span className="ml-2.5 truncate">Home Page</span>
          )}
        </Link>
        <button
          onClick={handleLogout}
          className={cn(
            "w-full flex items-center rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer",
            isCollapsed && !mobileMenuOpen
              ? "justify-center py-2.5 px-2"
              : "px-3 py-2 border border-red-100 bg-red-50/50"
          )}
          title={isCollapsed && !mobileMenuOpen ? "Sign Out" : undefined}
        >
          <LogOut size={16} className="shrink-0 text-red-500" />
          {(!isCollapsed || mobileMenuOpen) && (
            <span className="ml-2.5 truncate">Sign Out</span>
          )}
        </button>

        <div className="hidden lg:block">
          <button
            onClick={onToggleCollapse}
            className="w-full flex items-center justify-center p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 border border-slate-100 transition-colors shadow-3xs cursor-pointer"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRight size={16} />
            ) : (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <ChevronLeft size={16} />
                <span className="truncate">Minimize Sidebar</span>
              </div>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
