"use client";

import React, { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Briefcase,
  Tag,
  FolderOpen,
  Users,
  PhoneCall,
  BarChart3,
  Settings,
} from "lucide-react";
import DashboardLayout, {
  SidebarItem,
} from "@/components/layouts/Dashboard/DashboardLayout";

export default function AdminRoutesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  // Admin menu configuration
  const menuItems: SidebarItem[] = useMemo(() => [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "users", label: "Users", icon: Users },
    { id: "applications", label: "Applications", icon: ClipboardList },
    { id: "services", label: "Services", icon: Briefcase },
    { id: "pricing", label: "Promo Coupons", icon: Tag },
    { id: "documents", label: "Documents", icon: FolderOpen },
    { id: "crm", label: "CRM / Leads", icon: PhoneCall },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings },
  ], []);

  // Map the active pathname back to the tab ID
  const activeTab = useMemo(() => {
    if (pathname === "/admin") return "overview";
    const sub = pathname.split("/")[2]; // e.g. /admin/users or /admin/users/123 -> 'users'
    const matched = menuItems.find((item) => item.id === sub);
    return matched ? matched.id : "overview";
  }, [pathname, menuItems]);

  const handleTabChange = (id: string) => {
    if (id === "overview") {
      router.push("/admin");
    } else {
      router.push(`/admin/${id}`);
    }
  };

  // Determine dynamic description for admin sub-page workspace headers
  const description = useMemo(() => {
    if (activeTab === "overview") return "MCA statutory filings & business registrations queues.";
    if (activeTab === "users") return "Directory of registered clients, business profiles, and applied services.";
    if (activeTab === "applications") return "Verify documents, query cases, and issue licenses.";
    if (activeTab === "services") return "Configure statutory corporate filing products catalog.";
    if (activeTab === "pricing") return "Create and manage customer checkout promo codes and discount rules.";
    if (activeTab === "documents") return "Inspect customer whitelisted PDF files queue.";
    if (activeTab === "crm") return "Manage leads, enquiries, and legal desk status logs.";
    if (activeTab === "settings") return "Configure company GST billing, support contact, and admin security.";
    return "Filing statistics charts and executive capacity indices.";
  }, [activeTab]);

  return (
    <DashboardLayout
      title="Admin Dashboard"
      description={description}
      badgeText="ops · crm · analytics"
      avatarText="AD"
      userName="Admin Console"
      userRole="ops · crm · analytics"
      menuItems={menuItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      headerTheme="indigo"
    >
      {children}
    </DashboardLayout>
  );
}
