import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  extractAcademicDocument,
  MAX_DOCUMENT_SIZE_BYTES,
  type DocumentPageContent,
} from "@/lib/documents/extractor";
import { saveOriginalDocumentFile } from "@/lib/documents/storage";
import { analyzeAcademicDocument } from "@/lib/documents/analyzer";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const docs = await prisma.academicDocument.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      filename: true,
      fileType: true,
      fileExtension: true,
      fileSizeBytes: true,
      documentKind: true,
      processingStage: true,
      processingStatus: true,
      errorMessage: true,
      ocrUsed: true,
      needsVerification: true,
      warningsJson: true,
      aiMetadataJson: true,
      pagesJson: true,
      createdAt: true,
      updatedAt: true,
      subjects: {
        include: {
          subject: { select: { id: true, name: true, code: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const formatted = docs.map((d) => {
    let warnings: string[] = [];
    let aiMetadata: Record<string, unknown> | null = null;
    let pagesCount = 1;
    try {
      if (d.warningsJson) warnings = JSON.parse(d.warningsJson);
      if (d.aiMetadataJson) aiMetadata = JSON.parse(d.aiMetadataJson);
      if (d.pagesJson) {
        const parsedPages = JSON.parse(d.pagesJson);
        if (Array.isArray(parsedPages)) pagesCount = parsedPages.length;
      }
    } catch {
      // ignore malformed json
    }

    return {
      id: d.id,
      filename: d.filename,
      fileType: d.fileType,
      fileExtension: d.fileExtension,
      fileSizeBytes: d.fileSizeBytes,
      documentKind: d.documentKind,
      processingStage: d.processingStage,
      processingStatus: d.processingStatus,
      errorMessage: d.errorMessage,
      ocrUsed: d.ocrUsed,
      needsVerification: d.needsVerification,
      warnings,
      aiMetadata,
      pagesCount,
      linkedSubjects: d.subjects.map((s) => s.subject),
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    };
  });

  return NextResponse.json({ documents: formatted });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let preservedDocId: string | null = null;

  try {
    const contentType = req.headers.get("content-type") || "";
    let documentKind = "syllabus";
    let filename = "Pasted-Academic-Text.txt";
    let fileType = "text/plain";
    let fileExtension = "txt";
    let fileSizeBytes = 0;
    let storedFilePath: string | null = null;
    let fileHash: string | null = null;
    let rawText = "";
    let pages: DocumentPageContent[] = [];
    const warnings: string[] = [];
    let ocrUsed = false;

    const docId = randomUUID();

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      documentKind = ((formData.get("documentKind") as string) || "syllabus").trim();
      const textParam = formData.get("text") as string | null;
      const customTitle = (formData.get("title") as string | null)?.trim();

      const uploadedFiles = [
        ...(formData.getAll("files") as File[]),
        ...(formData.get("file") ? [formData.get("file") as File] : []),
      ].filter((f) => f && typeof f.arrayBuffer === "function" && f.size >= 0 && f.name);

      if (textParam && textParam.trim().length > 0 && uploadedFiles.length === 0) {
        rawText = textParam.trim();
        filename = customTitle ? `${customTitle}.txt` : "Pasted-Syllabus.txt";
        fileSizeBytes = Buffer.byteLength(rawText, "utf-8");
        storedFilePath = await saveOriginalDocumentFile({
          userId: user.id,
          documentId: docId,
          filename,
          buffer: Buffer.from(rawText, "utf-8"),
        });
        pages = [
          {
            pageNumber: 1,
            label: "Pasted Text",
            text: rawText,
            extractionMethod: "text",
            confidence: 1,
          },
        ];
      } else if (uploadedFiles.length > 0) {
        if (uploadedFiles.length > 10) {
          return NextResponse.json(
            { error: "Please upload at most 10 academic files at once." },
            { status: 400 }
          );
        }

        const primaryFile = uploadedFiles[0];
        filename =
          uploadedFiles.length === 1
            ? primaryFile.name
            : `${primaryFile.name} (+${uploadedFiles.length - 1} more)`;

        const combinedPages: DocumentPageContent[] = [];
        const rawSegments: string[] = [];
        let pageCursor = 1;

        for (let fIdx = 0; fIdx < uploadedFiles.length; fIdx++) {
          const f = uploadedFiles[fIdx];
          if (f.size > MAX_DOCUMENT_SIZE_BYTES) {
            return NextResponse.json(
              {
                error: `File "${f.name}" exceeds the ${Math.round(
                  MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024)
                )}MB limit.`,
              },
              { status: 400 }
            );
          }

          const buffer = Buffer.from(await f.arrayBuffer());
          if (fIdx === 0) {
            storedFilePath = await saveOriginalDocumentFile({
              userId: user.id,
              documentId: docId,
              filename: f.name,
              buffer,
            });
            fileType = f.type || "application/octet-stream";
          }

          const extracted = await extractAcademicDocument({
            buffer,
            filename: f.name,
            mimeType: f.type,
          });

          if (fIdx === 0) {
            fileExtension = extracted.fileExtension;
            fileHash = extracted.fileHash;
          }
          fileSizeBytes += extracted.fileSizeBytes;
          if (extracted.ocrUsed) ocrUsed = true;
          warnings.push(...extracted.warnings);

          rawSegments.push(
            uploadedFiles.length > 1
              ? `=== Document: ${extracted.filename} ===\n${extracted.rawText}`
              : extracted.rawText
          );

          for (const p of extracted.pages) {
            combinedPages.push({
              ...p,
              pageNumber: pageCursor++,
              label:
                uploadedFiles.length > 1 ? `${extracted.filename} · ${p.label}` : p.label,
            });
          }
        }

        rawText = rawSegments.join("\n\n");
        pages = combinedPages;
      }
    } else {
      const body = await req.json();
      rawText = (body.text || "").trim();
      documentKind = body.documentKind || "syllabus";
      filename = body.title ? `${String(body.title).trim()}.txt` : "Pasted-Syllabus.txt";
      fileSizeBytes = Buffer.byteLength(rawText, "utf-8");
      if (rawText) {
        storedFilePath = await saveOriginalDocumentFile({
          userId: user.id,
          documentId: docId,
          filename,
          buffer: Buffer.from(rawText, "utf-8"),
        });
        pages = [
          {
            pageNumber: 1,
            label: "Pasted Text",
            text: rawText,
            extractionMethod: "text",
            confidence: 1,
          },
        ];
      }
    }

    if (!rawText || rawText.trim().length < 15) {
      return NextResponse.json(
        {
          error:
            "No readable syllabus or academic content was found. Please check your file or paste the syllabus text directly.",
        },
        { status: 400 }
      );
    }

    // Preserve raw extracted content in DB BEFORE AI structuring (Stage 2/3 checkpoint)
    const createdDoc = await prisma.academicDocument.create({
      data: {
        id: docId,
        userId: user.id,
        filename,
        fileType,
        fileExtension,
        fileSizeBytes,
        fileHash,
        documentKind,
        storedFilePath,
        rawText,
        pagesJson: JSON.stringify(pages),
        warningsJson: JSON.stringify(warnings),
        processingStage: "analyzing",
        processingStatus: "processing",
        ocrUsed,
      },
    });
    preservedDocId = createdDoc.id;

    // Stage 4-6: Hybrid NLP + AI Understanding + Validation
    const analyzed = await analyzeAcademicDocument({
      rawText,
      pages,
      filename,
      ocrUsed,
      extractionWarnings: warnings,
    });

    const hasLowConfidence =
      ocrUsed ||
      analyzed.aiMetadata.averageConfidence < 0.65 ||
      analyzed.subjects.some((s) => s.needsVerification);

    await prisma.academicDocument.update({
      where: { id: createdDoc.id },
      data: {
        structuredJson: JSON.stringify(analyzed),
        warningsJson: JSON.stringify(analyzed.warnings),
        aiMetadataJson: JSON.stringify(analyzed.aiMetadata),
        processingStage: "review",
        processingStatus: "ready_for_review",
        needsVerification: hasLowConfidence,
      },
    });

    return NextResponse.json({
      success: true,
      documentId: createdDoc.id,
      filename,
      fileExtension,
      fileSizeBytes,
      numPages: pages.length,
      ocrUsed,
      needsVerification: hasLowConfidence,
      extractedTextLength: rawText.length,
      rawText,
      pages,
      warnings: analyzed.warnings,
      institution: analyzed.institution,
      programme: analyzed.programme || null,
      programmes: analyzed.programmes || [],
      department: analyzed.department || null,
      departments: analyzed.departments || [],
      semester: analyzed.semester || null,
      semesters: analyzed.semesters || [],
      academicYear: analyzed.academicYear || null,
      subjects: analyzed.subjects,
      aiMetadata: analyzed.aiMetadata,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Academic document processing failed.";
    console.error("Academic document upload error:", message);

    if (preservedDocId) {
      await prisma.academicDocument
        .update({
          where: { id: preservedDocId },
          data: {
            processingStage: "failed",
            processingStatus: "failed",
            errorMessage: message,
          },
        })
        .catch(() => {});
    }

    return NextResponse.json(
      {
        error: message,
        documentId: preservedDocId,
        rawTextPreserved: Boolean(preservedDocId),
      },
      { status: 400 }
    );
  }
}
