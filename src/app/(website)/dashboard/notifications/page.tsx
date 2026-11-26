"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  CheckCheck,
  Search,
  ArrowRight,
  Inbox,
} from "lucide-react";
import Button from "@/components/common/Button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import apiFetch from "@/lib/apiClient";
import { notify } from "@/lib/notify";
import { formatDate } from "@/utils/formatters";
import { useClientPagination } from "@/hooks/useClientPagination";
import TablePagination from "@/components/ui/TablePagination";
import TablePaginationToolbar from "@/components/ui/TablePaginationToolbar";

interface DbNotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  link?: string | null;
  createdAt: string;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<DbNotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterType, setFilterType] = useState<"ALL" | "UNREAD" | "READ">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchUserNotifications() {
      try {
        setIsLoading(true);
        const data = await apiFetch<DbNotificationItem[]>("/notifications");
        if (active) {
          setNotifications(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error("Failed to fetch user notifications:", err);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    fetchUserNotifications();

    return () => {
      active = false;
    };
  }, []);

  // Mark single notification as read
  const handleMarkSingleRead = async (id: string) => {
    try {
      await apiFetch("/notifications", {
        method: "PATCH",
        body: JSON.stringify({ notificationId: id }),
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      console.error("Failed to mark notification read:", err);
    }
  };

  // Mark all notifications as read
  const handleMarkAllRead = async () => {
    try {
      await apiFetch("/notifications", {
        method: "PATCH",
        body: JSON.stringify({ markAllRead: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      notify.success({
        title: "Notifications Read",
        description: "All notifications marked as read.",
      });
    } catch (err) {
      console.error("Failed to mark all read:", err);
      notify.error({
        title: "Update Failed",
        description: "Unable to mark notifications as read. Please try again.",
      });
    }
  };

  // Filter & Search computation
  const filteredNotifications = useMemo(() => {
    let list = notifications;

    if (filterType === "UNREAD") {
      list = list.filter((n) => !n.isRead);
    } else if (filterType === "READ") {
      list = list.filter((n) => n.isRead);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.message.toLowerCase().includes(q)
      );
    }

    return list;
  }, [notifications, filterType, searchQuery]);

  const {
    pageItems: paginatedNotifications,
    pageIndex,
    pageSize,
    totalItems,
    totalPages,
    entryStart,
    entryEnd,
    pageSizeOptions,
    setPageIndex,
    setPageSize,
  } = useClientPagination(filteredNotifications, {
    initialPageSize: 10,
    resetDeps: [filterType, searchQuery],
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="animate-in fade-in duration-300">
      {/* Unified Notifications Feed Card (Single Workspace Heading lives in DashboardLayout) */}
      <Card enableHover>
        <div className="p-3 sm:p-4 border-b border-slate-100 bg-slate-50/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notifications..."
                className="w-full min-h-[44px] sm:min-h-9 pl-9 pr-3 py-2 sm:py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-primary-border focus:ring-1 focus:ring-primary/20 transition-all text-slate-700"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:ml-auto w-full sm:w-auto">
              <TablePaginationToolbar
                pageSize={pageSize}
                pageIndex={pageIndex}
                totalPages={totalPages}
                pageSizeOptions={pageSizeOptions}
                onPageSizeChange={setPageSize}
                onPageChange={setPageIndex}
              />

              {unreadCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleMarkAllRead}
                  className="text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 w-full sm:w-auto min-h-[44px] sm:min-h-8 touch-manipulation bg-white"
                >
                  <CheckCheck size={14} className="text-primary" />
                  Mark all as read ({unreadCount})
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto max-w-full scrollbar-none">
            <button
              type="button"
              onClick={() => setFilterType("ALL")}
              className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-md text-xs font-bold transition-all cursor-pointer shrink-0 touch-manipulation ${
                filterType === "ALL"
                  ? "bg-white text-primary shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All ({notifications.length})
            </button>

            <button
              type="button"
              onClick={() => setFilterType("UNREAD")}
              className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-md text-xs font-bold transition-all cursor-pointer shrink-0 touch-manipulation ${
                filterType === "UNREAD"
                  ? "bg-white text-primary shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Unread ({unreadCount})
            </button>

            <button
              type="button"
              onClick={() => setFilterType("READ")}
              className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-md text-xs font-bold transition-all cursor-pointer shrink-0 touch-manipulation ${
                filterType === "READ"
                  ? "bg-white text-primary shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Read ({notifications.length - unreadCount})
            </button>
          </div>
        </div>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-12 text-center space-y-3">
              <div className="size-6 border-2 border-primary-border border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Loading notifications feed...</p>
            </div>
          ) : filteredNotifications.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {paginatedNotifications.map((notif) => {
                const getIconAndColor = () => {
                  switch (notif.type) {
                    case "SUCCESS":
                      return { Icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50 border-emerald-200" };
                    case "WARNING":
                      return { Icon: AlertCircle, color: "text-rose-600 bg-rose-50 border-rose-200" };
                    case "URGENT":
                      return { Icon: AlertCircle, color: "text-amber-600 bg-amber-50 border-amber-200" };
                    default:
                      return { Icon: ShieldCheck, color: "text-primary bg-primary-light border-primary-border" };
                  }
                };

                const { Icon, color } = getIconAndColor();

                return (
                  <div
                    key={notif.id}
                    className={`p-3.5 sm:p-4 flex items-start gap-3 sm:gap-4 transition-colors ${
                      notif.isRead
                        ? "bg-white hover:bg-slate-50/50"
                        : "bg-primary-light/20 hover:bg-primary-light/40 font-medium"
                    }`}
                  >
                    {/* Icon Badge */}
                    <div className={`p-2 rounded-lg border ${color} shrink-0 mt-0.5`}>
                      <Icon size={16} />
                    </div>

                    {/* Content Area */}
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div className="flex items-center gap-2">
                          <h4 className={`text-xs font-bold leading-snug ${notif.isRead ? "text-slate-800" : "text-slate-900"}`}>
                            {notif.title}
                          </h4>
                          {!notif.isRead && (
                            <span className="size-2 rounded-full bg-amber-500 inline-block shrink-0" />
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {formatDate(notif.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        {notif.message}
                      </p>

                      {/* Touch Friendly Action Buttons */}
                      <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                        {notif.link ? (
                          <Link
                            href={notif.link}
                            className="text-primary hover:text-primary inline-flex items-center gap-1 hover:underline py-2 sm:py-1 min-h-[44px] sm:min-h-0 touch-manipulation"
                          >
                            View Workspace <ArrowRight size={12} />
                          </Link>
                        ) : <span />}

                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkSingleRead(notif.id)}
                            className="text-slate-500 hover:text-slate-800 text-[11px] cursor-pointer py-2 px-3 sm:py-1 sm:px-2 min-h-[44px] sm:min-h-0 rounded-md hover:bg-slate-100 touch-manipulation"
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <TablePagination
                entryStart={entryStart}
                entryEnd={entryEnd}
                totalItems={totalItems}
              />
            </div>
          ) : (
            <div className="p-12 text-center space-y-3">
              <Inbox size={32} className="text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-700">No notifications found</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {filterType === "UNREAD"
                  ? "You have caught up with all unread portal alerts."
                  : "No notifications match your current filter or search criteria."}
              </p>
              {filterType !== "ALL" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFilterType("ALL")}
                  className="mt-2 text-xs font-semibold"
                >
                  View All Notifications
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
