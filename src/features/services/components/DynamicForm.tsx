"use client";

import React, { useMemo, useRef, useState } from "react";
import { ServiceFormConfig } from "@/types/form-config.types";
import { buildDynamicZodSchema } from "../validators/dynamic-schema-builder";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import DynamicSection from "./DynamicSection";
import Button from "@/components/common/Button";
import { ShieldCheck, Loader2, Lock, AlertCircle, AlertTriangle } from "lucide-react";
import { notify } from "@/lib/notify";
import { flattenFormErrors } from "../utils/flatten-form-errors";

interface DynamicFormProps {
  config: ServiceFormConfig;
  initialValues?: Record<string, any>;
  onSubmit: (data: Record<string, any>) => Promise<void>;
  isSubmitting?: boolean;
  disabled?: boolean;
  applicationId?: string;
  fieldQueries?: Record<string, any>;
  docVerifications?: Record<string, any>;
  globalQuery?: string;
}

export default function DynamicForm({
  config,
  initialValues,
  onSubmit,
  isSubmitting = false,
  disabled = false,
  applicationId,
  fieldQueries,
  docVerifications,
  globalQuery,
}: DynamicFormProps) {
  // 1. Build Zod validation schema dynamically from configuration
  const dynamicSchema = useMemo(() => buildDynamicZodSchema(config), [config]);

  const hasActiveQueries = useMemo(() => {
    if (globalQuery) return true;
    if (fieldQueries && Object.keys(fieldQueries).length > 0) return true;
    if (
      docVerifications &&
      Object.values(docVerifications).some((v: any) => v?.status === "DEFECTIVE")
    ) {
      return true;
    }
    return false;
  }, [globalQuery, fieldQueries, docVerifications]);
  const initializedRef = useRef(false);
  const [submitErrorSummary, setSubmitErrorSummary] = useState<string[]>([]);

  // 2. Initialize React Hook Form with dynamic schema resolver
  const {
    control,
    handleSubmit,
    reset,
    watch,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(dynamicSchema),
    defaultValues: initialValues || {},
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: true,
  });

  const formValues = watch();

  // Sync initialValues once loaded from backend/profile
  React.useEffect(() => {
    if (initializedRef.current) return;
    if (initialValues && Object.keys(initialValues).length > 0) {
      reset(initialValues, { keepErrors: false });
      initializedRef.current = true;
    }
  }, [reset, initialValues]);

  const handleFormSubmit = async (data: Record<string, any>) => {
    try {
      setSubmitErrorSummary([]);
      await onSubmit(data);
    } catch (err: any) {
      console.error("Submission error:", err);
      const message =
        typeof err?.message === "string" && !err.message.startsWith("HTTP")
          ? err.message
          : "An unexpected error occurred while saving your application. Please try again.";
      setSubmitErrorSummary([message]);
      notify.error({
        title: "Submission Failed",
        description: message,
      });
    }
  };

  const handleInvalidSubmit = (formErrors: typeof errors) => {
    const flatErrors = flattenFormErrors(formErrors);
    setSubmitErrorSummary(flatErrors.map((e) => e.message));

    const firstMessage = flatErrors[0]?.message;
    const firstFieldId = flatErrors[0]?.fieldId.split(".")[0];
    if (firstFieldId) {
      const el = document.querySelector(`[name="${firstFieldId}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    notify.error({
      title: "Please fix the highlighted fields",
      description:
        firstMessage ||
        "Some required fields are missing or invalid.",
    });
  };

  const visibleErrorCount = flattenFormErrors(errors).length;

  return (
    <form onSubmit={handleSubmit(handleFormSubmit, handleInvalidSubmit)} className="space-y-6" noValidate>
      {/* Active Compliance Query Notice */}
      {hasActiveQueries && (
        <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-xl text-xs text-amber-950 space-y-1.5 shadow-xs">
          <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
            <AlertTriangle className="size-5 shrink-0 text-amber-600" />
            <span>Compliance Action Required</span>
          </div>
          <p className="text-xs leading-relaxed text-amber-900 font-medium">
            {globalQuery
              ? `Admin Query: "${globalQuery}"`
              : "Admin has requested corrections on the highlighted fields below."}
          </p>
        </div>
      )}
      {/* Locked Status Notice Banner */}
      {disabled && (
        <div className="p-3.5 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center gap-2.5">
          <Lock className="size-4 text-slate-500 shrink-0" />
          <span>
            <strong>Filing Locked for Verification:</strong> Application details and files cannot be modified while under review by legal specialists or ministry officers.
          </span>
        </div>
      )}

      {/* Accessible Error Summary Alert Box */}
      {(submitErrorSummary.length > 0 || visibleErrorCount > 0) && (
        <div
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-2"
          role="alert"
          aria-live="polite"
        >
          <div className="flex items-center gap-2 font-bold text-red-900">
            <AlertCircle className="size-4 shrink-0 text-red-600" />
            <span>
              {visibleErrorCount > 0
                ? `Please fix ${visibleErrorCount} field${visibleErrorCount === 1 ? "" : "s"} below`
                : "Please fix the following issues"}
            </span>
          </div>
          <ul className="list-disc pl-5 space-y-1 font-medium text-red-800">
            {(submitErrorSummary.length > 0 ? submitErrorSummary : flattenFormErrors(errors).map((e) => e.message))
              .slice(0, 6)
              .map((message) => (
                <li key={message}>{message}</li>
              ))}
          </ul>
        </div>
      )}

      {/* Sections List */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs divide-y divide-slate-100 overflow-hidden">
        {config.sections.map((section) => (
          <DynamicSection
            key={section.id}
            section={section}
            control={control}
            errors={errors}
            formValues={formValues}
            disabled={disabled}
            applicationId={applicationId}
            setError={setError}
            clearErrors={clearErrors}
            fieldQueries={fieldQueries}
            docVerifications={docVerifications}
          />
        ))}
      </div>

      {/* Form Submit & Action Controls */}
      <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting || disabled}
          className="flex-1 sm:flex-initial text-xs font-bold flex items-center justify-center gap-1.5 px-4 sm:px-6 py-3 min-h-[44px] cursor-pointer touch-manipulation"
          title={hasActiveQueries ? "Submit revised details to admin" : "Submit application for statutory review"}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin shrink-0" />
              <span className="sm:hidden">Submitting...</span>
              <span className="hidden sm:inline">Transmitting Documents...</span>
            </>
          ) : hasActiveQueries ? (
            <>
              <ShieldCheck className="size-4 shrink-0" />
              <span className="sm:hidden">Submit Fixes</span>
              <span className="hidden sm:inline">Submit Corrections to Admin</span>
            </>
          ) : (
            <>
              <ShieldCheck className="size-4 shrink-0" />
              <span className="sm:hidden">Submit Filing</span>
              <span className="hidden sm:inline">Submit Application for Statutory Review</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
