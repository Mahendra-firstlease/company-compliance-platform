"use client";

import React, { useState } from "react";
import { notify } from "@/lib/notify";
import { UploadedFile, processSingleFileUpload } from "./upload-utils";
import UploadDropzone from "./UploadDropzone";
import UploadPreview from "./UploadPreview";
import UploadProgress from "./UploadProgress";

export interface MultiFileUploadProps {
  value?: UploadedFile[];
  onChange?: (files: UploadedFile[]) => void;
  allowedTypes?: string[];
  maxSizeMb?: number;
  maxFiles?: number;
  label?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  applicationId?: string;
  convertToPdf?: boolean;
}

export default function MultiFileUpload({
  value = [],
  onChange,
  allowedTypes = ["pdf", "png", "jpg", "jpeg"],
  maxSizeMb = 10,
  maxFiles = 10,
  label,
  error,
  disabled = false,
  applicationId,
  convertToPdf = false,
}: MultiFileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const isUploadingRef = React.useRef(false);
  const [uploadProgressText, setUploadProgressText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const currentFiles = Array.isArray(value) ? value : [];
  const displayError = error || localError;

  const handleFilesSelected = async (files: File[]) => {
    if (isUploadingRef.current) return;
    if (!files || files.length === 0) return;
    isUploadingRef.current = true;
    setLocalError(null);

    // Limit check
    if (currentFiles.length + files.length > maxFiles) {
      const errStr = `Cannot attach more than ${maxFiles} files (currently attached ${currentFiles.length}).`;
      setLocalError(errStr);
      notify.error({ title: "Limit Exceeded", description: errStr });
      return;
    }

    setIsUploading(true);
    setUploadProgressText(`Uploading ${files.length} ${files.length === 1 ? "file" : "files"}...`);

    try {
      // Process all files in parallel
      const uploadPromises = files.map((f) =>
        processSingleFileUpload(f, label || f.name, allowedTypes, maxSizeMb, applicationId, convertToPdf)
      );

      const results = await Promise.allSettled(uploadPromises);

      const successfulFiles: UploadedFile[] = [];
      let failCount = 0;

      results.forEach((res) => {
        if (res.status === "fulfilled") {
          successfulFiles.push(res.value);
        } else {
          failCount++;
        }
      });

      if (successfulFiles.length > 0) {
        const updatedList = [...currentFiles, ...successfulFiles];
        if (onChange) {
          onChange(updatedList);
        }
        notify.success({
          title: "Files Attached",
          description: `Successfully attached ${successfulFiles.length} file(s).`,
        });
      }

      if (failCount > 0) {
        const errStr = `${failCount} file(s) failed security checks or upload limits.`;
        setLocalError(errStr);
        notify.error({ title: "Partial Upload Failure", description: errStr });
      }
    } catch (err: any) {
      const raw = typeof err?.message === "string" ? err.message : "";
      const isInternal = /AWS|S3|socket|ECONNREFUSED|ENOTFOUND|500 Internal/i.test(raw);
      setLocalError(isInternal || !raw ? "Unable to upload files. Please check your connection and try again." : raw);
    } finally {
      setIsUploading(false);
      isUploadingRef.current = false;
      setUploadProgressText("");
    }
  };

  const handleRemoveFile = (indexToRemove: number) => {
    setLocalError(null);
    const updated = currentFiles.filter((_, idx) => idx !== indexToRemove);
    if (onChange) {
      onChange(updated);
    }
  };

  return (
    <div className="space-y-2 w-full">
      {label && (
        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-slate-700">
            {label}
          </label>
          <span className="text-xs font-medium text-slate-500">
            {currentFiles.length} / {maxFiles} Files
          </span>
        </div>
      )}

      {/* Attachment List Preview */}
      {currentFiles.length > 0 && (
        <div className="space-y-2">
          {currentFiles.map((file, idx) => (
            <UploadPreview
              key={file.id || `${file.name}_${idx}`}
              file={file}
              onRemove={() => handleRemoveFile(idx)}
              disabled={disabled}
            />
          ))}
        </div>
      )}

      {/* Upload Progress */}
      {isUploading && <UploadProgress progressMessage={uploadProgressText} />}

      {/* Upload Dropzone (hidden if maxFiles limit reached) */}
      {!disabled && currentFiles.length < maxFiles && !isUploading && (
        <UploadDropzone
          onFilesSelected={handleFilesSelected}
          allowedTypes={allowedTypes}
          maxSizeMb={maxSizeMb}
          disabled={disabled}
          multiple={true}
          error={displayError}
          placeholderText={`Click or drag files here to upload (max ${maxFiles} files)`}
        />
      )}
    </div>
  );
}
