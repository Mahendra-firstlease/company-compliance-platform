"use client";

import React, { useState } from "react";
import { ApplicationCase, updateApplication } from "@/lib/applications";
import { AlertTriangle, Send, CheckCircle2, Loader2, UploadCloud, X } from "lucide-react";
import Button from "@/components/common/Button";
import Textarea from "@/components/forms/Textarea";
import MultiFileUpload from "@/components/upload/MultiFileUpload";
import { UploadedFile } from "@/components/upload/upload-utils";
import { notify } from "@/lib/notify";

interface QueryResponseModalProps {
  application: ApplicationCase | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function QueryResponseModal({
  application,
  isOpen,
  onClose,
  onSuccess,
}: QueryResponseModalProps) {
  const [replyText, setReplyText] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !application) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() && uploadedFiles.length === 0) {
      notify.error("Please provide a written response or re-upload requested documents.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formattedFiles = uploadedFiles.map((f: any) => ({
        name: f.name,
        url: f.url || f.fileUrl || "",
        size: typeof f.size === "number" ? `${(f.size / 1024).toFixed(1)} KB` : String(f.size || ""),
      }));

      // Append to query history
      const currentHistory = application.queryHistory || [];
      const newHistoryEntry = {
        id: `qhist_${Date.now()}`,
        queryText: application.query || application.queryNote || "Clarification Required",
        raisedBy: application.assignedExecutive || "Compliance Officer",
        createdAt: new Date().toISOString(),
        clientReply: replyText.trim(),
        clientFiles: formattedFiles,
        respondedAt: new Date().toISOString(),
        status: "CLIENT_RESPONDED" as const,
      };

      const res = await updateApplication(application.id, {
        queryResponse: replyText.trim(),
        queryStatus: "CLIENT_RESPONDED",
        clientResponseFiles: formattedFiles,
        queryHistory: [newHistoryEntry, ...currentHistory],
      });

      if (res.success) {
        notify.success("Response and revised documents submitted to your compliance specialist!");
        setReplyText("");
        setUploadedFiles([]);
        onSuccess();
        onClose();
      } else {
        const errorMsg = res.error && !res.error.startsWith("HTTP")
          ? res.error
          : "Unable to submit clarification response. Please try again.";
        notify.error(errorMsg);
      }
    } catch (err) {
      notify.error("An error occurred while submitting your response.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm animate-fade-in p-2.5 sm:p-4 md:p-6">
      <div className="flex min-h-full items-center justify-center text-center">
        <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col text-left max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)]">
          {/* Modal Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="size-5 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="font-bold text-sm truncate">Respond to Specialist Query</h3>
                <p className="text-[11px] text-slate-300 font-mono truncate">Ref ID: {application.id}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="size-10 min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0 ml-2 cursor-pointer touch-manipulation"
              aria-label="Close query modal"
            >
              <X size={18} />
            </button>
          </div>

          {/* Modal Body & Form */}
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto min-h-0 overscroll-contain">
              {/* Query Notice Banner */}
              <div className="p-3.5 sm:p-4 bg-amber-50 border border-amber-200/80 rounded-xl space-y-1.5">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs">
                  <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                  <span>Query Raised by Compliance Officer:</span>
                </div>
                <p className="text-xs text-amber-900 leading-relaxed font-semibold italic pl-5">
                  "{application.query || application.queryNote || "Please review and re-upload required documents."}"
                </p>
              </div>

              {/* Written Response Textarea */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Your Written Clarification / Explanation
                </label>
                <Textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="e.g. I have re-uploaded the clear front and back scans of my Aadhaar card as requested..."
                  className="text-xs p-3"
                />
              </div>

              {/* Re-upload Document File Dropzone */}
              <div className="space-y-1.5">
                <MultiFileUpload
                  label="Re-upload Corrected Document(s) (PDF / Images)"
                  value={uploadedFiles}
                  onChange={setUploadedFiles}
                  allowedTypes={["pdf", "png", "jpg", "jpeg"]}
                  maxFiles={5}
                  maxSizeMb={10}
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0 px-4 sm:px-6 py-3.5 bg-slate-50/90">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
                className="text-xs font-bold min-h-[42px] px-3.5 touch-manipulation shrink-0"
              >
                Cancel
              </Button>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSubmitting || (!replyText.trim() && uploadedFiles.length === 0)}
                className="flex-1 sm:flex-initial text-xs font-bold min-h-[42px] px-4 touch-manipulation flex items-center justify-center gap-1.5"
                leftIcon={isSubmitting ? <Loader2 className="size-4 animate-spin shrink-0" /> : <Send className="size-4 shrink-0" />}
              >
                <span className="sm:hidden">{isSubmitting ? "Sending..." : "Send Reply"}</span>
                <span className="hidden sm:inline">{isSubmitting ? "Submitting Response..." : "Submit Response to Officer"}</span>
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
