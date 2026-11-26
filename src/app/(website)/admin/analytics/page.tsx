"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  BarChart3,
  TrendingUp,
  FileSpreadsheet,
  PieChart as PieIcon,
  Layers,
  RefreshCw,
  Loader2,
  AlertTriangle,
  Tag,
  PhoneCall,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import Button from "@/components/common/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { notify } from "@/lib/notify";
import { apiFetch } from "@/lib/apiClient";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ChartTooltipCustom, ChartConfig } from "@/components/ui/chart";

interface AnalyticsResponse {
  range: string;
  kpis: {
    grossGTV: number;
    proFee: number;
    govtFee: number;
    gstTax: number;
    profitMargin: number;
    totalApplicationsCount: number;
    approvedCount: number;
    activeCount: number;
    completionRate: number;
    totalDiscountGiven: number;
  };
  bottlenecks: {
    underReview: number;
    openQueries: number;
    defectiveDocs: number;
  };
  pipelineStages: Record<string, number>;
  revenueTrend: Array<{
    month: string;
    gtv: number;
    proFee: number;
    govtFee: number;
    gstTax: number;
  }>;
  categoryDistribution: Array<{
    name: string;
    value: number;
    count: number;
    percent: number;
    color: string;
  }>;
  filingVolume: Array<{
    category: string;
    approved: number;
    active: number;
  }>;
  couponStats: {
    activeCoupons: number;
    totalRedemptions: number;
    totalDiscountGiven: number;
    topCoupons: Array<{ code: string; usageCount: number; status: string }>;
  };
  crmStats: {
    totalLeads: number;
    newLeads: number;
    convertedLeads: number;
    leadConversionRate: number;
  };
  ledgerRows: Array<{
    refId: string;
    date: string;
    customerName: string;
    serviceTitle: string;
    govtFee: number;
    taxableProFee: number;
    gstTax: number;
    discountAmount: number;
    couponCode: string;
    totalPaid: number;
    status: string;
  }>;
}

const chartConfig: ChartConfig = {
  gtv: { label: "Net Collected (INR)", color: "var(--primary)" },
  proFee: { label: "Taxable Professional Fee", color: "#10B981" },
  govtFee: { label: "Govt Statutory Fee", color: "#64748B" },
  approved: { label: "Approved Filings", color: "#10B981" },
  active: { label: "Active In-Progress", color: "var(--primary)" },
};

const EMPTY_DATA: AnalyticsResponse = {
  range: "6M",
  kpis: {
    grossGTV: 0,
    proFee: 0,
    govtFee: 0,
    gstTax: 0,
    profitMargin: 0,
    totalApplicationsCount: 0,
    approvedCount: 0,
    activeCount: 0,
    completionRate: 0,
    totalDiscountGiven: 0,
  },
  bottlenecks: { underReview: 0, openQueries: 0, defectiveDocs: 0 },
  pipelineStages: {
    PAYMENT_PENDING: 0,
    PAYMENT_CONFIRMED: 0,
    DOCUMENTS_PENDING: 0,
    UNDER_REVIEW: 0,
    SUBMITTED: 0,
    APPROVED: 0,
  },
  revenueTrend: [],
  categoryDistribution: [],
  filingVolume: [],
  couponStats: { activeCoupons: 0, totalRedemptions: 0, totalDiscountGiven: 0, topCoupons: [] },
  crmStats: { totalLeads: 0, newLeads: 0, convertedLeads: 0, leadConversionRate: 0 },
  ledgerRows: [],
};

const STAGE_LABELS: Array<{ key: string; label: string; color: string }> = [
  { key: "PAYMENT_CONFIRMED", label: "Payment Confirmed", color: "bg-sky-500" },
  { key: "DOCUMENTS_PENDING", label: "Docs Pending", color: "bg-amber-500" },
  { key: "UNDER_REVIEW", label: "Under Review", color: "bg-indigo-500" },
  { key: "SUBMITTED", label: "Govt Submitted", color: "bg-violet-500" },
  { key: "APPROVED", label: "Approved & Issued", color: "bg-emerald-500" },
];

