import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-response";

function getRangeStartDate(range: string, now: Date): Date {
  const start = new Date(now);
  switch (range) {
    case "1M":
      start.setDate(start.getDate() - 30);
      return start;
    case "3M":
      start.setMonth(start.getMonth() - 3);
      return start;
    case "YTD":
      return new Date(now.getFullYear(), 0, 1);
    case "6M":
    default:
      start.setMonth(start.getMonth() - 6);
      return start;
  }
}

function formatMonthKey(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json(
        { error: "Access denied. Admin privileges required." },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "6M";
    const now = new Date();
    const startDate = getRangeStartDate(range, now);

    const [applications, coupons, leads] = await Promise.all([
      prisma.application.findMany({
        where: { createdAt: { gte: startDate } },
        select: {
          id: true,
          serviceTitle: true,
          customerName: true,
          status: true,
          governmentFee: true,
          totalFee: true,
          queryText: true,
          formData: true,
          createdAt: true,
          payments: {
            where: { status: "SUCCESS" },
            orderBy: { createdAt: "desc" },
            select: {
              amount: true,
              discountAmount: true,
              couponCode: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.coupon.findMany({
        select: {
          code: true,
          status: true,
          usageCount: true,
        },
        orderBy: { usageCount: "desc" },
      }),
      prisma.crmLead.findMany({
        where: { createdAt: { gte: startDate } },
        select: {
          leadStatus: true,
        },
      }),
    ]);

    let grossCollected = 0;
    let govtFee = 0;
    let totalDiscountGiven = 0;

    const paidApps = applications.filter(
      (app) => app.status !== "PAYMENT_PENDING" || app.payments.length > 0,
    );

    const ledgerRows = paidApps.map((app) => {
      const paymentTotal =
        app.payments.length > 0
          ? app.payments.reduce((sum, p) => sum + (p.amount || 0), 0)
          : app.totalFee || 0;
      const appDiscount = app.payments.reduce(
        (sum, p) => sum + (p.discountAmount || 0),
        0,
      );
      const couponCode = app.payments.find((p) => p.couponCode)?.couponCode || "";
      const appGovt = app.governmentFee || 0;
      const netProGross = Math.max(0, paymentTotal - appGovt);
      const taxableProFee = Math.round((netProGross / 1.18) * 100) / 100;
      const appGst = Math.round((netProGross - taxableProFee) * 100) / 100;

      grossCollected += paymentTotal;
      govtFee += appGovt;
      totalDiscountGiven += appDiscount;

      return {
        refId: app.id,
        date: app.createdAt.toISOString(),
        customerName: app.customerName,
        serviceTitle: app.serviceTitle,
        govtFee: appGovt,
        taxableProFee,
        gstTax: appGst,
        discountAmount: appDiscount,
        couponCode,
        totalPaid: paymentTotal,
        status: app.status,
      };
    });

    const netProGross = Math.max(0, grossCollected - govtFee);
    const proFeeTaxable = Math.round((netProGross / 1.18) * 100) / 100;
    const gstTax = Math.round((netProGross - proFeeTaxable) * 100) / 100;
    const profitMargin =
      grossCollected > 0
        ? Number(((netProGross / grossCollected) * 100).toFixed(1))
        : 0;

    // Filing status & bottlenecks
    const approvedCount = applications.filter((a) => a.status === "APPROVED").length;
    const activeCount = applications.filter(
      (a) => a.status !== "APPROVED" && a.status !== "REJECTED",
    ).length;
    const completionRate =
      applications.length > 0
        ? Math.round((approvedCount / applications.length) * 100)
        : 0;

    let openQueries = 0;
    let defectiveDocs = 0;
    const stageCounts: Record<string, number> = {
      PAYMENT_PENDING: 0,
      PAYMENT_CONFIRMED: 0,
      DOCUMENTS_PENDING: 0,
      UNDER_REVIEW: 0,
      SUBMITTED: 0,
      APPROVED: 0,
    };

    for (const app of applications) {
      if (stageCounts[app.status] !== undefined) {
        stageCounts[app.status] += 1;
      }
      const formObj = (app.formData as Record<string, any>) || {};
      const hasFieldQueries =
        formObj._fieldQueries && Object.keys(formObj._fieldQueries).length > 0;
      if (app.queryText || hasFieldQueries) {
        openQueries += 1;
      }
      const docVerif = (formObj._docVerification || {}) as Record<
        string,
        { status?: string }
      >;
      if (Object.values(docVerif).some((v) => v?.status === "DEFECTIVE")) {
        defectiveDocs += 1;
      }
    }

    // Time-series Revenue Trend
    const bucketMap = new Map<
      string,
      { month: string; gtv: number; proFee: number; govtFee: number; gstTax: number }
    >();

    if (range === "1M") {
      for (let w = 1; w <= 4; w++) {
        const label = `Week ${w}`;
        bucketMap.set(label, { month: label, gtv: 0, proFee: 0, govtFee: 0, gstTax: 0 });
      }
      for (const row of ledgerRows) {
        const d = new Date(row.date);
        const daysAgo = Math.max(
          0,
          Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)),
        );
        const weekIdx = Math.min(4, Math.max(1, 4 - Math.floor(daysAgo / 7.5)));
        const bucket = bucketMap.get(`Week ${weekIdx}`)!;
        bucket.gtv += row.totalPaid;
        bucket.proFee += row.taxableProFee;
        bucket.govtFee += row.govtFee;
        bucket.gstTax += row.gstTax;
      }
    } else {
      const monthCount =
        range === "3M" ? 3 : range === "YTD" ? now.getMonth() + 1 : 6;
      for (let i = monthCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = formatMonthKey(d);
        bucketMap.set(key, { month: key, gtv: 0, proFee: 0, govtFee: 0, gstTax: 0 });
      }
      for (const row of ledgerRows) {
        const key = formatMonthKey(new Date(row.date));
        const bucket = bucketMap.get(key);
        if (bucket) {
          bucket.gtv += row.totalPaid;
          bucket.proFee += row.taxableProFee;
          bucket.govtFee += row.govtFee;
          bucket.gstTax += row.gstTax;
        }
      }
    }

    const revenueTrend = Array.from(bucketMap.values()).map((b) => ({
      ...b,
      gtv: Math.round(b.gtv),
      proFee: Math.round(b.proFee),
      govtFee: Math.round(b.govtFee),
      gstTax: Math.round(b.gstTax),
    }));

    // Top Services by Revenue (Donut)
    const serviceRevMap = new Map<string, { value: number; count: number }>();
    for (const row of ledgerRows) {
      const cur = serviceRevMap.get(row.serviceTitle) || { value: 0, count: 0 };
      cur.value += row.totalPaid;
      cur.count += 1;
      serviceRevMap.set(row.serviceTitle, cur);
    }

    const sortedServices = Array.from(serviceRevMap.entries()).sort(
      (a, b) => b[1].value - a[1].value,
    );
    const palette = ["var(--primary)", "#10B981", "#F59E0B", "#3B82F6", "#8B5CF6", "#64748B"];
    const topFive = sortedServices.slice(0, 5);
    const others = sortedServices.slice(5);

    const categoryDistribution = topFive.map(([name, stats], idx) => ({
      name,
      value: Math.round(stats.value),
      count: stats.count,
      percent: grossCollected > 0 ? Math.round((stats.value / grossCollected) * 100) : 0,
      color: palette[idx % palette.length],
    }));

    if (others.length > 0) {
      const otherVal = others.reduce((s, [, st]) => s + st.value, 0);
      const otherCnt = others.reduce((s, [, st]) => s + st.count, 0);
      categoryDistribution.push({
        name: "Other Services",
        value: Math.round(otherVal),
        count: otherCnt,
        percent: grossCollected > 0 ? Math.round((otherVal / grossCollected) * 100) : 0,
        color: palette[5],
      });
    }

    // Filing Volume by Top Services (Bar)
    const volMap = new Map<string, { approved: number; active: number }>();
    for (const app of applications) {
      const cur = volMap.get(app.serviceTitle) || { approved: 0, active: 0 };
      if (app.status === "APPROVED") cur.approved += 1;
      else cur.active += 1;
      volMap.set(app.serviceTitle, cur);
    }

    const filingVolume = Array.from(volMap.entries())
      .sort((a, b) => b[1].approved + b[1].active - (a[1].approved + a[1].active))
      .slice(0, 6)
      .map(([title, counts]) => ({
        category: title.length > 16 ? `${title.slice(0, 15)}…` : title,
        approved: counts.approved,
        active: counts.active,
      }));

    // Coupon & CRM stats
    const activeCoupons = coupons.filter((c) => c.status === "ACTIVE").length;
    const totalRedemptions = coupons.reduce((sum, c) => sum + (c.usageCount || 0), 0);
    const topCoupons = coupons.slice(0, 3).map((c) => ({
      code: c.code,
      usageCount: c.usageCount,
      status: c.status,
    }));

    const convertedLeads = leads.filter((l) => l.leadStatus === "CONVERTED").length;
    const newLeads = leads.filter((l) => l.leadStatus === "NEW").length;
    const leadConversionRate =
      leads.length > 0 ? Math.round((convertedLeads / leads.length) * 100) : 0;

    return NextResponse.json(
      {
        range,
        kpis: {
          grossGTV: Math.round(grossCollected),
          proFee: Math.round(proFeeTaxable),
          govtFee: Math.round(govtFee),
          gstTax: Math.round(gstTax),
          profitMargin,
          totalApplicationsCount: applications.length,
          approvedCount,
          activeCount,
          completionRate,
          totalDiscountGiven: Math.round(totalDiscountGiven),
        },
        bottlenecks: {
          underReview: stageCounts.UNDER_REVIEW,
          openQueries,
          defectiveDocs,
        },
        pipelineStages: stageCounts,
        revenueTrend,
        categoryDistribution,
        filingVolume,
        couponStats: {
          activeCoupons,
          totalRedemptions,
          totalDiscountGiven: Math.round(totalDiscountGiven),
          topCoupons,
        },
        crmStats: {
          totalLeads: leads.length,
          newLeads,
          convertedLeads,
          leadConversionRate,
        },
        ledgerRows,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error, "Failed to generate analytics report.");
  }
}
