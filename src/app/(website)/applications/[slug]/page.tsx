"use client";

import { downloadFile } from "@/utils/download";

import React, { use, useState, useEffect, useMemo } from "react";
import { notFound, useSearchParams } from "next/navigation";
import { WorkspaceSkeleton } from "@/components/ui/skeletons";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Button from "@/components/common/Button";
import Breadcrumb from "@/components/common/Breadcrumb";
import {
  getApplicationBySlug,
  updateApplication,
  ApplicationCase,
  certificateDownloadName,
  buildApplicationFormDataPayload,
} from "@/lib/applications";
import { notify } from "@/lib/notify";
import FieldValue from "@/components/common/FieldValue";
import QueryResponseModal from "@/components/forms/QueryResponseModal";
import StatusBadge from "@/components/common/StatusBadge";
import {
  FileCheck,
  UploadCloud,
  CheckCircle,
  CheckCircle2,
  FileText,
  CreditCard,
  Download,
  AlertCircle,
  AlertTriangle,
  Activity,
  ArrowRight,
  ArrowDown,
  ShieldAlert,
  Loader2,
  User,
  ExternalLink,
  Lock,
  Check,
  MessageSquare,
  ShieldCheck,
  Send,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { getServiceConfig } from "@/features/services/registry";
import DynamicForm from "@/features/services/components/DynamicForm";
import {
  mapBusinessProfileToFormDefaults,
  mergeFormInitialValues,
} from "@/features/services/utils/form-prefill";
import { getUserProfileWithBusinessAction } from "@/lib/actions/profile";
import { MultiFileUpload, UploadedFile } from "@/components/upload";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default function ApplicationWorkspacePage({ params }: PageProps) {
  const { slug } = use(params);
  const searchParams = useSearchParams();
  const applicationIdParam = searchParams.get("id");
  const lookupKey = applicationIdParam || slug;
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === "ADMIN";

  // Find corresponding service definitions
  const serviceConfig = getServiceConfig(slug);
  if (!serviceConfig) {
    notFound();
  }

  // Load and sync application case from client storage
  const [appCase, setAppCase] = useState<ApplicationCase | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [supportingDocs, setSupportingDocs] = useState<UploadedFile[]>([]);
  const [profileDefaults, setProfileDefaults] = useState<Record<string, string>>({});
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);

  useEffect(() => {
    getUserProfileWithBusinessAction()
      .then((res) => {
        if (res.success && res.data) {
          setProfileDefaults(
            mapBusinessProfileToFormDefaults(res.data.user, res.data.businessProfile),
          );
        }
      })
      .finally(() => setProfileLoaded(true));
  }, []);

  const formInitialValues = useMemo(() => {
    if (!appCase) return {};
    const fromApplication = {
      applicantName: appCase.customerName,
      fullName: appCase.customerName,
      mobileNumber: appCase.customerPhone,
      registeredAddress: appCase.address,
      ...Object.fromEntries(
        Object.entries(appCase.formData || {}).filter(([key]) => !key.startsWith("_")),
      ),
    };
    return mergeFormInitialValues(fromApplication, profileDefaults);
  }, [appCase, profileDefaults]);

  // Sync application status from backend with visibility pause & exponential backoff on errors
  useEffect(() => {
    let active = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let errorStreak = 0;

    const scheduleNext = (delayMs: number) => {
      if (!active) return;
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(pollApp, delayMs);
    };

    const loadApp = async (): Promise<boolean> => {
      try {
        const activeApp = await getApplicationBySlug(lookupKey);
        if (active && activeApp) {
          setAppCase(activeApp);
          setIsInitialLoading(false);
        }
        errorStreak = 0;
        return true;
      } catch (err) {
        errorStreak = Math.min(errorStreak + 1, 4);
        console.warn("Application fetch status:", err);
        return false;
      }
    };

    const pollApp = async () => {
      if (!active) return;
      if (document.visibilityState === "visible") {
        await loadApp();
      }
      const nextDelay = Math.min(60000, 10000 * Math.pow(2, errorStreak));
      scheduleNext(nextDelay);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && active) {
        if (timerId) clearTimeout(timerId);
        void pollApp();
      }
    };

    void pollApp();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [lookupKey]);

  // Simulation loading states
  const [isGeneratingInvoice, setIsGeneratingInvoice] = useState(false);
  const [isDownloadingCert, setIsDownloadingCert] = useState(false);
  const [isQueryModalOpen, setIsQueryModalOpen] = useState(false);

  // Status timeline configurations
  const timelineSteps = [
    {
      key: "PAYMENT_CONFIRMED",
      label: appCase?.status === "PAYMENT_PENDING" ? "Payment Pending" : "Payment Clear",
      desc: appCase?.status === "PAYMENT_PENDING" ? "Awaiting fee payment" : "Fees cleared successfully",
      icon: CreditCard,
    },
    {
      key: "DOCUMENTS_PENDING",
      label: "Upload Docs",
      desc: "Attach required legal files",
      icon: UploadCloud,
    },
    {
      key: "UNDER_REVIEW",
      label: "Verification",
      desc: "Undergoing compliance review",
      icon: FileText,
    },
    {
      key: "SUBMITTED",
      label: "Govt Filing",
      desc: "Forms sent to ministry",
      icon: Activity,
    },
    {
      key: "APPROVED",
      label: "Issued",
      desc: "Download certificate",
      icon: FileCheck,
    },
  ];

  const getEffectiveActiveIndex = (status?: string) => {
    if (!status) return 1;
    switch (status) {
      case "PAYMENT_PENDING":
        return 0; // Step 0 (Payment Pending) is active, NOT completed
      case "PAYMENT_CONFIRMED":
        return 1; // Step 0 (Payment Clear) is completed; Step 1 (Upload Docs) is active
      case "DOCUMENTS_PENDING":
        return 1; // Step 1 (Upload Docs) is active
      case "UNDER_REVIEW":
        return 2; // Step 2 (Verification) is active
      case "SUBMITTED":
        return 3; // Step 3 (Govt Filing) is active
      case "APPROVED":
        return 4; // Step 4 (Issued) is completed
      default:
        return 1;
    }
  };

  const currentStepIndex = appCase
    ? getEffectiveActiveIndex(appCase.status)
    : 1;

  // Download real PDF Tax Invoice from /api/invoices/[applicationId]
  const triggerInvoiceDownload = async () => {
    if (!appCase) return;
    setIsGeneratingInvoice(true);
    try {
      const res = await fetch(`/api/invoices/${encodeURIComponent(appCase.id)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        notify.error(err.error || "Unable to download invoice.");
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const filename = filenameMatch?.[1] || `Invoice-${appCase.id}.pdf`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify.success("Tax Invoice PDF downloaded.");
    } catch {
      notify.error("Network error while downloading Tax Invoice.");
    } finally {
      setIsGeneratingInvoice(false);
    }
  };

  const triggerCertificateDownload = (certUrl: string, certName: string) => {
    if (!appCase) return;

    setIsDownloadingCert(true);
    downloadFile(certUrl, certificateDownloadName(appCase.serviceTitle, certName));
    setTimeout(() => setIsDownloadingCert(false), 800);
  };

  const handleScrollToQuery = () => {
    const firstTarget =
      document.querySelector('[data-queried-field="true"]') ||
      document.getElementById("filing-form-workspace");
    if (firstTarget) {
      firstTarget.scrollIntoView({ behavior: "smooth", block: "center" });
      const input = firstTarget.querySelector("input, textarea, select") as HTMLElement | null;
      input?.focus();
    }
  };

  if (isInitialLoading) {
    return (
      <Section className="bg-slate-50/50 min-h-screen pt-8 pb-20">
        <Container className="max-w-6xl">
          <WorkspaceSkeleton />
        </Container>
      </Section>
    );
  }

  if (!appCase) {
    return (
      <Section className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
        <Container className="max-w-md text-center bg-white border border-slate-200/90 p-6 sm:p-8 rounded-2xl shadow-sm space-y-5">
          <div className="size-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200/60 shadow-2xs">
            <ShieldAlert size={28} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Application Workspace
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
              No active application record was found for <strong className="text-slate-800">{serviceConfig.title}</strong>. Please initiate registration to unlock this filing workspace.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2.5">
            <Link href={`/services/${slug}`} className="w-full">
              <Button fullWidth variant="primary" size="md" className="font-bold text-xs min-h-[44px]" rightIcon={<ArrowRight size={14} className="shrink-0" />}>
                <span className="sm:hidden">Start Filing</span>
                <span className="hidden sm:inline">Start {serviceConfig.title} Filing</span>
              </Button>
            </Link>
            <Link href="/services" className="w-full">
              <Button fullWidth variant="outline" size="md" className="font-bold text-xs min-h-[44px]">
                <span className="sm:hidden">Browse Services</span>
                <span className="hidden sm:inline">Browse All Services Catalog</span>
              </Button>
            </Link>
          </div>
        </Container>
      </Section>
    );
  }

  return (
    <Section className="bg-slate-50/50 min-h-screen pt-6 sm:pt-8 pb-16 sm:pb-20">
      <Container className="max-w-6xl space-y-6 sm:space-y-8 px-4 sm:px-6">
        {/* Navigation Breadcrumb */}
        <Breadcrumb
          items={[
            { label: "Services", href: "/services" },
            { label: serviceConfig.title, href: `/services/${slug}` },
            { label: "Workspace" },
          ]}
        />

        {/* Executive Workspace Command Header Hero */}
        <div className="rounded-2xl bg-slate-900 text-white p-4 sm:p-6 md:p-8 shadow-sm border border-slate-800">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-mono font-medium text-slate-300 bg-slate-800 border border-slate-700 px-3 py-1 rounded-md">
                Ref ID: {appCase.id}
              </span>
              <StatusBadge
                status={
                  appCase.queryStatus ||
                  (appCase.query ? "QUERY_RAISED" : appCase.status)
                }
                size="md"
              />
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-slate-800">
              <div>
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-white">
                  {appCase.serviceTitle}
                </h1>
                <p className="text-xs text-slate-300 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    Applicant:{" "}
                    <strong className="text-white">
                      {appCase.customerName}
                    </strong>
                  </span>
                  <span>&middot;</span>
                  <span>
                    Filed{" "}
                    {new Date(appCase.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={triggerInvoiceDownload}
                  disabled={isGeneratingInvoice}
                  className="text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border-slate-700 min-h-[38px] sm:min-h-[42px] px-3 touch-manipulation flex items-center gap-1.5"
                  leftIcon={
                    isGeneratingInvoice ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <FileText size={14} />
                    )
                  }
                  title="Download Tax Invoice"
                >
                  <span className="sm:hidden">Invoice</span>
                  <span className="hidden sm:inline">Download Invoice</span>
                </Button>

                {isAdmin && (
                  <Link href="/admin" target="_blank">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs text-slate-200 bg-slate-800 hover:bg-slate-700 border-slate-700 font-semibold min-h-[38px] sm:min-h-[42px] px-3 touch-manipulation flex items-center gap-1.5"
                      title="Open Backoffice Admin Console"
                    >
                      <ExternalLink size={13} />
                      <span className="sm:hidden">Admin</span>
                      <span className="hidden sm:inline">Admin Console</span>
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Query Alert Warning Banner & Customer Response Trigger */}
        {(appCase.query || appCase.queryResponse) && (
          <div
            className={`p-4 sm:p-5 rounded-xl border shadow-sm space-y-3.5 ${
              appCase.queryStatus === "CLIENT_RESPONDED"
                ? "bg-primary-light/90 border-primary-border text-primary"
                : "bg-amber-50/90 border-amber-200 text-amber-950"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`size-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    appCase.queryStatus === "CLIENT_RESPONDED"
                      ? "bg-primary-light text-primary"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  <AlertTriangle size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="font-extrabold text-sm">
                    {appCase.queryStatus === "CLIENT_RESPONDED"
                      ? "Clarification Response Submitted"
                      : "Action Required: Compliance Clarification Needed"}
                  </h3>
                  <p className="text-xs font-semibold leading-relaxed opacity-90">
                    "
                    {appCase.query ||
                      appCase.queryNote ||
                      "Please review and re-upload required verification details."}
                    "
                  </p>
                </div>
              </div>

              {appCase.queryStatus !== "CLIENT_RESPONDED" ? (
                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleScrollToQuery}
                    className="flex-1 sm:flex-initial text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer flex items-center justify-center gap-1.5 min-h-[42px] px-3 touch-manipulation"
                    leftIcon={<ArrowDown size={14} className="shrink-0" />}
                    title="Review and correct highlighted form fields"
                  >
                    <span className="sm:hidden">Edit Form</span>
                    <span className="hidden sm:inline">Edit In Form</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsQueryModalOpen(true)}
                    className="flex-1 sm:flex-initial text-xs font-bold bg-white text-slate-800 border-amber-300 hover:bg-amber-50 shadow-xs cursor-pointer flex items-center justify-center gap-1.5 min-h-[42px] px-3 touch-manipulation"
                    leftIcon={<MessageSquare size={14} className="shrink-0" />}
                    title="Submit written response or re-upload files in modal"
                  >
                    <span className="sm:hidden">Reply</span>
                    <span className="hidden sm:inline">Reply via Modal</span>
                  </Button>
                </div>
              ) : (
                <span className="text-[11px] font-extrabold text-primary bg-primary-light px-3 py-1 rounded-full border border-primary-border shrink-0 self-start">
                  Pending Review
                </span>
              )}
            </div>

            {/* Client Reply Summary if present */}
            {appCase.queryResponse && (
              <div className="pt-2 border-t border-primary-border/80 text-xs text-slate-700 space-y-1">
                <span className="font-bold text-[11px] text-primary uppercase tracking-wider block">
                  Your Submitted Reply:
                </span>
                <p className="italic bg-white/90 p-2.5 rounded-lg border border-primary-border text-slate-800 font-medium">
                  "{appCase.queryResponse}"
                </p>
              </div>
            )}
          </div>
        )}

        {/* Dynamic Timeline Stepper (Step 8: Application Tracking) */}
        <div className="bg-white border border-slate-200/90 p-4 sm:p-6 md:p-8 rounded-2xl shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <h2 className="font-bold text-slate-900 text-sm tracking-tight flex items-center gap-2">
              <span className="size-2 rounded-full bg-primary" />
              Application Progress Tracker
            </h2>
            <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
              Step {currentStepIndex + 1} of 5
            </span>
          </div>

          <div className="relative">
            {/* Background Connector Bar (Desktop & Tablet) */}
            <div className="absolute top-[21px] left-[8%] right-[8%] h-0.75 bg-slate-100 hidden md:block rounded-full z-0" />

            {/* Active Connector Bar (Desktop & Tablet) */}
            <div
              className="absolute top-[21px] left-[8%] w-[84%] h-0.75 bg-green-600 hidden md:block rounded-full z-0 origin-left transition-transform duration-500 ease-out"
              style={{ transform: `scaleX(${currentStepIndex / 4})` }}
            />

            {/* Background Connector Bar (Mobile) */}
            <div className="absolute left-5 top-5 bottom-5 w-0.75 bg-slate-100 md:hidden rounded-full z-0" />

            {/* Active Connector Bar (Mobile) */}
            <div
              className="absolute left-5 top-5 bottom-5 w-0.75 bg-green-600 md:hidden rounded-full z-0 origin-top transition-transform duration-500 ease-out"
              style={{ transform: `scaleY(${currentStepIndex / 4})` }}
            />

            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 md:gap-2 lg:gap-4 relative z-10">
              {timelineSteps.map((step, idx) => {
                const isCompleted =
                  idx < currentStepIndex || appCase.status === "APPROVED";
                const isActive =
                  idx === currentStepIndex && appCase.status !== "APPROVED";
                const isPending =
                  idx > currentStepIndex && appCase.status !== "APPROVED";

                const StepIcon = step.icon;

                return (
                  <div
                    key={step.key}
                    className="flex flex-row md:flex-col items-center md:items-center md:text-center gap-3.5 md:gap-2.5 group"
                  >
                    {/* Stepper Circle Icon */}
                    <div
                      className={`size-10 md:size-10.5 lg:size-11 rounded-full flex items-center justify-center transition-colors duration-300 relative shrink-0 ${
                        isCompleted
                          ? "bg-green-600 text-white shadow-xs ring-2 ring-green-100"
                          : isActive
                            ? "bg-primary text-white shadow-xs ring-4 ring-primary-light scale-105"
                            : "bg-white text-slate-500 border-2 border-slate-200"
                      }`}
                    >
                      {isCompleted ? (
                        <Check size={16} className="stroke-3" />
                      ) : (
                        <StepIcon
                          size={16}
                          className={cn(
                            "transition-colors",
                            isActive
                              ? "text-white"
                              : isPending
                                ? "text-slate-400"
                                : "",
                          )}
                        />
                      )}
                    </div>

                    {/* Step Labels & Info */}
                    <div className="text-left md:text-center space-y-0.5 min-w-0">
                      <h3
                        className={`font-bold text-xs tracking-tight transition-colors truncate md:whitespace-normal ${
                          isCompleted
                            ? "text-green-700"
                            : isActive
                              ? "text-primary font-extrabold"
                              : "text-slate-700"
                        }`}
                      >
                        {step.label}
                      </h3>
                      <p
                        className={`text-[11px] leading-tight transition-colors max-w-40 md:mx-auto ${
                          isActive
                            ? "text-slate-600 font-medium"
                            : "text-slate-400"
                        }`}
                      >
                        {step.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Workspace Split */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Dynamic Schema-Driven Filing Form & Upload Portal */}
          <div className="lg:col-span-2 space-y-6">
            {/* Dynamic Schema-Driven Form Engine */}
            <div id="filing-form-workspace" className="space-y-4">
              {appCase.status === "PAYMENT_PENDING" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2.5">
                    <CreditCard size={16} className="text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Payment Pending</p>
                      <p className="text-amber-800 mt-0.5">
                        Complete checkout payment for this service before submitting your registration form and documents.
                      </p>
                    </div>
                  </div>
                  <Link href={`/services/${appCase.serviceSlug}`} className="shrink-0">
                    <Button variant="primary" size="sm" className="text-xs font-bold cursor-pointer">
                      Complete Payment
                    </Button>
                  </Link>
                </div>
              )}

              {profileLoaded ? (
                <DynamicForm
                  config={serviceConfig}
                  applicationId={appCase.id}
                  isSubmitting={isFormSubmitting}
                  disabled={
                    appCase
                      ? appCase.status === "PAYMENT_PENDING" ||
                        ((appCase.status === "UNDER_REVIEW" ||
                          appCase.status === "SUBMITTED" ||
                          appCase.status === "APPROVED") &&
                          !appCase.query)
                      : false
                  }
                  initialValues={formInitialValues}
                  fieldQueries={(appCase.formData as any)?._fieldQueries}
                  docVerifications={(appCase.formData as any)?._docVerification}
                  globalQuery={appCase.query || appCase.queryNote}
                  onSubmit={async (formData) => {
                    setIsFormSubmitting(true);
                    try {
                      notify.loading({
                        title: "Submitting Filing Application...",
                        description:
                          "Transmitting dynamic form payload to backend.",
                      });

                      const payload = buildApplicationFormDataPayload(
                        formData as Record<string, any>,
                        supportingDocs
                      );

                      const hasActiveQuery = Boolean(
                        appCase.query ||
                          (appCase.formData as any)?._fieldQueries ||
                          (appCase.formData as any)?._docVerification
                      );
                      const isResolvingQuery =
                        hasActiveQuery && appCase.queryStatus !== "CLIENT_RESPONDED";

                      const updatedFormData = {
                        ...payload,
                        ...(isResolvingQuery ? { _fieldQueries: {} } : {}),
                      };

                      const result = await updateApplication(appCase.id, {
                        status: "UNDER_REVIEW",
                        query: isResolvingQuery ? "" : undefined,
                        queryStatus: isResolvingQuery ? "CLIENT_RESPONDED" : undefined,
                        queryResponse: isResolvingQuery
                          ? "Client revised registration details in workspace."
                          : undefined,
                        formData: updatedFormData,
                      });

                      if (!result.success) {
                        throw new Error(result.error || "Failed to submit application.");
                      }

                      const activeApp = await getApplicationBySlug(appCase.id || lookupKey);
                      setAppCase(activeApp);
                      notify.success({
                        title: isResolvingQuery ? "Corrections Submitted! 🎉" : "Filing Application Submitted! 🎉",
                        description: isResolvingQuery
                          ? "Your updated details have been submitted to the compliance officer."
                          : "Your application has been submitted for compliance review.",
                      });
                    } catch (err: unknown) {
                      notify.error({
                        title: "Submission Error",
                        description:
                          err instanceof Error && !err.message.startsWith("HTTP")
                            ? err.message
                            : "Failed to submit application. Please try again.",
                      });
                    } finally {
                      setIsFormSubmitting(false);
                    }
                  }}
                />
              ) : (
                <div className="py-8 text-center text-xs text-slate-500">
                  Loading form profile data...
                </div>
              )}
            </div>

            {/* Additional Supporting Documents MultiFileUpload Portal */}
            <div className="bg-white border border-slate-200/90 rounded-lg p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <UploadCloud size={16} className="text-primary" />
                  Upload Additional Supporting Documents & Attachments
                </h3>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md">
                Attach supporting verification files for your filing (e.g.
                Utility Bills, Property Leases, NOCs, Bank Statements, Financial
                Audit Reports).
              </p>
              <MultiFileUpload
                label="Supporting Attachments (Up to 10 files, max 10MB each)"
                value={supportingDocs}
                onChange={setSupportingDocs}
                maxFiles={10}
                maxSizeMb={10}
                allowedTypes={["pdf", "png", "jpg", "jpeg"]}
                disabled={appCase.status === "APPROVED"}
                applicationId={appCase.id}
              />
            </div>
          </div>

          {/* Checkout pricing, Invoices, and Delivery Vault (Steps 6 & 9) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
            {/* Payment Details Card (Step 6) */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                <CreditCard size={16} className="text-primary" />
                Payment Breakdown
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Government Fees</span>
                  <span>₹{appCase.governmentFee}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Professional Filing Fees</span>
                  <span>₹{appCase.professionalFee}</span>
                </div>
                <div className="border-t border-slate-150 pt-2 flex justify-between font-bold text-sm text-slate-900">
                  <span>
                    {appCase.status === "PAYMENT_PENDING" ? "Total Amount Due" : "Total Amount Paid"}
                  </span>
                  <span className={appCase.status === "PAYMENT_PENDING" ? "text-amber-700" : "text-primary"}>
                    ₹{appCase.totalFee}
                  </span>
                </div>
              </div>

              {appCase.status !== "PAYMENT_PENDING" && (
                <div className="pt-2">
                  <Button
                    className="text-xs font-bold py-2.5 min-h-[42px] touch-manipulation"
                    variant="outline"
                    fullWidth
                    onClick={triggerInvoiceDownload}
                    disabled={isGeneratingInvoice}
                    leftIcon={
                      isGeneratingInvoice ? (
                        <Loader2 size={14} className="animate-spin shrink-0" />
                      ) : (
                        <FileText size={14} className="shrink-0" />
                      )
                    }
                  >
                    {isGeneratingInvoice ? (
                      "Generating..."
                    ) : (
                      <>
                        <span className="sm:hidden">Invoice Receipt</span>
                        <span className="hidden sm:inline">Download Invoice Receipt</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            {/* Compliance Review Desk */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-3.5 text-xs">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                <User size={16} className="text-primary" />
                Compliance Review Desk
              </h3>
              <div className="flex items-center gap-3">
                <div className="size-9 bg-primary-light border border-primary/20 rounded-full flex items-center justify-center font-bold text-primary shrink-0">
                  CD
                </div>
                <div>
                  <div className="font-bold text-slate-900">
                    Direct Compliance & Legal Desk
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Admin verification & MCA statutory review
                  </div>
                </div>
              </div>
            </div>

            {/* Certificate Vault (Step 9) */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 sm:col-span-2 lg:col-span-1">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                <FileCheck size={16} className="text-primary" />
                Certificate Delivery Vault
              </h3>

              {appCase.status === "APPROVED" ? (
                <div className="space-y-3 py-2">
                  <div className="text-center space-y-2">
                    <div className="size-10 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto">
                      <CheckCircle size={20} />
                    </div>
                    <h4 className="font-semibold text-xs text-slate-800">
                      Registration Approved!
                    </h4>
                    <p className="text-xs text-slate-500 leading-normal px-2">
                      Official certificates have been issued. Download them below.
                    </p>
                  </div>

                  {(appCase.issuedCertificates?.length ?? 0) > 0 ? (
                    <div className="space-y-2">
                      {appCase.issuedCertificates!.map((cert) => (
                        <div
                          key={cert.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
                        >
                          <div className="min-w-0 text-left">
                            <p className="text-xs font-semibold text-slate-800 truncate">
                              {cert.certificateName}
                            </p>
                            {cert.issuedDate && (
                              <p className="text-xs text-slate-500">
                                Issued {new Date(cert.issuedDate).toLocaleDateString("en-IN")}
                              </p>
                            )}
                          </div>
                          <Button
                            size="sm"
                            onClick={() =>
                              triggerCertificateDownload(
                                cert.certificateUrl,
                                cert.certificateName,
                              )
                            }
                            disabled={isDownloadingCert}
                            className="min-h-[38px] px-3 touch-manipulation shrink-0"
                            title={`Download ${cert.certificateName}`}
                            leftIcon={
                              isDownloadingCert ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Download size={14} />
                              )
                            }
                          >
                            <span className="hidden sm:inline">Download</span>
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 text-center">
                      No documents uploaded yet. They will be delivered here upon release.
                    </p>
                  )}
                </div>
              ) : (
                /* Locked Vault Panel */
                <div className="text-center py-6 space-y-2">
                  <div className="size-10 bg-slate-100 text-slate-500 rounded-full flex items-center justify-center mx-auto">
                    <Lock size={18} className="text-slate-500" />
                  </div>
                  <h4 className="font-semibold text-xs text-slate-700">
                    Vault Locked
                  </h4>
                  <p className="text-xs text-slate-500 leading-normal px-6 max-w-xs mx-auto">
                    Download will be unlocked automatically once the application
                    reaches APPROVED status.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>

      {/* Query Response Modal */}
      <QueryResponseModal
        application={appCase}
        isOpen={isQueryModalOpen}
        onClose={() => setIsQueryModalOpen(false)}
        onSuccess={async () => {
          const activeApp = await getApplicationBySlug(slug);
          setAppCase(activeApp);
        }}
      />
    </Section>
  );
}
