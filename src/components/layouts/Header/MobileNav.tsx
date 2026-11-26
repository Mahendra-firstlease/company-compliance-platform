"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react";
import {
  Building,
  ChevronDown,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Sparkles,
  User,
  X,
} from "lucide-react";
import Button from "@/components/common/Button";
import type { NavItem, NavLink } from "./header.data";
import CompanyLogo from "@/components/common/CompanyLogo";
import { useSession, signOut } from "next-auth/react";
import { notify } from "@/lib/notify";
import { MobileMenuSkeleton } from "@/components/ui/skeletons";
import apiFetch from "@/lib/apiClient";

interface DynamicMobileServiceLink extends NavLink {
  description?: string;
}

interface MobileNavProps {
  open: boolean;
  setOpen: (value: boolean) => void;
  items: NavItem[];
}

export default function MobileNav({ open, setOpen, items }: MobileNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const isAdmin = (session?.user as any)?.role === "ADMIN";

  const servicesItem = items.find((i) => i.label === "Services" || i.mega);
  const fallbackLinks: DynamicMobileServiceLink[] = (servicesItem?.links || []).map((l) => ({
    label: l.label,
    href: l.href,
    description: l.description || l.label,
  }));

  const [dynamicServices, setDynamicServices] = useState<DynamicMobileServiceLink[]>(fallbackLinks);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch dynamic services from MySQL backend API for mobile menu (matching Desktop MegaMenu)
  useEffect(() => {
    let active = true;
    apiFetch<any[]>("/services")
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setDynamicServices(
            data.map((s: any) => ({
              label: s.title,
              href: `/services/${s.slug}`,
              description: s.shortDescription || s.title,
            }))
          );
        } else if (active && fallbackLinks.length > 0) {
          setDynamicServices(fallbackLinks);
        }
      })
      .catch((err) => {
        console.warn("Mobile nav services notice (using catalog fallback):", err);
        if (active && fallbackLinks.length > 0) {
          setDynamicServices(fallbackLinks);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      setOpen(false);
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
    <Dialog open={open} onClose={setOpen} className="relative z-50 lg:hidden">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition duration-300 ease-out data-closed:opacity-0"
      />

      <div className="fixed inset-0 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className="fixed inset-y-0 right-0 flex max-w-full">
            <DialogPanel
              transition
              className="
                w-screen
                max-w-sm
                bg-white
                shadow-2xl
                duration-300
                ease-in-out
                data-closed:translate-x-full
              "
            >
              <div className="flex h-full flex-col">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <CompanyLogo priority />

                  <button
                    onClick={() => setOpen(false)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  >
                    <X className="h-6 w-6" />
                  </button>
                </div>

                {/* User Info Header if logged in */}
                {status === "authenticated" && session?.user && (
                  <div className="bg-slate-50 border-b border-slate-200/80 px-5 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex size-9 items-center justify-center rounded-full bg-primary text-white text-xs font-bold uppercase shadow-2xs shrink-0">
                        {session.user.name?.[0] || session.user.email?.[0] || "U"}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {session.user.name || "User Account"}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate">
                          {session.user.email}
                        </span>
                      </div>
                    </div>
                    {isAdmin && (
                      <span className="text-[10px] font-bold bg-primary text-white px-2 py-0.5 rounded shrink-0">
                        ADMIN
                      </span>
                    )}
                  </div>
                )}

                {/* Navigation Links */}
                <div className="flex-1 overflow-y-auto px-5 py-6">
                  <div className="space-y-1">
                    {items.map((item) => {
                      if (!item.mega) {
                        const isLinkActive = pathname === item.href;
                        return (
                          <Link
                            key={item.label}
                            href={item.href ?? "#"}
                            className={`
                              block
                              rounded-lg
                              px-4
                              py-3
                              font-bold
                              text-sm
                              transition-colors
                              ${
                                isLinkActive
                                  ? "bg-primary-light text-primary font-bold"
                                  : "text-slate-700 hover:bg-slate-50 hover:text-primary"
                              }
                            `}
                            onClick={() => setOpen(false)}
                          >
                            {item.label}
                          </Link>
                        );
                      }

                      const isServicesActive = pathname.startsWith("/services");

                      return (
                        <Disclosure key={item.label} defaultOpen={true}>
                          {({ open: isOpen }) => (
                            <>
                              <DisclosureButton
                                className={`
                                  group
                                  flex
                                  w-full
                                  items-center
                                  justify-between
                                  rounded-lg
                                  px-4
                                  py-3
                                  font-bold
                                  text-sm
                                  transition-colors
                                  ${
                                    isServicesActive
                                      ? "text-primary bg-primary-light/40"
                                      : "text-slate-700 hover:bg-slate-50 hover:text-primary"
                                  }
                                `}
                              >
                                <span>{item.label}</span>
                                <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isOpen ? "rotate-180 text-primary" : "text-slate-400 group-hover:text-primary"}`} />
                              </DisclosureButton>

                              {/* Accordion Smooth Animated Transition Panel */}
                              <DisclosurePanel
                                transition
                                className="pl-2 pb-2 transition-[opacity,transform] duration-300 ease-in-out data-closed:-translate-y-2 data-closed:opacity-0 overflow-hidden"
                              >
                                <div className="space-y-1.5 my-2 pl-2 border-l-2 border-slate-100">
                                  {isLoading && dynamicServices.length === 0 ? (
                                    <MobileMenuSkeleton />
                                  ) : dynamicServices.length > 0 ? (
                                    dynamicServices.map((link: DynamicMobileServiceLink) => {
                                      const isServiceActive = pathname === link.href;
                                      return (
                                        <Link
                                          key={link.href}
                                          href={link.href}
                                          className={`group flex items-start gap-2.5 rounded-lg p-2.5 transition-colors ${
                                            isServiceActive
                                              ? "bg-primary-light text-primary font-bold border border-primary/20 shadow-2xs"
                                              : "hover:bg-primary-light/50 transition-colors text-slate-800"
                                          }`}
                                          onClick={() => setOpen(false)}
                                        >
                                          <div
                                            className={`flex size-7 flex-none items-center justify-center rounded-md border transition-colors mt-0.5 ${
                                              isServiceActive
                                                ? "bg-white text-primary border-primary/30"
                                                : "bg-slate-100 group-hover:bg-white text-slate-500 group-hover:text-primary border-slate-200/50"
                                            }`}
                                          >
                                            <LayoutGrid className="size-3.5" />
                                          </div>
                                          <div className="flex flex-col min-w-0">
                                            <span
                                              className={`text-xs truncate transition-colors ${
                                                isServiceActive
                                                  ? "font-extrabold text-primary"
                                                  : "font-bold text-slate-800 group-hover:text-primary"
                                              }`}
                                            >
                                              {link.label}
                                            </span>
                                            {link.description && (
                                              <span
                                                className={`text-[10px] font-medium line-clamp-1 ${
                                                  isServiceActive
                                                    ? "text-primary/75"
                                                    : "text-slate-400"
                                                }`}
                                              >
                                                {link.description}
                                              </span>
                                            )}
                                          </div>
                                        </Link>
                                      );
                                    })
                                  ) : (
                                    <p className="text-xs text-slate-500 font-medium py-2 px-3">
                                      No active services in catalog at the moment.
                                    </p>
                                  )}
                                </div>

                                <div className="pt-2 px-2 pb-2">
                                  <Link
                                    href="/services"
                                    className="flex items-center justify-between font-bold text-xs text-primary py-2.5 px-3.5 bg-primary-light/70 border border-primary/25 rounded-lg hover:bg-primary-light hover:border-primary/40 transition-colors shadow-2xs cursor-pointer min-h-[44px]"
                                    onClick={() => setOpen(false)}
                                  >
                                    <span className="flex items-center gap-1.5">
                                      <Sparkles className="size-3.5 text-primary" />
                                      <span>View All Services Catalog</span>
                                    </span>
                                    <span className="font-bold text-primary">→</span>
                                  </Link>
                                </div>
                              </DisclosurePanel>
                            </>
                          )}
                        </Disclosure>
                      );
                    })}
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="border-t border-slate-100 p-5 bg-white">
                  {status === "authenticated" && session?.user ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <Link
                          href="/business-profile"
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-primary hover:border-primary/30 transition-colors min-h-[40px] touch-manipulation"
                        >
                          <Building className="size-3.5 text-primary" />
                          <span>Business</span>
                        </Link>
                        <Link
                          href="/profile"
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-primary hover:border-primary/30 transition-colors min-h-[40px] touch-manipulation"
                        >
                          <User className="size-3.5 text-primary" />
                          <span>Profile</span>
                        </Link>
                      </div>

                      <Link
                        href={isAdmin ? "/admin" : "/dashboard"}
                        onClick={() => setOpen(false)}
                        className="w-full font-bold text-xs py-2.5 px-4 rounded-lg bg-primary text-white hover:bg-primary-hover transition-colors shadow-2xs min-h-[44px] flex items-center justify-center gap-2 touch-manipulation active:scale-[0.99]"
                      >
                        <LayoutDashboard className="size-4" />
                        <span>{isAdmin ? "Backoffice Admin Console" : "Client Dashboard"}</span>
                      </Link>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full font-bold text-xs py-2.5 px-4 rounded-lg border border-slate-200 text-slate-700 hover:text-red-600 hover:bg-red-50 hover:border-red-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-h-[44px] touch-manipulation"
                      >
                        <LogOut className="size-4 text-slate-400 group-hover:text-red-500" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Button
                        fullWidth
                        variant="primary"
                        size="md"
                        className="rounded-lg font-bold min-h-[44px]"
                        onClick={() => {
                          setOpen(false);
                          router.push("/login");
                        }}
                      >
                        Log In
                      </Button>

                      <Button
                        fullWidth
                        variant="outline"
                        size="md"
                        className="rounded-lg font-bold border-slate-200 min-h-[44px]"
                        onClick={() => {
                          setOpen(false);
                          router.push("/register");
                        }}
                      >
                        Register Business
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </DialogPanel>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
