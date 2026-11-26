"use client";

import Link from "next/link";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import {
  Briefcase,
  Building,
  ClipboardList,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Tag,
  User,
} from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { notify } from "@/lib/notify";
import { ROUTES } from "@/constants";

export default function UserNavDropdown() {
  const { data: session, status } = useSession();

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

  if (status === "loading") {
    return <div className="h-9 w-24 rounded-lg bg-slate-100 animate-pulse" />;
  }

  if (status !== "authenticated" || !session?.user) {
    return null;
  }

  const userName = session.user.name || "User Account";
  const userEmail = session.user.email || "";
  const avatarChar =
    session.user.name?.[0] || session.user.email?.[0]?.toUpperCase() || "U";
  const userRole = (session.user as any)?.role || "CLIENT";
  const isAdmin = userRole === "ADMIN";

  return (
    <Menu as="div" className="relative">
      <MenuButton className="flex items-center gap-2 rounded-full bg-slate-50 p-1 sm:p-1.5 sm:pr-3 text-sm font-semibold text-slate-700 border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer focus:outline-hidden">
        <div
          className={`flex size-7 items-center justify-center rounded-full text-white text-xs font-bold uppercase shadow-2xs ${
            "bg-primary"
          }`}
        >
          {avatarChar}
        </div>
        <span className="hidden sm:inline-block max-w-30 truncate">{userName.split(" ")[0]}</span>
        {isAdmin && (
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-primary-light text-primary text-xs font-semibold">
            Admin
          </span>
        )}
      </MenuButton>

      <MenuItems
        transition
        className="absolute right-0 z-50 mt-2 w-56 origin-top-right rounded-lg bg-white p-1.5 text-sm/6 border border-slate-200 shadow-xl ring-1 ring-black/5 transition focus:outline-hidden data-closed:scale-95 data-closed:opacity-0 data-enter:duration-100 data-leave:duration-75"
      >
        <div className="px-3 py-2 border-b border-slate-100 mb-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-900 truncate">
              {userName}
            </p>
            {isAdmin && (
              <span className="text-[11px] font-bold bg-primary text-white px-1.5 py-0.5 rounded">
                ADMIN
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 truncate">{userEmail}</p>
        </div>

        {isAdmin ? (
          <>
            <MenuItem>
              <Link
                href={ROUTES.ADMIN.DASHBOARD}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-primary bg-primary-light hover:bg-primary/10 transition-colors"
              >
                <LayoutDashboard className="size-4 text-primary" />
                Admin Dashboard
              </Link>
            </MenuItem>
            <MenuItem>
              <Link
                href="/admin/applications"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <ClipboardList className="size-4 text-slate-400" />
                Applications
              </Link>
            </MenuItem>
            <MenuItem>
              <Link
                href={ROUTES.ADMIN.DOCUMENTS}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <FolderOpen className="size-4 text-slate-400" />
                Documents
              </Link>
            </MenuItem>
            <MenuItem>
              <Link
                href="/admin/pricing"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Tag className="size-4 text-slate-400" />
                Promo Coupons
              </Link>
            </MenuItem>
            <MenuItem>
              <Link
                href={ROUTES.ADMIN.SERVICES}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Briefcase className="size-4 text-slate-400" />
                Services
              </Link>
            </MenuItem>
          </>
        ) : (
          <>
            <MenuItem>
              <Link
                href={ROUTES.BUSINESS_PROFILE}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-light transition-colors"
              >
                <Building className="size-4 text-primary" />
                Business Profile
              </Link>
            </MenuItem>

            <MenuItem>
              <Link
                href={ROUTES.PROFILE}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <User className="size-4 text-slate-400" />
                My Account
              </Link>
            </MenuItem>

            <MenuItem>
              <Link
                href={ROUTES.DASHBOARD.HOME}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <LayoutDashboard className="size-4 text-slate-400" />
                Filing Dashboard
              </Link>
            </MenuItem>
          </>
        )}

        <div className="border-t border-slate-100 my-1" />

        <MenuItem>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="size-4 text-red-500" />
            Sign Out
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
