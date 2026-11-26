"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  FileText,
  Lock,
  RotateCcw,
  X,
} from "lucide-react";
import Button from "@/components/common/Button";

interface PreviewDocumentState {
  docKey: string;
  file: {
    name: string;
    url?: string;
  };
}

interface DocumentPreviewModalProps {
  previewDocument: PreviewDocumentState | null;
  docVerifications: Record<string, { status?: string; reason?: string }>;
  isLocked: boolean;
  resolveDocumentViewUrl: (url: string) => string;
  onClose: () => void;
  onVerifyDoc: (docKey: string) => void;
  onFlagDefective: (docKey: string) => void;
  onResetDocVerification: (docKey: string) => void;
}

export default function DocumentPreviewModal({
  previewDocument,
  docVerifications,
  isLocked,
  resolveDocumentViewUrl,
  onClose,
  onVerifyDoc,
  onFlagDefective,
  onResetDocVerification,
}: DocumentPreviewModalProps) {
  if (!previewDocument) return null;

  const previewDocKey = previewDocument.docKey;
  const previewVerif = docVerifications[previewDocKey];
  const isVerif = previewVerif?.status === "VERIFIED";
  const isDefect = previewVerif?.status === "DEFECTIVE";

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-2.5 sm:p-4 text-center">
        <div className="flex max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-white shadow-2xl my-auto text-left">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-4 sm:px-5 py-3.5 shrink-0 bg-white">
            <div className="min-w-0 flex-1 pr-3">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <p className="text-xs font-bold text-primary capitalize">
                  {previewDocKey.replace(/_/g, " ")}
                </p>
                {isVerif ? (
                  <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Check size={11} className="stroke-[2.5]" />
                    VERIFIED
                  </span>
                ) : isDefect ? (
                  <span className="text-[10px] font-extrabold text-rose-800 bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <AlertTriangle size={11} />
                    DEFECTIVE
                  </span>
                ) : (
                  <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full">
                    PENDING REVIEW
                  </span>
                )}
                {isLocked && (
                  <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded flex items-center gap-1">
                    <Lock size={10} /> Read-only
                  </span>
                )}
              </div>
              <h3 className="truncate text-base font-extrabold text-slate-900">
                {previewDocument.file.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0 ml-2 touch-manipulation"
              aria-label="Close document preview"
            >
              <X size={18} />
            </button>
          </div>

          {/* Defect banner if flagged */}
          {isDefect && previewVerif?.reason && (
            <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-5 py-2.5 text-xs text-rose-800 flex items-start gap-2 shrink-0">
              <AlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold uppercase tracking-wider text-[10px] text-rose-900 block">
                  Defect Identified
                </span>
                {previewVerif.reason}
              </div>
            </div>
          )}

          {/* File Viewer */}
          <div className="flex-1 overflow-y-auto min-h-0 bg-slate-950 p-2 sm:p-3 flex flex-col">
            {previewDocument.file.url ? (
              /\.(png|jpe?g|webp)$/i.test(previewDocument.file.name || "") ? (
                <img
                  src={resolveDocumentViewUrl(previewDocument.file.url)}
                  alt={previewDocument.file.name}
                  className="size-full max-h-[60vh] object-contain m-auto"
                />
              ) : (
                <object
                  data={resolveDocumentViewUrl(previewDocument.file.url)}
                  type="application/pdf"
                  className="h-[55vh] sm:h-[62vh] w-full rounded"
                >
                  <iframe
                    src={resolveDocumentViewUrl(previewDocument.file.url)}
                    title={`Preview of ${previewDocument.file.name}`}
                    className="h-[55vh] sm:h-[62vh] w-full rounded border-0 bg-white"
                  >
                    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-slate-300">
                      <FileText className="size-8 text-primary" />
                      <p className="text-xs font-semibold">
                        Inline preview not supported by your browser.
                      </p>
                      <a
                        href={resolveDocumentViewUrl(previewDocument.file.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-primary underline"
                      >
                        Open document in new tab
                      </a>
                    </div>
                  </iframe>
                </object>
              )
            ) : (
              <div className="flex h-64 flex-col items-center justify-center gap-2 text-slate-300 m-auto">
                <FileText className="size-8" />
                <p className="text-xs font-semibold">
                  This document does not have a preview URL.
                </p>
              </div>
            )}
          </div>

          {/* Footer Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200 px-4 sm:px-5 py-3 shrink-0 bg-slate-50/90">
            <div className="flex items-center gap-2">
              {previewDocument.file.url && (
                <a
                  href={resolveDocumentViewUrl(previewDocument.file.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                >
                  <ExternalLink size={14} /> Open full file
                </a>
              )}
            </div>

            {/* Verification Actions */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              {isLocked ? (
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Lock size={13} className="text-slate-400" />
                  <span>Filing completed &bull; Verification records sealed (read-only)</span>
                </div>
              ) : isVerif ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <Check size={14} className="stroke-[2.5]" /> Approved
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onResetDocVerification(previewDocKey)}
                    className="min-h-[44px] sm:min-h-8 sm:h-8 text-xs font-semibold text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-100 cursor-pointer flex items-center gap-1 touch-manipulation"
                  >
                    <RotateCcw size={12} /> Revoke
                  </Button>
                </div>
              ) : isDefect ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-rose-700 flex items-center gap-1">
                    <AlertTriangle size={13} /> Awaiting Client Re-upload
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onResetDocVerification(previewDocKey)}
                    className="min-h-[44px] sm:min-h-8 sm:h-8 text-xs font-semibold text-slate-700 hover:text-slate-900 border-slate-300 hover:bg-white cursor-pointer flex items-center gap-1 touch-manipulation"
                  >
                    <RotateCcw size={12} /> Undo Flag
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onFlagDefective(previewDocKey)}
                    className="min-h-[44px] sm:min-h-8 sm:h-8 text-xs font-bold px-3 rounded-lg text-rose-700 border-rose-300 hover:bg-rose-50 cursor-pointer flex items-center gap-1 touch-manipulation"
                  >
                    <AlertTriangle size={13} /> Flag Defective
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => onVerifyDoc(previewDocKey)}
                    className="min-h-[44px] sm:min-h-8 sm:h-8 text-xs font-bold px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer flex items-center gap-1 shadow-sm touch-manipulation"
                  >
                    <Check size={13} className="stroke-[2.5]" /> Verify Document
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
