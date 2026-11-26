"use client";

import React, { useState, useEffect } from "react";
import {
  DollarSign,
  Tag,
  TrendingUp,
  ShieldCheck,
  Percent,
  Plus,
  Edit3,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
  Loader2,
} from "lucide-react";
import Button from "@/components/common/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Badge from "@/components/ui/Badge/Badge";
import { notify } from "@/lib/notify";
import { useModal } from "@/components/ui/overlay";
import Select from "@/components/forms/Select";
import { useClientPagination } from "@/hooks/useClientPagination";
import TablePagination from "@/components/ui/TablePagination";
import TablePaginationToolbar from "@/components/ui/TablePaginationToolbar";

interface CouponItem {
  id: string;
  code: string;
  discountType: "FLAT" | "PERCENTAGE";
  discountValue: number;
  minOrderValue: number;
  status: "ACTIVE" | "INACTIVE" | "EXPIRED";
  usageCount: number;
}

export default function PricingConfigPage() {
  const modal = useModal();
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [isLoadingCoupons, setIsLoadingCoupons] = useState(true);

  useEffect(() => {
    const fetchCoupons = async () => {
      try {
        const res = await fetch("/api/admin/coupons");
        if (res.ok) {
          const data = await res.json();
          setCoupons(data);
        }
      } catch (err) {
        console.error("Failed to fetch coupons:", err);
      } finally {
        setIsLoadingCoupons(false);
      }
    };
    fetchCoupons();
  }, []);

  const handleToggleStatus = async (coupon: CouponItem) => {
    const nextStatus = coupon.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        notify.error(err.error || "Failed to update coupon status.");
        return;
      }
      const updated = await res.json();
      setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? updated : c)));
      notify.success(`${coupon.code} marked as ${nextStatus}`);
    } catch {
      notify.error("Network error updating coupon.");
    }
  };

  const {
    pageItems: paginatedCoupons,
    pageIndex,
    pageSize,
    totalItems,
    totalPages,
    entryStart,
    entryEnd,
    pageSizeOptions,
    setPageIndex,
    setPageSize,
  } = useClientPagination(coupons, {
    initialPageSize: 10,
  });

  const handleAddCouponModal = () => {
    let newCode = "";
    let type: "FLAT" | "PERCENTAGE" = "FLAT";
    let val = 500;
    let minOrder = 1999;

    const createCoupon = async () => {
      if (!newCode.trim()) {
        notify.error("Please enter a valid coupon code.");
        return;
      }

      try {
        const res = await fetch("/api/admin/coupons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: newCode.trim().toUpperCase(),
            discountType: type,
            discountValue: val,
            minOrderValue: minOrder,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          notify.error(data.error || "Failed to create coupon.");
          return;
        }
        setCoupons((prev) => [data, ...prev]);
        notify.success(`Created promo coupon: ${data.code}`);
        modal.closeAll();
      } catch {
        notify.error("Network error creating coupon.");
      }
    };

    modal.open({
      title: "Create New Promotional Coupon",
      description: "Setup discount codes for statutory filing checkouts",
      size: "md",
      content: (
        <div className="space-y-4 pt-2 text-xs">
          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Coupon Code</label>
            <input
              type="text"
              placeholder="e.g. DIWALI500"
              onChange={(e) => (newCode = e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[38px] p-2.5 rounded-lg border border-slate-200 uppercase font-bold text-slate-900 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-slate-700">Discount Type</label>
              <Select
                onChange={(val) => (type = val as any)}
                defaultValue="FLAT"
                options={[
                  { label: "Flat INR (₹)", value: "FLAT" },
                  { label: "Percentage (%)", value: "PERCENTAGE" },
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">Discount Value</label>
              <input
                type="number"
                defaultValue={val}
                onChange={(e) => (val = parseFloat(e.target.value) || 0)}
                className="w-full min-h-[44px] sm:min-h-[38px] p-2.5 rounded-lg border border-slate-200 font-bold text-slate-900 outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Minimum Order Value (₹)</label>
            <input
              type="number"
              defaultValue={minOrder}
              onChange={(e) => (minOrder = parseFloat(e.target.value) || 0)}
              className="w-full min-h-[44px] sm:min-h-[38px] p-2.5 rounded-lg border border-slate-200 font-bold text-slate-900 outline-none"
            />
          </div>

          <div className="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => modal.closeAll()} className="min-h-[44px] sm:min-h-9 w-full sm:w-auto text-xs font-bold touch-manipulation">
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={createCoupon} className="min-h-[44px] sm:min-h-9 w-full sm:w-auto text-xs font-bold bg-primary hover:bg-primary touch-manipulation">
              Publish Coupon
            </Button>
          </div>
        </div>
      ),
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Tag size={20} className="text-primary" />
            Promotional Coupons & Discounts
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create, activate, and track discount codes that customers can apply at checkout. Base service prices are managed in Services.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleAddCouponModal}
          className="text-xs font-bold flex items-center gap-1.5 shrink-0 bg-primary hover:bg-primary"
        >
          <Plus size={14} /> Create Promo Code
        </Button>
      </div>

      {/* Coupon Overview KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Coupons</span>
            <p className="text-2xl font-black text-slate-900">{coupons.length}</p>
          </CardContent>
        </Card>

        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Active Promo Coupons</span>
            <p className="text-2xl font-black text-primary">{coupons.filter((c) => c.status === "ACTIVE").length}</p>
          </CardContent>
        </Card>

        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Inactive / Expired</span>
            <p className="text-2xl font-black text-slate-600">{coupons.filter((c) => c.status !== "ACTIVE").length}</p>
          </CardContent>
        </Card>

        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Coupon Redemptions</span>
            <p className="text-2xl font-black text-amber-600">
              {coupons.reduce((a, b) => a + b.usageCount, 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Active Promo Coupons Table */}
      <Card enableHover>
        <CardHeader className="pb-3 border-b border-slate-100 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold">Promotional Discount Coupons</CardTitle>
            <CardDescription className="text-xs">Active codes available for checkout discounts</CardDescription>
          </div>
          <TablePaginationToolbar
            pageSize={pageSize}
            pageIndex={pageIndex}
            totalPages={totalPages}
            pageSizeOptions={pageSizeOptions}
            onPageSizeChange={setPageSize}
            onPageChange={setPageIndex}
          />
        </CardHeader>
        <CardContent className="p-0">
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Coupon Code</th>
                  <th className="py-3 px-4">Discount Type</th>
                  <th className="py-3 px-4">Discount Value</th>
                  <th className="py-3 px-4">Min Order Value</th>
                  <th className="py-3 px-4">Usage Count</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedCoupons.map((coupon) => (
                  <tr key={coupon.code} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-primary">
                      {coupon.code}
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {coupon.discountType}
                    </td>

                    <td className="py-3.5 px-4 font-black text-slate-900">
                      {coupon.discountType === "FLAT" ? `₹${coupon.discountValue}` : `${coupon.discountValue}%`}
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-600">
                      ₹{coupon.minOrderValue}
                    </td>

                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      {coupon.usageCount} uses
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant={coupon.status === "ACTIVE" ? "green" : "gray"} rounded="full" size="sm">
                        {coupon.status}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(coupon)}
                        className="text-xs font-bold text-primary hover:underline cursor-pointer"
                      >
                        {coupon.status === "ACTIVE" ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
                {!isLoadingCoupons && paginatedCoupons.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                      No promotional coupons yet. Click &ldquo;Create Promo Code&rdquo; to publish one.
                    </td>
                  </tr>
                )}
                {isLoadingCoupons && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin" /> Loading coupons...
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden divide-y divide-slate-100">
            {paginatedCoupons.map((coupon) => (
              <div key={coupon.code} className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono font-bold text-primary">{coupon.code}</p>
                  <Badge variant={coupon.status === "ACTIVE" ? "green" : "gray"} rounded="full" size="sm">
                    {coupon.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-[10px] text-slate-400 uppercase font-bold">Discount</p>
                    <p className="font-black text-slate-900">
                      {coupon.discountType === "FLAT" ? `₹${coupon.discountValue}` : `${coupon.discountValue}%`}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-[10px] text-slate-400 uppercase font-bold">Min Order</p>
                    <p className="font-bold text-slate-800">₹{coupon.minOrderValue}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{coupon.usageCount} uses</span>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(coupon)}
                    className="min-h-[44px] px-4 font-bold text-primary"
                  >
                    {coupon.status === "ACTIVE" ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <TablePagination
            entryStart={entryStart}
            entryEnd={entryEnd}
            totalItems={totalItems}
          />
        </CardContent>
      </Card>
    </div>
  );
}