export default function AnalyticsConfigPage() {
  const [timeRange, setTimeRange] = useState("6M");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [data, setData] = useState<AnalyticsResponse>(EMPTY_DATA);

  const fetchAnalyticsData = useCallback(
    async (showRefreshing = false) => {
      try {
        if (showRefreshing) setIsRefreshing(true);
        else setIsLoading(true);

        const res = await apiFetch<AnalyticsResponse>(`/admin/analytics?range=${timeRange}`);
        if (res && res.kpis) {
          setData(res);
        }
      } catch (err) {
        console.error("Failed to fetch analytics:", err);
        notify.error("Could not load analytics data.");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [timeRange],
  );

  useEffect(() => {
    fetchAnalyticsData();
  }, [fetchAnalyticsData]);

  const handleExportCSV = () => {
    if (data.ledgerRows.length === 0) {
      notify.info("No paid orders in the selected range to export.");
      return;
    }

    const headers = [
      "Ref ID",
      "Date",
      "Customer",
      "Service",
      "Govt Fee (INR)",
      "Taxable Professional Fee (INR)",
      "18% GST (INR)",
      "Discount (INR)",
      "Coupon Code",
      "Total Paid (INR)",
      "Status",
    ];

    const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = data.ledgerRows.map((r) =>
      [
        r.refId,
        new Date(r.date).toISOString().slice(0, 10),
        r.customerName,
        r.serviceTitle,
        r.govtFee,
        r.taxableProFee,
        r.gstTax,
        r.discountAmount,
        r.couponCode,
        r.totalPaid,
        r.status,
      ]
        .map(escapeCsv)
        .join(","),
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `compliance-revenue-ledger-${timeRange}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify.success(`Exported ${data.ledgerRows.length} ledger rows (${timeRange}).`);
  };

  const { kpis, bottlenecks, pipelineStages, revenueTrend, categoryDistribution, filingVolume, couponStats, crmStats } =
    data;
  const totalAttentionNeeded =
    bottlenecks.underReview + bottlenecks.openQueries + bottlenecks.defectiveDocs;

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="size-5 text-primary" /> Revenue & Operations Analytics
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Live database metrics across paid filings, GST-inclusive margins, pipeline bottlenecks, coupons, and CRM leads.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-bold">
            {["1M", "3M", "6M", "YTD"].map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setTimeRange(range)}
                className={`px-3 py-2 min-h-9 rounded-lg transition-all cursor-pointer ${
                  timeRange === range
                    ? "bg-white text-primary shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {range}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchAnalyticsData(true)}
            title="Refresh analytics data"
            className="size-11 min-h-11 min-w-11 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-all cursor-pointer border border-slate-200 active:scale-95"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
          </button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleExportCSV}
            className="text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer min-h-11 px-3.5"
          >
            <FileSpreadsheet size={14} /> Export CSV Ledger
          </Button>
        </div>
      </div>

      {/* Row 1: 4 Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Net Collected Revenue
            </span>
            <p className="text-2xl font-black text-slate-900 tracking-tight">
              {isLoading ? (
                <Loader2 className="size-6 animate-spin text-slate-400" />
              ) : (
                `₹${kpis.grossGTV.toLocaleString("en-IN")}`
              )}
            </p>
            <span className="text-[11px] font-semibold text-slate-500 block">
              {kpis.totalDiscountGiven > 0
                ? `₹${kpis.totalDiscountGiven.toLocaleString("en-IN")} coupon discounts applied`
                : `Across ${data.ledgerRows.length} paid filing(s)`}
            </span>
          </CardContent>
        </Card>

        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Taxable Pro Fee & 18% GST
            </span>
            <p className="text-2xl font-black text-primary tracking-tight">
              {isLoading ? (
                <Loader2 className="size-6 animate-spin text-primary" />
              ) : (
                `₹${kpis.proFee.toLocaleString("en-IN")}`
              )}
            </p>
            <span className="text-[11px] font-semibold text-amber-700 block">
              GST: ₹{kpis.gstTax.toLocaleString("en-IN")} · Margin {kpis.profitMargin}%
            </span>
          </CardContent>
        </Card>

        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Filing Completion Rate
            </span>
            <p className="text-2xl font-black text-emerald-700 tracking-tight">
              {isLoading ? (
                <Loader2 className="size-6 animate-spin text-emerald-600" />
              ) : (
                `${kpis.completionRate}%`
              )}
            </p>
            <span className="text-[11px] font-semibold text-slate-500 block">
              {kpis.approvedCount} approved · {kpis.activeCount} active
            </span>
          </CardContent>
        </Card>

        <Card enableHover>
          <CardContent className="p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Action Needed (Desk)
            </span>
            <p className="text-2xl font-black text-rose-600 tracking-tight">
              {isLoading ? (
                <Loader2 className="size-6 animate-spin text-rose-400" />
              ) : (
                totalAttentionNeeded
              )}
            </p>
            <span className="text-[11px] font-semibold text-slate-500 block">
              {bottlenecks.underReview} review · {bottlenecks.openQueries} queries · {bottlenecks.defectiveDocs} defective
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Revenue Trend + Top Services Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card enableHover className="lg:col-span-2">
          <CardHeader className="pb-2 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
                <TrendingUp className="size-4 text-emerald-600" /> Revenue & Margin Trend ({timeRange})
              </CardTitle>
              <CardDescription className="text-xs">
                Real collected payments vs. taxable professional fee & statutory govt passthrough
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-slate-600">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" /> Collected</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-500" /> Pro Fee</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-slate-400" /> Govt Fee</span>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            {kpis.grossGTV === 0 && !isLoading ? (
              <div className="h-[280px] flex flex-col items-center justify-center text-center text-xs text-slate-500 gap-2">
                <TrendingUp className="size-8 text-slate-300" />
                <p className="font-semibold text-slate-700">No paid filings in {timeRange}</p>
                <p>Revenue trajectory will appear here once payments are confirmed.</p>
              </div>
            ) : (
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gtvGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="proFeeGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                    <YAxis
                      tickFormatter={(val) => (val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`)}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltipCustom config={chartConfig} />} />
                    <Area type="monotone" dataKey="gtv" name="Net Collected" stroke="var(--primary)" strokeWidth={2.5} fill="url(#gtvGradient)" />
                    <Area type="monotone" dataKey="proFee" name="Taxable Pro Fee" stroke="#10B981" strokeWidth={2} fill="url(#proFeeGradient)" />
                    <Area type="monotone" dataKey="govtFee" name="Govt Fee" stroke="#94A3B8" strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Services Donut */}
        <Card enableHover>
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
              <PieIcon className="size-4 text-primary" /> Top Services by Revenue
            </CardTitle>
            <CardDescription className="text-xs">Real revenue share across services</CardDescription>
          </CardHeader>
          <CardContent className="p-5">
            {categoryDistribution.length === 0 && !isLoading ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-xs text-slate-500 gap-2">
                <PieIcon className="size-8 text-slate-300" />
                <p>No service revenue recorded in {timeRange}.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-[170px] w-[170px] mx-auto relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={categoryDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value">
                        {categoryDistribution.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: any) => [`₹${Number(val).toLocaleString("en-IN")}`, "Revenue"]}
                        contentStyle={{ borderRadius: "10px", fontSize: "12px", border: "1px solid #E2E8F0" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Total</span>
                    <span className="text-sm font-extrabold text-slate-900">
                      ₹{kpis.grossGTV.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {categoryDistribution.map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-800 gap-2">
                        <span className="flex items-center gap-1.5 truncate">
                          <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-mono text-slate-900 shrink-0">
                          ₹{item.value.toLocaleString("en-IN")} ({item.count})
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${item.percent}%`, backgroundColor: item.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Filing Volume Bar + Pipeline Stages Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card enableHover>
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
              <Layers className="size-4 text-primary" /> Filing Volume by Service
            </CardTitle>
            <CardDescription className="text-xs">Approved vs. active cases for top services</CardDescription>
          </CardHeader>
          <CardContent className="p-5">
            {filingVolume.length === 0 && !isLoading ? (
              <div className="h-[220px] flex items-center justify-center text-xs text-slate-500">
                No filings in {timeRange}.
              </div>
            ) : (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={filingVolume} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="category" tick={{ fontSize: 10, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltipCustom config={chartConfig} />} />
                    <Bar dataKey="approved" name="Approved" fill="#10B981" radius={[4, 4, 0, 0]} barSize={16} />
                    <Bar dataKey="active" name="Active" fill="var(--primary)" radius={[4, 4, 0, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pipeline Stage Breakdown */}
        <Card enableHover>
          <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
                <AlertTriangle className="size-4 text-amber-500" /> Pipeline Stages & Bottlenecks
              </CardTitle>
              <CardDescription className="text-xs">Where applications currently sit in {timeRange}</CardDescription>
            </div>
            <Link href="/admin/applications" className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1">
              Open Queue <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            {STAGE_LABELS.map((stage) => {
              const count = pipelineStages[stage.key] || 0;
              const pct =
                kpis.totalApplicationsCount > 0
                  ? Math.round((count / kpis.totalApplicationsCount) * 100)
                  : 0;
              return (
                <div key={stage.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>{stage.label}</span>
                    <span className="font-mono text-slate-900">{count} ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${stage.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Promo Coupons ROI & CRM Lead Conversion */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card enableHover>
          <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
                <Tag className="size-4 text-primary" /> Promo Coupon Performance
              </CardTitle>
              <CardDescription className="text-xs">Checkout discount usage and impact</CardDescription>
            </div>
            <Link href="/admin/pricing" className="text-xs font-bold text-primary hover:underline">
              Manage Coupons
            </Link>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Active</span>
                <span className="text-lg font-black text-primary">{couponStats.activeCoupons}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Redemptions</span>
                <span className="text-lg font-black text-slate-900">{couponStats.totalRedemptions}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Discounts</span>
                <span className="text-lg font-black text-emerald-700">₹{couponStats.totalDiscountGiven.toLocaleString("en-IN")}</span>
              </div>
            </div>
            {couponStats.topCoupons.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase">Top Codes</span>
                {couponStats.topCoupons.map((c) => (
                  <div key={c.code} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                    <span className="font-mono font-bold text-slate-800">{c.code}</span>
                    <span className="text-slate-500">{c.usageCount} uses · {c.status}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card enableHover>
          <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
                <PhoneCall className="size-4 text-primary" /> CRM Lead Conversion ({timeRange})
              </CardTitle>
              <CardDescription className="text-xs">Enquiries captured vs. converted customers</CardDescription>
            </div>
            <Link href="/admin/crm" className="text-xs font-bold text-primary hover:underline">
              Open CRM
            </Link>
          </CardHeader>
          <CardContent className="p-5 grid grid-cols-3 gap-3 text-center">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/70">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Leads</span>
              <span className="text-xl font-black text-slate-900">{crmStats.totalLeads}</span>
            </div>
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200/70">
              <span className="text-[10px] font-bold text-amber-700 uppercase block">New / Open</span>
              <span className="text-xl font-black text-amber-900">{crmStats.newLeads}</span>
            </div>
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200/70">
              <span className="text-[10px] font-bold text-emerald-700 uppercase flex items-center justify-center gap-1">
                <CheckCircle2 className="size-3" /> Converted
              </span>
              <span className="text-xl font-black text-emerald-800">
                {crmStats.convertedLeads} ({crmStats.leadConversionRate}%)
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
