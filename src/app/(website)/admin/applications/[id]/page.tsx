"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileText,
  Download,
  Award,
  MessageSquare,
  Phone,
  ExternalLink,
  X,
  Paperclip,
  Send,
  Eye,
  Check,
  Lock,
  RotateCcw,
} from "lucide-react";
import Button from "@/components/common/Button";
import DocumentPreviewModal from "@/features/admin/applications/DocumentPreviewModal";
import Input from "@/components/forms/Input";
import FieldValue from "@/components/common/FieldValue";
import { Card, CardContent } from "@/components/ui/card";
import {
  getApplicationBySlug,
  updateApplication,
  ApplicationCase,
  certificateDownloadName,
  resolveDocumentViewUrl,
} from "@/lib/applications";
import { MultiFileUpload, UploadedFile } from "@/components/upload";
import { notify } from "@/lib/notify";
import { formatDate } from "@/utils/formatters";
import { downloadFile } from "@/utils/download";
import {
  areApplicantFilesApproved,
  canAdvanceWorkflowStatus,
  getDocumentsVerificationSummary,
  getSubmittedFormEntries,
  getWorkflowBlockers,
  isFormDataApproved,
  isVerificationLocked,
} from "@/lib/application-workflow";

export default function AdminApplicationDetailPage() {
  const params = useParams();
  const caseId = params.id as string;
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const documentsSectionRef = useRef<HTMLDivElement | null>(null);

  const [application, setApplication] = useState<ApplicationCase | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null);
  const [queryText, setQueryText] = useState("");
  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
  const [isSendingQuery, setIsSendingQuery] = useState(false);
  const [isUploadingCert, setIsUploadingCert] = useState(false);
  const [certName, setCertName] = useState("");
  const [certFiles, setCertFiles] = useState<UploadedFile[]>([]);

  // Document Verification State
  const [docVerifications, setDocVerifications] = useState<
    Record<string, { status: "VERIFIED" | "DEFECTIVE"; reason?: string }>
  >({});
  const [flaggingDocKey, setFlaggingDocKey] = useState<string | null>(null);
  const [flaggingFieldKey, setFlaggingFieldKey] = useState<string | null>(null);
  const [fieldQueryInput, setFieldQueryInput] = useState("");
  const [selectedReason, setSelectedReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [previewDocument, setPreviewDocument] = useState<{
    docKey: string;
    file: UploadedFile;
  } | null>(null);

  const submittedFormEntries = getSubmittedFormEntries(
    application?.formData || {},
  );

  const isLocked = isVerificationLocked(application?.status);

  // Load application details
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const data = await getApplicationBySlug(caseId);
        if (data) {
          setApplication(data);
          setDocVerifications(data.formData?._docVerification || {});
        }
      } catch (err) {
        console.error("Failed to load application detail:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [caseId]);

  // Handle Verify Document
  const handleVerifyDoc = async (docKey: string) => {
    if (!application) return;
    if (isVerificationLocked(application.status)) {
      notify.error("Filing is completed / locked. Verification audit records cannot be modified.");
      return;
    }

    if (docVerifications[docKey]?.status === "DEFECTIVE") {
      notify.error("This document was flagged as defective. Undo the defect flag before approving.");
      return;
    }

    const updatedVerifications = {
      ...docVerifications,
      [docKey]: { status: "VERIFIED" as const },
    };
    setDocVerifications(updatedVerifications);

    const currentForm = (application.formData || {}) as Record<string, any>;
    const res = await updateApplication(application.id, {
      formData: {
        ...currentForm,
        _docVerification: updatedVerifications,
      },
    });

    if (res.success && res.data) {
      setApplication(res.data);
      notify.success(`Document '${docKey.replace(/_/g, " ")}' verified successfully!`);
    } else {
      notify.error("Failed to verify document.");
    }
  };

  // Handle Reset Document Verification (Undo Flag or Revoke Verification)
  const handleResetDocVerification = async (docKey: string) => {
    if (!application) return;
    if (isVerificationLocked(application.status)) {
      notify.error("Filing is completed / locked. Verification audit records cannot be modified.");
      return;
    }

    const updatedVerifications = { ...docVerifications };
    delete updatedVerifications[docKey];
    setDocVerifications(updatedVerifications);

    const currentForm = (application.formData || {}) as Record<string, any>;
    const res = await updateApplication(application.id, {
      formData: {
        ...currentForm,
        _docVerification: updatedVerifications,
      },
    });

    if (res.success && res.data) {
      setApplication(res.data);
      notify.info(`Document '${docKey.replace(/_/g, " ")}' reset to unreviewed state.`);
    } else {
      notify.error("Failed to reset document verification status.");
    }
  };

  // Handle Field-level Query
  const handleSendFieldQuery = async (fieldKey: string) => {
    if (!application || !fieldQueryInput.trim()) {
      notify.error("Please enter a correction note for this field.");
      return;
    }

    if (isVerificationLocked(application.status)) {
      notify.error("Filing is completed / locked. Cannot raise queries on completed filing.");
      return;
    }

    const currentForm = (application.formData || {}) as Record<string, any>;
    const currentQueries = (currentForm._fieldQueries || {}) as Record<string, any>;
    const updatedQueries = {
      ...currentQueries,
      [fieldKey]: {
        message: fieldQueryInput.trim(),
        createdAt: new Date().toISOString(),
      },
    };

    const queryTextMsg = `Correction required on ${fieldKey.replace(/_/g, " ")}: ${fieldQueryInput.trim()}`;

    const res = await updateApplication(application.id, {
      query: queryTextMsg,
      formData: {
        ...currentForm,
        _fieldQueries: updatedQueries,
      },
    });

    if (res.success && res.data) {
      setApplication(res.data);
      setFlaggingFieldKey(null);
      setFieldQueryInput("");
      notify.success(`Query raised on '${fieldKey.replace(/_/g, " ")}' and sent to client.`);
    } else {
      notify.error("Failed to raise query on field.");
    }
  };

  const handleClearFieldQuery = async (fieldKey: string) => {
    if (!application) return;
    if (isVerificationLocked(application.status)) {
      notify.error("Filing is completed / locked. Cannot modify field queries.");
      return;
    }

    const currentForm = (application.formData || {}) as Record<string, any>;
    const currentQueries = { ...((currentForm._fieldQueries || {}) as Record<string, any>) };
    delete currentQueries[fieldKey];

    const hasRemainingQueries = Object.keys(currentQueries).length > 0;

    const res = await updateApplication(application.id, {
      query: hasRemainingQueries ? application.query : "",
      formData: {
        ...currentForm,
        _fieldQueries: currentQueries,
      },
    });

    if (res.success && res.data) {
      setApplication(res.data);
      notify.success(`Query on '${fieldKey.replace(/_/g, " ")}' cleared.`);
    } else {
      notify.error("Failed to clear query.");
    }
  };

  // Handle Flag Defective with Smart Query Auto-fill
  const handleConfirmFlagDefective = async () => {
    if (!application || !flaggingDocKey) return;
    if (isVerificationLocked(application.status)) {
      notify.error("Filing is completed / locked. Cannot flag documents on completed filing.");
      setFlaggingDocKey(null);
      return;
    }
    const reasonText =
      selectedReason === "Other" ? customReason.trim() : selectedReason;
    if (!reasonText) {
      notify.error("Please select or enter a reason for flagging this document.");
      return;
    }

    const updatedVerifications = {
      ...docVerifications,
      [flaggingDocKey]: { status: "DEFECTIVE" as const, reason: reasonText },
    };
    setDocVerifications(updatedVerifications);

    const currentForm = (application.formData || {}) as Record<string, any>;
    const res = await updateApplication(application.id, {
      formData: {
        ...currentForm,
        _docVerification: updatedVerifications,
      },
    });

    if (res.success && res.data) {
      setApplication(res.data);
      const autoQueryMsg = `Document verification issue identified on '${flaggingDocKey.replace(/_/g, " ")}': ${reasonText}. Please re-upload a clear and valid copy.`;
      setQueryText(autoQueryMsg);
      notify.warning(`'${flaggingDocKey.replace(/_/g, " ")}' flagged as defective – Message pre-filled.`);
      setFlaggingDocKey(null);
      setSelectedReason("");
      setCustomReason("");
      setIsMessageModalOpen(true);
    } else {
      notify.error("Failed to flag document.");
    }
  };

  const workflowContext = application
    ? {
        currentStatus: application.status,
        formData: (application.formData || {}) as Record<string, unknown>,
        uploadedDocs: (application.uploadedDocs || {}) as Record<string, unknown>,
        docVerifications,
        hasActiveQuery: Boolean(application.query),
      }
    : null;

  const formApproved = workflowContext
    ? isFormDataApproved(workflowContext.formData)
    : false;
  const filesApproved = workflowContext
    ? areApplicantFilesApproved(
        workflowContext.uploadedDocs,
        workflowContext.docVerifications,
      )
    : false;
  const docSummary = workflowContext
    ? getDocumentsVerificationSummary(
        workflowContext.uploadedDocs,
        workflowContext.docVerifications,
      )
    : { total: 0, verified: 0, pending: 0, defective: 0, allVerified: true };

  const getStatusBlockers = (targetStatus: string) =>
    workflowContext
      ? getWorkflowBlockers({
          ...workflowContext,
          targetStatus,
        })
      : [];

  const canAdvanceTo = (targetStatus: string) =>
    workflowContext
      ? canAdvanceWorkflowStatus({
          ...workflowContext,
          targetStatus,
        })
      : false;

  // Handle Status Update
  const handleUpdateStatus = async (newStatus: string) => {
    if (!application) return;

    const blockers = getStatusBlockers(newStatus);
    if (blockers.length > 0) {
      notify.error(blockers[0]);
      return;
    }

    setIsUpdatingStatus(newStatus);
    try {
      const res = await updateApplication(application.id, {
        status: newStatus as any,
      });
      if (res.success && res.data) {
        setApplication(res.data);
        const statusLabel = newStatus.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
        notify.success(`Filing stage updated to ${statusLabel}.`);
      } else {
        notify.error(res.error || "Failed to update filing stage.");
      }
    } catch (err) {
      notify.error("Failed to update filing stage.");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleApproveFormData = async () => {
    if (!application) return;
    if (isVerificationLocked(application.status)) {
      notify.error("Filing is completed / locked. Form details cannot be modified.");
      return;
    }

    const currentForm = (application.formData || {}) as Record<string, any>;
    const res = await updateApplication(application.id, {
      formData: {
        ...currentForm,
        _formDataApproved: true,
        _formDataApprovedAt: new Date().toISOString(),
      },
    });

    if (res.success && res.data) {
      setApplication(res.data);
      notify.success("Applicant form details approved by admin.");
    } else {
      notify.error("Failed to approve applicant form details.");
    }
  };

  // Raise Customer Query Alert with Smart Field Matching
  const handleRaiseQuery = async () => {
    if (!application || !queryText.trim()) {
      notify.error("Please enter a message for the client.");
      return;
    }
    setIsSendingQuery(true);
    try {
      const currentForm = (application.formData || {}) as Record<string, any>;
      const currentQueries = { ...((currentForm._fieldQueries || {}) as Record<string, any>) };
      const lowerMsg = queryText.toLowerCase();

      // Smart Field Matching
      const formKeys = Object.keys(currentForm).filter((k) => !k.startsWith("_"));
      let smartMatchedCount = 0;

      for (const key of formKeys) {
        const lowerKey = key.toLowerCase();
        const isPanMatch = lowerMsg.includes("pan") && lowerKey.includes("pan");
        const isAddressMatch = lowerMsg.includes("address") && lowerKey.includes("address");
        const isPhoneMatch =
          (lowerMsg.includes("phone") || lowerMsg.includes("mobile")) &&
          (lowerKey.includes("phone") || lowerKey.includes("mobile"));
        const isNameMatch =
          (lowerMsg.includes("trade") || lowerMsg.includes("name")) &&
          (lowerKey.includes("trade") || lowerKey.includes("name"));
        const isAadhaarMatch = lowerMsg.includes("aadhaar") && lowerKey.includes("aadhaar");
        const isEmailMatch = lowerMsg.includes("email") && lowerKey.includes("email");

        if (isPanMatch || isAddressMatch || isPhoneMatch || isNameMatch || isAadhaarMatch || isEmailMatch) {
          currentQueries[key] = {
            message: queryText.trim(),
            createdAt: new Date().toISOString(),
            autoTagged: true,
          };
          smartMatchedCount++;
        }
      }

      const res = await updateApplication(application.id, {
        query: queryText.trim(),
        formData: {
          ...currentForm,
          _fieldQueries: currentQueries,
        },
      });

      if (res.success && res.data) {
        setApplication(res.data);
        setQueryText("");
        setIsMessageModalOpen(false);
        if (smartMatchedCount > 0) {
          notify.success(`Message sent & smart-matched ${smartMatchedCount} field(s) for client correction.`);
        } else {
          notify.success("Message sent to customer workspace.");
        }
      } else {
        notify.error("Failed to send message.");
      }
    } catch (err) {
      notify.error("Failed to send message.");
    } finally {
      setIsSendingQuery(false);
    }
  };

  // Clear Query Alert
  const handleClearQuery = async () => {
    if (!application) return;
    try {
      const currentForm = (application.formData || {}) as Record<string, any>;
      const res = await updateApplication(application.id, {
        query: "",
        formData: {
          ...currentForm,
          _fieldQueries: {},
        },
      });
      if (res.success && res.data) {
        setApplication(res.data);
        setQueryText("");
        notify.success("Customer query and field flags marked as resolved.");
      } else {
        notify.error("Failed to clear query.");
      }
    } catch (err) {
      notify.error("Failed to clear query.");
    }
  };

  // Submit certificate(s)
  const handleIssueCertificate = async () => {
    if (!application) return;

    if (certFiles.length === 0 && !certName.trim()) {
      notify.error("Please attach at least one certificate file or enter a title.");
      return;
    }

    if (application.status !== "SUBMITTED" && application.status !== "APPROVED") {
      notify.error('Advance filing stage to "Submitted to Ministry" before issuing certificates.');
      return;
    }

    setIsUploadingCert(true);
    try {
      const filesToIssue =
        certFiles.length > 0
          ? certFiles
          : [
              {
                name: `${certName.trim()}.pdf`,
                url: "",
                size: "0",
                type: "application/pdf",
              },
            ];

      let successCount = 0;

      for (const file of filesToIssue) {
        if (!file.url) {
          notify.error("Certificate file must be uploaded before issuing.");
          continue;
        }

        const certificateName = certName.trim()
          ? certFiles.length > 1
            ? `${certName.trim()} (${file.name})`
            : certName.trim()
          : file.name;

        const res = await fetch("/api/admin/certificates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            applicationId: application.id,
            certificateName,
            fileUrl: file.url,
            fileName: file.name,
            fileSize: String(file.size),
            fileType: file.type,
          }),
        });

        if (res.ok) {
          successCount++;
        } else {
          const data = await res.json().catch(() => ({}));
          notify.error(data.error || `Failed to issue ${file.name}.`);
        }
      }

      if (successCount > 0) {
        const refreshed = await getApplicationBySlug(application.id);
        if (refreshed) setApplication(refreshed);
        setCertName("");
        setCertFiles([]);
        notify.success(`Issued ${successCount} official certificate(s) to the customer.`);
      }
    } catch (err) {
      notify.error("Failed to issue certificates.");
    } finally {
      setIsUploadingCert(false);
    }
  };

  // Template Quick Click Helper
  const applyTemplate = (template: string) => {
    setQueryText(template);
    setIsMessageModalOpen(true);
    setTimeout(() => {
      messageInputRef.current?.focus();
    }, 50);
  };

  // Close message modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMessageModalOpen) {
        setIsMessageModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMessageModalOpen]);

  // Calculate Next Step Configuration
  const nextStepInfo = useMemo(() => {
    if (!application) return null;
    const status = application.status;

    if (
      status === "PAYMENT_CONFIRMED" ||
      status === "DOCUMENTS_PENDING" ||
      status === "PAYMENT_PENDING"
    ) {
      return {
        target: "UNDER_REVIEW",
        title: "Start verification",
        description: "Review applicant files and begin backoffice CA audit.",
        buttonLabel: "Start review",
        canAdvance: canAdvanceTo("UNDER_REVIEW"),
        blockers: getStatusBlockers("UNDER_REVIEW"),
      };
    }

    if (status === "UNDER_REVIEW") {
      return {
        target: "SUBMITTED",
        title: "Submit to government",
        description: `Send the verified application to the ${application.serviceTitle} portal.`,
        buttonLabel: "Submit to govt",
        canAdvance: canAdvanceTo("SUBMITTED"),
        blockers: getStatusBlockers("SUBMITTED"),
      };
    }

    if (status === "SUBMITTED") {
      return {
        target: "APPROVED",
        title: "Approve and issue certificate",
        description: "Ministry processing is complete. Release the official registration certificate to the client.",
        buttonLabel: "Approve & issue",
        canAdvance: canAdvanceTo("APPROVED"),
        blockers: getStatusBlockers("APPROVED"),
      };
    }

    return {
      target: null,
      title: "Filing completed",
      description: "All statutory requirements satisfied and certificate delivered.",
      buttonLabel: "Completed",
      canAdvance: false,
      blockers: [],
    };
  }, [application, workflowContext, docVerifications]);

  // Action Count Needed
  const itemsNeedingAction = useMemo(() => {
    if (!application) return 0;
    let count = 0;
    if (docSummary.total === 0 || !filesApproved) count++;
    if (!formApproved && submittedFormEntries.length > 0) count++;
    if (application.query) count++;
    return count;
  }, [docSummary, filesApproved, formApproved, submittedFormEntries, application?.query]);

  if (isLoading) {
    return (
      <div className="p-16 text-center space-y-3">
        <Loader2 className="size-8 text-emerald-700 animate-spin mx-auto" />
        <p className="text-xs text-slate-500 font-semibold">
          Loading case workspace...
        </p>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="p-16 text-center space-y-4">
        <AlertTriangle className="size-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">
          Application Case Not Found
        </h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          The requested filing tracking ID{" "}
          <span className="font-mono font-bold text-slate-800">#{caseId}</span>{" "}
          could not be found.
        </p>
        <Link href="/admin/applications">
          <Button variant="primary" size="sm">
            Back to Filing Queue
          </Button>
        </Link>
      </div>
    );
  }

  // Active step ranking for horizontal stepper
  const currentStepMap: Record<string, number> = {
    PAYMENT_PENDING: 0,
    PAYMENT_CONFIRMED: 1,
    DOCUMENTS_PENDING: 1,
    UNDER_REVIEW: 2,
    SUBMITTED: 3,
    APPROVED: 4,
  };
  const activeStepNo = currentStepMap[application.status] ?? 0;

  const stepperSteps = [
    {
      num: 1,
      title: application.status === "PAYMENT_PENDING" ? "Payment pending" : "Payment verified",
      subtitle:
        application.status === "PAYMENT_PENDING"
          ? "Awaiting customer payment"
          : `Razorpay · ${formatDate(application.createdAt)}`,
    },
    {
      num: 2,
      title: "Under verification",
      subtitle: "CA audit and document check",
    },
    {
      num: 3,
      title: "Submitted to ministry",
      subtitle: `Filed on the portal`,
    },
    {
      num: 4,
      title: "Approved and issued",
      subtitle: "Certificate ready to download",
    },
  ];

  const applicantDocsList = Object.entries(application.uploadedDocs || {}).filter(
    ([k]) => !k.startsWith("_"),
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200 pb-16 font-sans">
      {/* Top Breadcrumb */}
      <div>
        <Link
          href="/admin/applications"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft size={14} /> Back to filing queue
        </Link>
      </div>

      {/* Case Header Hero */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="size-14 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0 shadow-2xs">
            <FileText size={26} className="text-emerald-700" />
          </div>
          <div className="space-y-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
              {application.serviceTitle}
            </h1>
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500">
              <span className="font-bold text-slate-800">{application.customerName}</span>
              <span>&middot;</span>
              <span>Submitted {formatDate(application.createdAt)}</span>
              <span>&middot;</span>
              <span className="font-mono text-slate-500 font-semibold">
                #{application.id}
              </span>
            </div>
          </div>
        </div>

        {/* Actions & Status Badge */}
        <div className="shrink-0 flex items-center gap-2.5 self-start md:self-center flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsMessageModalOpen(true)}
            className="flex items-center gap-2 text-xs font-bold border-slate-300 text-slate-700 hover:text-primary hover:border-primary bg-white h-9 px-3.5 rounded-lg shadow-2xs cursor-pointer"
          >
            <MessageSquare size={14} className="text-primary" />
            Message customer
          </Button>
          <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-full px-3.5 py-1 text-xs font-bold shadow-2xs">
            <Check size={14} className="stroke-[2.5]" /> Payment confirmed
          </span>
        </div>
      </div>

      {/* Horizontal Step Progress Bar */}
      <Card>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {stepperSteps.map((step) => {
              const isDone =
                activeStepNo > step.num || application.status === "APPROVED";
              const isInProgress =
                activeStepNo === step.num && application.status !== "APPROVED";

              return (
                <div key={step.num} className="space-y-1.5">
                  <div
                    className={`h-1 w-full rounded-full mb-3 ${
                      isDone
                        ? "bg-emerald-600"
                        : isInProgress
                          ? "bg-blue-600"
                          : "bg-slate-200"
                    }`}
                  />
                  <span
                    className={`text-[11px] font-extrabold uppercase tracking-wider block ${
                      isDone
                        ? "text-emerald-800"
                        : isInProgress
                          ? "text-blue-700"
                          : "text-slate-400"
                    }`}
                  >
                    {step.num} &middot;{" "}
                    {isDone ? "DONE" : isInProgress ? "IN PROGRESS" : "UP NEXT"}
                  </span>
                  <p className="font-bold text-sm text-slate-900 leading-tight">
                    {step.title}
                  </p>
                  <p className="text-xs text-slate-500 leading-normal">
                    {step.subtitle}
                  </p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Main Grid: 2-Column Desktop View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column (Approx 66% width) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 1: NEXT STEP / WORKFLOW STATUS */}
          {(() => {
            const isCompleted = !nextStepInfo?.target;

            return (
              <Card
                className={`overflow-hidden transition-all ${
                  isCompleted
                    ? "border-emerald-200/90 shadow-xs"
                    : "border-slate-200/90 shadow-xs"
                }`}
              >
                {/* Top accent line for completed state */}
                {isCompleted && (
                  <div className="h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />
                )}

                <CardContent className="p-5 sm:p-6 space-y-5">
                  {/* Card Header Eyebrow & Status Badge */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                      {isCompleted ? "WORKFLOW STATUS" : "NEXT STEP"}
                    </span>
                    {isCompleted ? (
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                        <CheckCircle2
                          size={13}
                          className="text-emerald-600 stroke-[2.5]"
                        />
                        <span>All milestones complete</span>
                      </span>
                    ) : itemsNeedingAction > 0 ? (
                      <span className="bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                        <AlertTriangle size={13} className="text-amber-600" />
                        <span>
                          {itemsNeedingAction} item
                          {itemsNeedingAction > 1 ? "s" : ""} need action
                        </span>
                      </span>
                    ) : (
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                        <CheckCircle2
                          size={13}
                          className="text-emerald-600 stroke-[2.5]"
                        />
                        <span>Ready to advance</span>
                      </span>
                    )}
                  </div>

                  {/* Stage Title & Description */}
                  <div className="space-y-1">
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                      {nextStepInfo?.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-normal">
                      {nextStepInfo?.description}
                    </p>
                  </div>

                  {/* Checklist Items */}
                  <div className="space-y-3">
                    {/* 1. Payment Received */}
                    <div
                      className={`p-3.5 sm:p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 shadow-2xs ${
                        application.status === "PAYMENT_PENDING"
                          ? "border-amber-200 bg-amber-50/50 hover:bg-amber-50/70"
                          : "border-slate-200/90 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`size-9 rounded-xl border flex items-center justify-center shrink-0 ${
                            application.status === "PAYMENT_PENDING"
                              ? "bg-amber-100/80 text-amber-800 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-100"
                          }`}
                        >
                          {application.status === "PAYMENT_PENDING" ? (
                            <AlertTriangle size={15} className="stroke-[2.5]" />
                          ) : (
                            <Check size={16} className="stroke-[2.5]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs sm:text-sm">
                            {application.status === "PAYMENT_PENDING"
                              ? "Payment pending"
                              : "Payment received"}
                          </p>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            ₹{(application.totalFee || 0).toLocaleString("en-IN")}{" "}
                            {application.status === "PAYMENT_PENDING"
                              ? "awaiting customer payment"
                              : "paid via Razorpay"}
                          </p>
                        </div>
                      </div>
                      {application.status === "PAYMENT_PENDING" ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100/80 border border-amber-200 px-2.5 py-1 rounded-md shrink-0">
                          Unpaid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md shrink-0">
                          <Check size={12} className="stroke-[2.5] text-emerald-600" />
                          Done
                        </span>
                      )}
                    </div>

                    {/* 2. Customer Queries Resolved */}
                    <div
                      className={`p-3.5 sm:p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 shadow-2xs ${
                        application.query
                          ? "border-amber-200 bg-amber-50/50 hover:bg-amber-50/70"
                          : "border-slate-200/90 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`size-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            application.query
                              ? "bg-amber-100/80 text-amber-800 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-100"
                          }`}
                        >
                          {application.query ? (
                            <AlertTriangle size={15} className="stroke-[2.5]" />
                          ) : (
                            <Check size={16} className="stroke-[2.5]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs sm:text-sm">
                            Customer queries resolved
                          </p>
                          <p
                            className={`text-xs font-medium mt-0.5 truncate ${
                              application.query
                                ? "text-amber-900 font-semibold"
                                : "text-slate-500"
                            }`}
                          >
                            {application.query
                              ? `Active query: "${application.query}"`
                              : "No open queries"}
                          </p>
                        </div>
                      </div>
                      {application.query ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsMessageModalOpen(true)}
                            className="border-slate-300 text-slate-700 hover:bg-white font-bold text-xs py-1 px-3 min-h-[44px] sm:min-h-8 sm:h-8 rounded-lg shrink-0 cursor-pointer touch-manipulation"
                          >
                            Edit query
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleClearQuery}
                            className="border-amber-300 text-amber-900 hover:bg-amber-100 font-bold text-xs py-1 px-3 min-h-[44px] sm:min-h-8 sm:h-8 rounded-lg shrink-0 cursor-pointer bg-white touch-manipulation"
                          >
                            Resolve query
                          </Button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md shrink-0">
                          <Check
                            size={12}
                            className="stroke-[2.5] text-emerald-600"
                          />
                          Done
                        </span>
                      )}
                    </div>

                    {/* 3. Documents Uploaded and Verified */}
                    <div
                      className={`p-3.5 sm:p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 shadow-2xs ${
                        docSummary.total === 0 || !filesApproved
                          ? "border-amber-200 bg-amber-50/50 hover:bg-amber-50/70"
                          : "border-slate-200/90 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`size-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            docSummary.total === 0 || !filesApproved
                              ? "bg-amber-100/80 text-amber-800 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-100"
                          }`}
                        >
                          {docSummary.total === 0 || !filesApproved ? (
                            <AlertTriangle size={15} className="stroke-[2.5]" />
                          ) : (
                            <Check size={16} className="stroke-[2.5]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs sm:text-sm">
                            Documents uploaded and verified
                          </p>
                          <p
                            className={`text-xs font-medium mt-0.5 ${
                              docSummary.total === 0 || !filesApproved
                                ? "text-amber-900 font-semibold"
                                : "text-slate-500"
                            }`}
                          >
                            {docSummary.total === 0
                              ? "The customer has not uploaded any files yet"
                              : filesApproved
                                ? `All ${docSummary.total} documents verified`
                                : `${docSummary.verified}/${docSummary.total} verified (${
                                    docSummary.defective > 0
                                      ? `${docSummary.defective} defective`
                                      : `${docSummary.pending} pending`
                                  })`}
                          </p>
                        </div>
                      </div>

                      {docSummary.total === 0 ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            applyTemplate(
                              "Please upload the required verification documents in your workspace so we can proceed with your application.",
                            );
                          }}
                          className="border-amber-300 text-amber-900 hover:bg-amber-100 font-bold text-xs py-1 px-3 min-h-[44px] sm:min-h-8 sm:h-8 rounded-lg shrink-0 cursor-pointer bg-white touch-manipulation"
                        >
                          Request documents
                        </Button>
                      ) : !filesApproved ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            documentsSectionRef.current?.scrollIntoView({
                              behavior: "smooth",
                            });
                          }}
                          className="border-amber-300 text-amber-900 hover:bg-amber-100 font-bold text-xs py-1 px-3 min-h-[44px] sm:min-h-8 sm:h-8 rounded-lg shrink-0 cursor-pointer bg-white touch-manipulation"
                        >
                          Review documents
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md shrink-0">
                          <Check
                            size={12}
                            className="stroke-[2.5] text-emerald-600"
                          />
                          Done
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Action Section */}
                  {isCompleted ? (
                    <div className="pt-2">
                      <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-emerald-50/80 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="size-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                            <Check size={18} className="stroke-[3]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-emerald-950 uppercase tracking-wide">
                              Application Completed
                            </p>
                            <p className="text-xs text-emerald-800/90 font-medium mt-0.5">
                              All statutory requirements satisfied and certificate
                              delivered.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsMessageModalOpen(true)}
                            className="text-xs font-bold min-h-[44px] sm:min-h-8.5 sm:h-8.5 px-3.5 rounded-lg border-emerald-300 text-emerald-900 bg-white hover:bg-emerald-50 flex items-center gap-1.5 cursor-pointer shadow-2xs touch-manipulation"
                          >
                            <MessageSquare
                              size={14}
                              className="text-emerald-700"
                            />
                            Message customer
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {nextStepInfo?.target && (
                          <Button
                            variant="primary"
                            size="md"
                            onClick={() =>
                              handleUpdateStatus(nextStepInfo.target!)
                            }
                            disabled={
                              isUpdatingStatus !== null ||
                              !nextStepInfo.canAdvance
                            }
                            title={nextStepInfo.blockers[0]}
                            className={`font-bold text-xs py-2.5 px-6 rounded-lg shrink-0 cursor-pointer ${
                              nextStepInfo.canAdvance
                                ? "bg-primary hover:bg-[#155351] text-white shadow-xs"
                                : "bg-slate-200 text-slate-500 cursor-not-allowed border-0 opacity-80"
                            }`}
                          >
                            {isUpdatingStatus ? (
                              <span className="flex items-center gap-1.5">
                                <Loader2 size={14} className="animate-spin" />{" "}
                                Updating...
                              </span>
                            ) : (
                              nextStepInfo.buttonLabel
                            )}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="md"
                          onClick={() => setIsMessageModalOpen(true)}
                          className="font-bold text-xs py-2.5 px-4 rounded-lg shrink-0 border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2 cursor-pointer"
                        >
                          <MessageSquare size={14} />
                          Message customer
                        </Button>
                      </div>
                      <span className="text-xs text-slate-500 leading-relaxed">
                        {application.status === "UNDER_REVIEW"
                          ? "Review applicant files and approve submitted details to proceed to government filing."
                          : application.status === "SUBMITTED"
                            ? "Awaiting ministry verification. Advance once official government approval is confirmed."
                            : "Unlocks after documents are verified. The certificate is issued once the ministry approves."}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}

          {/* 1. Application Details (Full Width Row) */}
          <Card>
            <CardContent className="p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Application details
                  </h3>
                  <p className="text-xs text-slate-500">
                    Applicant profile, contact info, and submitted statutory registration inputs.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {submittedFormEntries.length === 0 && !isLocked && (
                    <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                      Awaiting Client Form
                    </span>
                  )}
                  {submittedFormEntries.length > 0 && !formApproved && !isLocked && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleApproveFormData}
                      className="text-xs font-bold text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 cursor-pointer flex items-center gap-1.5 min-h-[44px] sm:min-h-8 sm:h-8 px-3 rounded-lg touch-manipulation"
                    >
                      <CheckCircle size={13} className="text-emerald-700" />
                      <span>Approve Details</span>
                    </Button>
                  )}
                  {submittedFormEntries.length > 0 && formApproved && (
                    <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full flex items-center gap-1.5">
                      <Check size={13} className="text-emerald-700 stroke-[2.5]" />
                      <span>Approved</span>
                    </span>
                  )}
                  {isLocked && (submittedFormEntries.length === 0 || !formApproved) && (
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full flex items-center gap-1.5">
                      <Lock size={12} />
                      <span>Audit Sealed</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Basic Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50/80 border border-slate-200/70 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px] font-semibold uppercase tracking-wider">
                    Customer Name
                  </span>
                  <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                    {application.customerName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px] font-semibold uppercase tracking-wider">
                    Contact Phone
                  </span>
                  <span className="font-mono font-bold text-slate-800 text-sm mt-0.5 block">
                    {application.customerPhone}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px] font-semibold uppercase tracking-wider">
                    Registered Address
                  </span>
                  <span className="font-medium text-slate-800 text-xs mt-0.5 block">
                    {application.address || "Not provided"}
                  </span>
                </div>
              </div>

              {/* Submitted Dynamic Form Data & Uploaded Documents */}
              {submittedFormEntries.length > 0 && (
                <div className="pt-2 space-y-3">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Submitted Registration Form Fields ({submittedFormEntries.length}):
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {submittedFormEntries.map(([k, v]) => {
                      const fieldQueries = ((application.formData as any)?._fieldQueries || {}) as Record<string, { message: string }>;
                      const currentFieldQuery = fieldQueries[k];
                      const isFlaggingThisField = flaggingFieldKey === k;

                      return (
                        <div
                          key={k}
                          className={`p-3.5 rounded-xl border bg-white space-y-2 text-xs shadow-2xs transition-all ${
                            currentFieldQuery
                              ? "border-amber-300 ring-2 ring-amber-300/30 bg-amber-50/20"
                              : "border-slate-200/80"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 font-bold capitalize block text-[11px]">
                              {k.replace(/_/g, " ")}
                            </span>
                            {currentFieldQuery ? (
                              isLocked ? (
                                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                  Query Recorded
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleClearFieldQuery(k)}
                                  className="text-[10px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded-full cursor-pointer flex items-center gap-1 transition-colors"
                                  title="Click to clear query"
                                >
                                  <span>Query Raised</span>
                                  <span className="font-mono text-slate-500">✕</span>
                                </button>
                              )
                            ) : !isLocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setFlaggingFieldKey(k);
                                  setFieldQueryInput("");
                                }}
                                className="text-[10px] font-semibold text-slate-500 hover:text-amber-800 hover:bg-amber-50 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                              >
                                Flag Query
                              </button>
                            ) : null}
                          </div>

                          <div className="font-medium text-slate-900 break-words">
                            <FieldValue value={v} compact />
                          </div>

                          {currentFieldQuery && (
                            <div className="text-[11px] p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                              <span className="font-bold text-[10px] uppercase tracking-wider block text-amber-800">Note to Client:</span>
                              {currentFieldQuery.message}
                            </div>
                          )}

                          {isFlaggingThisField && (
                            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 pt-2 animate-fade-in">
                              <span className="text-[11px] font-bold text-slate-700 block">
                                Request correction for {k.replace(/_/g, " ")}:
                              </span>
                              <input
                                type="text"
                                value={fieldQueryInput}
                                onChange={(e) => setFieldQueryInput(e.target.value)}
                                placeholder="e.g. Value does not match PAN / invalid format"
                                className="w-full text-xs p-2 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-700"
                                autoFocus
                              />
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setFlaggingFieldKey(null)}
                                  className="h-7 text-[11px] px-2.5"
                                >
                                  Cancel
                                </Button>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleSendFieldQuery(k)}
                                  className="h-7 text-[11px] px-2.5 bg-[#008069] text-white"
                                >
                                  Send Query
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2. Applicant Documents (Full Width Row, Below Details) */}
          <Card ref={documentsSectionRef}>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Applicant documents
                  </h3>
                  <p className="text-xs text-slate-500">
                    Uploaded verification files, identification scans, and premises documents.
                  </p>
                </div>
                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
                  {applicantDocsList.length} files
                </span>
              </div>

              {applicantDocsList.length === 0 ? (
                <div className="border-2 border-dashed border-slate-200 rounded-xl p-10 text-center space-y-2.5">
                  <Paperclip size={28} className="text-slate-400 mx-auto" />
                  <p className="text-xs font-medium text-slate-600">
                    No documents uploaded for this case yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      applyTemplate(
                        "Please upload your required verification documents (PAN Card, Address Proof, Photographs) in the portal.",
                      );
                    }}
                    className="text-xs font-bold text-primary hover:underline cursor-pointer block mx-auto"
                  >
                    Ask the customer to upload
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {applicantDocsList.map(([docKey, fileData]) => {
                    const file = fileData as UploadedFile;
                    const verification = docVerifications[docKey];
                    const isVerified = verification?.status === "VERIFIED";
                    const isDefective = verification?.status === "DEFECTIVE";

                    return (
                      <div
                        key={docKey}
                        className="p-3.5 rounded-xl border border-slate-200/90 bg-white space-y-2.5 text-xs shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 capitalize truncate">
                            {docKey.replace(/_/g, " ")}
                          </span>
                          {isVerified ? (
                            <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                              <Check size={11} className="stroke-[2.5]" />
                              VERIFIED
                            </span>
                          ) : isDefective ? (
                            <span className="text-[10px] font-extrabold text-rose-800 bg-rose-100 border border-rose-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                              <AlertTriangle size={11} />
                              DEFECTIVE
                            </span>
                          ) : (
                            <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 border border-amber-200 px-2.5 py-0.5 rounded-full">
                              PENDING
                            </span>
                          )}
                        </div>

                        {/* Defect note if defective */}
                        {isDefective && verification?.reason && (
                          <div className="p-2 rounded-lg bg-rose-50 border border-rose-200/80 text-[11px] text-rose-800 leading-tight">
                            <span className="font-bold block text-[10px] uppercase tracking-wider text-rose-900 mb-0.5">
                              Defect Identified:
                            </span>
                            {verification.reason}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg">
                          <span className="truncate max-w-[200px] font-mono">
                            {file?.name || "Uploaded file"}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPreviewDocument({ docKey, file })}
                            className="text-primary hover:underline font-bold flex items-center gap-1 cursor-pointer shrink-0 ml-2"
                          >
                            <Eye size={12} /> Inspect file
                          </button>
                        </div>

                        {/* Action Row */}
                        {isLocked ? (
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Lock size={12} className="text-slate-400" />
                              {isVerified
                                ? "Audit record verified"
                                : isDefective
                                  ? "Defect recorded"
                                  : "Review completed"}
                            </span>
                            <span className="font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                              Read-only
                            </span>
                          </div>
                        ) : (
                          <div className="pt-2 border-t border-slate-100">
                            {isVerified ? (
                              <div className="flex items-center justify-between gap-2 min-h-[44px] sm:min-h-8 sm:h-8">
                                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                                  <Check size={14} className="stroke-[2.5]" /> Document Approved
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleResetDocVerification(docKey)}
                                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 px-3 py-1.5 min-h-[44px] sm:min-h-8 rounded-md transition-colors cursor-pointer flex items-center gap-1 touch-manipulation"
                                  title="Revoke verification and return to unreviewed"
                                >
                                  <RotateCcw size={11} /> Revoke
                                </button>
                              </div>
                            ) : isDefective ? (
                              <div className="flex items-center justify-between gap-2 min-h-[44px] sm:min-h-8 sm:h-8">
                                <span className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                                  <AlertTriangle size={13} /> Awaiting Client Re-upload
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleResetDocVerification(docKey)}
                                  className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 px-3 py-1.5 min-h-[44px] sm:min-h-8 rounded-md transition-colors cursor-pointer flex items-center gap-1 border border-slate-200 touch-manipulation"
                                  title="Undo defective flag and return to pending review"
                                >
                                  <RotateCcw size={11} /> Undo Flag
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleVerifyDoc(docKey)}
                                  className="min-h-[44px] sm:min-h-8 sm:h-8 text-xs font-bold px-3 flex-1 rounded-lg text-emerald-700 border-emerald-300 hover:bg-emerald-50 cursor-pointer flex items-center justify-center gap-1 touch-manipulation"
                                >
                                  <Check size={13} className="stroke-[2.5]" /> Verify
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setFlaggingDocKey(docKey)}
                                  className="min-h-[44px] sm:min-h-8 sm:h-8 text-xs font-bold px-3 flex-1 rounded-lg text-rose-700 border-rose-300 hover:bg-rose-50 cursor-pointer flex items-center justify-center gap-1 touch-manipulation"
                                >
                                  <AlertTriangle size={13} /> Flag Defective
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column (Approx 33% width) */}
        <div className="space-y-6">
          {/* Card 1: Applicant */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <h3 className="font-bold text-sm text-slate-900">Applicant</h3>

              <div className="flex items-center gap-3">
                <div className="size-11 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-base shrink-0">
                  {application.customerName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-slate-900 truncate">
                    {application.customerName}
                  </h4>
                  <p className="text-xs text-slate-500 font-mono">
                    {application.customerPhone}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <a
                  href={`https://wa.me/${application.customerPhone.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full"
                >
                  <Button
                    fullWidth
                    className="bg-[#008069] hover:bg-[#00705c] text-white font-bold text-xs py-2.5 rounded-lg flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                  >
                    <MessageSquare size={15} /> WhatsApp
                  </Button>
                </a>
                <a href={`tel:${application.customerPhone}`} className="block w-full">
                  <Button
                    fullWidth
                    variant="outline"
                    className="border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs py-2.5 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Phone size={15} /> Call
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Payment */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <h3 className="font-bold text-sm text-slate-900">Payment</h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Government filing fee</span>
                  <span className="font-semibold text-slate-800 font-mono">
                    ₹{(application.governmentFee || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Professional consultation fee</span>
                  <span className="font-semibold text-slate-800 font-mono">
                    ₹{(application.professionalFee || application.totalFee || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  {application.status === "PAYMENT_PENDING" ? "Total payable" : "Total paid"}
                </span>
                <span
                  className={`text-2xl font-black font-mono ${
                    application.status === "PAYMENT_PENDING" ? "text-amber-700" : "text-emerald-800"
                  }`}
                >
                  ₹{(application.totalFee || 0).toLocaleString("en-IN")}
                </span>
              </div>

              {application.status === "PAYMENT_PENDING" ? (
                <div className="bg-amber-50 text-amber-800 border border-amber-200/80 rounded-lg py-2.5 px-3 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={16} className="text-amber-700 shrink-0" />
                  <span>Payment Pending (Unpaid)</span>
                </div>
              ) : (
                <div className="bg-emerald-50 text-emerald-800 border border-emerald-200/80 rounded-lg py-2.5 px-3 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
                  <span>Confirmed via Razorpay</span>
                </div>
              )}

              {application.status !== "PAYMENT_PENDING" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  fullWidth
                  onClick={() =>
                    downloadFile(
                      `/api/invoices/${encodeURIComponent(application.id)}`,
                      `Invoice-${application.id}.pdf`,
                    )
                  }
                  leftIcon={<Download size={14} />}
                  className="text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[40px]"
                >
                  Download Tax Invoice (PDF)
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Card 3: Certificate Issuance & Deliverables (Visible when Submitted or Approved) */}
          {(application.status === "SUBMITTED" ||
            application.status === "APPROVED" ||
            (application.issuedCertificates &&
              application.issuedCertificates.length > 0)) && (
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Award size={16} className="text-emerald-700" />
                    Official Certificates
                  </h3>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                    Active
                  </span>
                </div>

                {application.issuedCertificates &&
                  application.issuedCertificates.length > 0 && (
                    <div className="space-y-2">
                      {application.issuedCertificates.map((cert: any, i) => (
                        <div
                          key={i}
                          className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-center justify-between text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-bold text-emerald-950 truncate">
                              {cert.certificateName || cert.name}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              downloadFile(
                                cert.certificateUrl || cert.url,
                                certificateDownloadName(
                                  application.serviceTitle,
                                  cert.certificateName ||
                                    cert.name ||
                                    "Official_Certificate",
                                ),
                              )
                            }
                            className="text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Download size={13} /> PDF
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                <div className="space-y-3 pt-1 border-t border-slate-100">
                  <Input
                    type="text"
                    value={certName}
                    onChange={(e) => setCertName(e.target.value)}
                    placeholder="Certificate Title (e.g. GST Certificate - Form REG-06)"
                    className="text-xs py-2 px-3 bg-white"
                  />

                  <MultiFileUpload
                    label="Attach Certificate (PDF / Image)"
                    value={certFiles}
                    onChange={setCertFiles}
                    allowedTypes={["pdf", "png", "jpg", "jpeg"]}
                    maxFiles={5}
                    maxSizeMb={10}
                    convertToPdf
                  />

                  <Button
                    variant="primary"
                    size="sm"
                    fullWidth
                    onClick={handleIssueCertificate}
                    disabled={
                      isUploadingCert ||
                      (!certName.trim() && certFiles.length === 0)
                    }
                    className="bg-[#008069] hover:bg-[#00705c] text-white font-bold text-xs py-2 rounded-lg cursor-pointer"
                  >
                    {isUploadingCert ? (
                      <span className="flex items-center gap-1.5 justify-center">
                        <Loader2 size={13} className="animate-spin" /> Issuing...
                      </span>
                    ) : (
                      "Issue Certificate to Client"
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Document Inline Preview Modal */}
      <DocumentPreviewModal
        previewDocument={previewDocument}
        docVerifications={docVerifications}
        isLocked={isLocked}
        resolveDocumentViewUrl={resolveDocumentViewUrl}
        onClose={() => setPreviewDocument(null)}
        onVerifyDoc={handleVerifyDoc}
        onFlagDefective={(docKey) => setFlaggingDocKey(docKey)}
        onResetDocVerification={handleResetDocVerification}
      />

      {/* Flag Defective Reason Selector Modal */}
      {flaggingDocKey && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="flex min-h-full items-center justify-center p-2.5 sm:p-4 text-center">
            <div className="relative w-full max-w-md bg-white rounded-lg shadow-2xl border border-slate-200 overflow-hidden p-4 sm:p-6 my-auto text-left flex flex-col max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3.5rem)]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="size-5 text-rose-600 shrink-0" />
                  <h3 className="font-extrabold text-sm text-slate-900 truncate">
                    Flag '{flaggingDocKey}' as Defective
                  </h3>
                </div>
                <button
                  onClick={() => setFlaggingDocKey(null)}
                  className="p-1 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer shrink-0 ml-2"
                  aria-label="Close dialog"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 overscroll-contain py-2.5 space-y-2.5 pr-0.5">
                <label className="block text-xs font-bold text-slate-700">
                  Select Defect / Rejection Reason:
                </label>
                {[
                  "Image blurred or unreadable scan",
                  "Name mismatch with applicant details",
                  "Document incomplete (back side scan missing)",
                  "Expired utility bill / lease agreement",
                  "Invalid or missing signature",
                  "Other",
                ].map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer p-2.5 rounded-lg border transition-all ${
                      selectedReason === reason
                        ? "bg-rose-50 border-rose-300 ring-2 ring-rose-500/20 font-bold"
                        : "bg-slate-50/70 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="defectReason"
                      checked={selectedReason === reason}
                      onChange={() => setSelectedReason(reason)}
                      className="accent-primary focus:ring-primary"
                    />
                    <span>{reason}</span>
                  </label>
                ))}

                {selectedReason === "Other" && (
                  <Input
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Type specific defect reason for client..."
                    className="text-xs py-2 px-3 mt-2"
                  />
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFlaggingDocKey(null)}
                  className="text-xs font-bold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleConfirmFlagDefective}
                  className="text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                >
                  Flag File & Pre-fill Message
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Message the Customer Modal Popup */}
      {isMessageModalOpen && (
        <div
          className="fixed inset-0 z-[70] overflow-y-auto bg-slate-900/60 backdrop-blur-sm animate-fade-in p-3 sm:p-4 md:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMessageModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="message-customer-modal-title"
        >
          <div className="flex min-h-full items-center justify-center text-center">
            <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col text-left max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3.5rem)]">
              {/* Modal Header */}
              <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0 bg-slate-50/60">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <MessageSquare size={16} />
                    </div>
                    <h3
                      id="message-customer-modal-title"
                      className="text-base font-bold text-slate-900"
                    >
                      Message the customer
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 pl-10">
                    Ask for a document or a correction. The customer sees it in their
                    workspace.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMessageModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors shrink-0"
                  aria-label="Close dialog"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto min-h-0 overscroll-contain">
                {/* Quick Templates */}
                <div className="space-y-2">
                  <span className="text-xs text-slate-500 font-semibold block">
                    Quick templates
                  </span>
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        applyTemplate(
                          "Please upload the required verification documents in your workspace so we can proceed with your application.",
                        )
                      }
                      className="px-3 py-1.5 rounded-full border border-slate-300 text-slate-700 hover:border-primary hover:text-primary hover:bg-primary/5 font-semibold cursor-pointer transition-colors"
                    >
                      Request documents
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyTemplate(
                          "Some submitted details require correction. Please review your form information and update accordingly.",
                        )
                      }
                      className="px-3 py-1.5 rounded-full border border-slate-300 text-slate-700 hover:border-primary hover:text-primary hover:bg-primary/5 font-semibold cursor-pointer transition-colors"
                    >
                      Correct details
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyTemplate(
                          "We need additional clarification regarding your filing before we can submit it to the government portal.",
                        )
                      }
                      className="px-3 py-1.5 rounded-full border border-slate-300 text-slate-700 hover:border-primary hover:text-primary hover:bg-primary/5 font-semibold cursor-pointer transition-colors"
                    >
                      Need clarification
                    </button>
                  </div>
                </div>

                {/* Textarea */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-customer-query-textarea"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Your message
                  </label>
                  <textarea
                    id="admin-customer-query-textarea"
                    ref={messageInputRef}
                    rows={5}
                    maxLength={1000}
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="Write a message for the customer..."
                    className="w-full text-xs p-3.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white leading-relaxed resize-y min-h-[120px]"
                    autoFocus
                  />
                  <div className="flex justify-end text-[11px] text-slate-400 font-mono">
                    {queryText.length} / 1000
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsMessageModalOpen(false)}
                  className="text-xs font-bold px-4 h-9 cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleRaiseQuery}
                  disabled={isSendingQuery || !queryText.trim()}
                  className="bg-primary hover:bg-[#155351] text-white font-bold text-xs px-5 h-9 rounded-lg flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSendingQuery ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Sending...
                    </>
                  ) : (
                    <>
                      <Send size={14} /> Send to customer
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
