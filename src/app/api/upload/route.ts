import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import {
  sanitizeFilename,
  validateUploadMetadata,
  verifyMagicBytes,
  calculateChecksum,
  cleanupUploadedFile,
} from "@/lib/upload";
import { uploadToS3Storage, deleteFromS3Storage, extractS3Key } from "@/lib/s3";
import { uploadBufferToStorage } from "@/lib/s3/uploadBuffer";
import { convertImageToPdf } from "@/lib/pdf/convertImageToPdf";
import { isImageExtension, toPdfFileName } from "@/lib/pdf/is-image-file";
import { verifyDocumentAccess } from "@/lib/auth/document-auth";
import fs from "fs/promises";
import path from "path";

export async function POST(request: Request) {
  let createdFilePath: string | null = null;

  try {
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userId = (session.user as any).id as string;
    const userRole = (session.user as any).role as string;
    const formData = await request.formData();

    const file = formData.get("file") as File | null;
    const docName = (formData.get("docName") as string) || "Verification Attachment";
    const applicationId = formData.get("applicationId") as string | null;
    const convertToPdf = formData.get("convertToPdf") === "true";

    if (!file) {
      console.warn("⚠️ [SERVER UPLOAD REJECT]: No file attached in request payload.");
      return NextResponse.json({ error: "No file attached in request payload." }, { status: 400 });
    }

    console.log("📥 [SERVER UPLOAD REQUEST RECEIVED]:", {
      fileName: file.name,
      fileSizeMB: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      docName,
      applicationId: applicationId || "None (Standalone)",
      userId,
      userRole,
    });

    // 1. Verify Application Ownership & Existence if applicationId provided
    if (applicationId) {
      let appCase = null;
      if ((prisma as any).application) {
        appCase = await (prisma as any).application.findUnique({
          where: { id: applicationId },
          select: { id: true, userId: true },
        });
      }

      if (!appCase) {
        console.warn(`⚠️ [SERVER UPLOAD REJECT]: Application ID '${applicationId}' not found.`);
        return NextResponse.json(
          { error: `Filing application ID '${applicationId}' not found.` },
          { status: 404 }
        );
      }

      if (appCase.userId !== userId && userRole !== "ADMIN") {
        console.warn(`⚠️ [SERVER UPLOAD FORBIDDEN]: User '${userId}' does not own application '${applicationId}'.`);
        return NextResponse.json(
          { error: "Forbidden. You do not own this application case." },
          { status: 403 }
        );
      }
    }

    // 2. Metadata Validation (Extension & Size)
    const sanitized = sanitizeFilename(file.name);
    const metaCheck = validateUploadMetadata(sanitized, file.size, {
      allowedExtensions: ["pdf", "png", "jpg", "jpeg", "webp"],
      maxSizeMb: 10,
    });
    if (!metaCheck.isValid) {
      console.warn("⚠️ [SERVER UPLOAD REJECT - METADATA]:", metaCheck.error);
      return NextResponse.json({ error: metaCheck.error || "Invalid file format or size." }, { status: 400 });
    }

    // 3. Verify Magic Bytes & Calculate SHA-256 Checksum
    const arrayBuffer = await file.arrayBuffer();
    let buffer: Buffer = Buffer.from(arrayBuffer);
    let ext = path.extname(sanitized).replace(".", "").toLowerCase();
    let storedFileName = sanitized;
    let storedFileType = file.type || `application/${ext}`;

    const magicCheck = verifyMagicBytes(buffer, ext);
    if (!magicCheck.isValid) {
      console.warn("⚠️ [SERVER UPLOAD REJECT - MAGIC BYTES]:", magicCheck.error);
      return NextResponse.json({ error: magicCheck.error || "File signature verification failed." }, { status: 400 });
    }

    const originalExt = path.extname(sanitized).replace(".", "").toLowerCase();
    let wasConvertedToPdf = false;

    if (convertToPdf && isImageExtension(originalExt)) {
      buffer = await convertImageToPdf(buffer, originalExt);
      storedFileName = toPdfFileName(sanitized);
      storedFileType = "application/pdf";
      ext = "pdf";
      wasConvertedToPdf = true;
      console.log("📄 [CERTIFICATE IMAGE → PDF]:", {
        original: sanitized,
        converted: storedFileName,
      });
    }

    const checksum = calculateChecksum(buffer);

    console.log("🔒 [SERVER UPLOAD SECURITY VERIFIED]:", {
      sanitized,
      checksum,
      magicBytesValid: true,
    });

    // 4. Save to Private Storage (Outside /public) or S3 Storage via AWS SDK PutObjectCommand
    const s3Result = wasConvertedToPdf
      ? await uploadBufferToStorage(
          buffer,
          storedFileName,
          storedFileType,
          "compliance-documents",
          {
            uploadedBy: userId,
            applicationId: applicationId || "unassigned",
            checksum,
            convertedFromImage: "true",
          },
        )
      : await uploadToS3Storage(file, "compliance-documents", {
          uploadedBy: userId,
          applicationId: applicationId || "unassigned",
          checksum,
        });

    if (s3Result.isMock) {
      const privateDir = path.join(process.cwd(), "storage", "documents");
      await fs.mkdir(privateDir, { recursive: true });

      const localFileName = `${Date.now()}_${s3Result.fileName}`;
      const filePath = path.join(privateDir, localFileName);
      createdFilePath = filePath;

      await fs.writeFile(filePath, buffer);
      s3Result.fileUrl = `/storage/documents/${localFileName}`;
    }

    console.log("🎉 [SERVER UPLOAD SUCCESSFUL]:", {
      fileUrl: s3Result.fileUrl,
      fileName: s3Result.fileName,
      storageMode: s3Result.isMock ? "Local Storage (/storage/documents)" : "AWS S3 Bucket",
      checksum,
    });

    // 5. Create Document Record with PENDING_REVIEW Status (for applicant uploads only, exclude certificates)
    let dbDocument = null;
    const isCertificateAttachment =
      docName.toLowerCase().includes("attach certificate") ||
      docName.toLowerCase().includes("certificate");

    try {
      if (applicationId && !isCertificateAttachment && (prisma as any).document) {
        dbDocument = await (prisma as any).document.create({
          data: {
            applicationId,
            userId,
            docName,
            fileName: s3Result.fileName,
            fileUrl: s3Result.fileUrl,
            fileSize: s3Result.fileSize,
            fileType: s3Result.fileType,
            status: "PENDING_REVIEW",
          },
        });

        // Send alert notification to Admins
        try {
          const adminUsers = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
          for (const adm of adminUsers) {
            if ((prisma as any).notification) {
              await (prisma as any).notification.create({
                data: {
                  userId: adm.id,
                  title: "New Document Pending Review",
                  message: `${docName} (${s3Result.fileName}) uploaded for application ${applicationId}.`,
                  type: "INFO",
                  link: `/admin/applications/${applicationId}`,
                },
              });
            }
          }
        } catch (nErr) {
          console.warn("Admin notification deferred:", nErr);
        }
      }
    } catch (dbErr) {
      // Rollback local disk or S3 file on database insertion failure!
      if (createdFilePath) {
        await cleanupUploadedFile(createdFilePath);
      }
      if (!s3Result.isMock && s3Result.key) {
        deleteFromS3Storage(s3Result.key).catch(() => {});
      }
      throw dbErr;
    }

    return NextResponse.json({
      success: true,
      id: dbDocument?.id || `doc_${Date.now()}`,
      fileUrl: s3Result.fileUrl,
      fileName: wasConvertedToPdf ? storedFileName : s3Result.fileName,
      fileSize: s3Result.fileSize,
      fileType: wasConvertedToPdf ? "PDF" : s3Result.fileType,
      key: s3Result.key,
      checksum: s3Result.checksum,
      isMock: s3Result.isMock,
      convertedToPdf: wasConvertedToPdf,
    });
  } catch (error) {
    if (createdFilePath) {
      cleanupUploadedFile(createdFilePath).catch(() => {});
    }
    return handleApiError(error, "Failed to upload document.");
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userId = (session.user as any).id as string;
    const userRole = (session.user as any).role as string;

    const { searchParams } = new URL(request.url);
    const key = searchParams.get("key");
    const documentId = searchParams.get("documentId");

    if (!key && !documentId) {
      return NextResponse.json({ error: "File key or documentId required for deletion." }, { status: 400 });
    }

    // Verify ownership before deleting, including temporary unlinked uploads
    const authResult = await verifyDocumentAccess({
      userId,
      userRole,
      key,
      documentId,
    });

    if (!authResult.authorized) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to delete this document." },
        { status: 403 }
      );
    }

    const s3Key = extractS3Key(key || authResult.document?.fileUrl);
    if (s3Key) {
      await deleteFromS3Storage(s3Key);
    }

    // If local file, clean up from storage directory
    const targetUrl = key || authResult.document?.fileUrl;
    if (targetUrl && (targetUrl.startsWith("/storage/") || targetUrl.startsWith("storage/"))) {
      const cleanSub = targetUrl.replace(/^\/?storage\//, "");
      const safeSub = path.normalize(cleanSub).replace(/^(\.\.[\/\\])+/, "");
      const diskPath = path.resolve(process.cwd(), "storage", safeSub);
      await cleanupUploadedFile(diskPath);
    }

    if (documentId && (prisma as any).document) {
      try {
        await (prisma as any).document.delete({
          where: { id: documentId },
        });
      } catch (dbErr) {
        console.warn("[Document Delete Notice]: Document record already removed or unlinked.");
      }
    }

    return NextResponse.json({ success: true, message: "File removed successfully." }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Failed to delete document.");
  }
}
