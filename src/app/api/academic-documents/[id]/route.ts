import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  deleteOriginalDocumentFile,
  readOriginalDocumentFile,
} from "@/lib/documents/storage";
import { analyzeAcademicDocument } from "@/lib/documents/analyzer";
import type { DocumentPageContent } from "@/lib/documents/extractor";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;
  const doc = await prisma.academicDocument.findFirst({
    where: { id, userId: user.id },
    include: {
      subjects: {
        include: {
          subject: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });

  if (!doc) {
    return NextResponse.json({ error: "Academic document not found." }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  if (searchParams.get("download") === "1") {
    if (doc.storedFilePath) {
      const fileBuf = await readOriginalDocumentFile(doc.storedFilePath);
      if (fileBuf) {
        return new NextResponse(new Uint8Array(fileBuf), {
          status: 200,
          headers: {
            "Content-Type": doc.fileType || "application/octet-stream",
            "Content-Disposition": `attachment; filename="${doc.filename.replace(/"/g, "")}"`,
          },
        });
      }
    }
    return new NextResponse(doc.rawText, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${doc.filename.replace(/"/g, "")}.txt"`,
      },
    });
  }

  let pages: DocumentPageContent[] = [];
  let structured: unknown = null;
  let warnings: string[] = [];
  let aiMetadata: unknown = null;

  try {
    if (doc.pagesJson) pages = JSON.parse(doc.pagesJson);
    if (doc.structuredJson) structured = JSON.parse(doc.structuredJson);
    if (doc.warningsJson) warnings = JSON.parse(doc.warningsJson);
    if (doc.aiMetadataJson) aiMetadata = JSON.parse(doc.aiMetadataJson);
  } catch {
    // ignore parse issues
  }

  return NextResponse.json({
    document: {
      id: doc.id,
      filename: doc.filename,
      fileType: doc.fileType,
      fileExtension: doc.fileExtension,
      fileSizeBytes: doc.fileSizeBytes,
      documentKind: doc.documentKind,
      processingStage: doc.processingStage,
      processingStatus: doc.processingStatus,
      errorMessage: doc.errorMessage,
      ocrUsed: doc.ocrUsed,
      needsVerification: doc.needsVerification,
      rawText: doc.rawText,
      pages,
      structured,
      warnings,
      aiMetadata,
      linkedSubjects: doc.subjects.map((s) => s.subject),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    },
  });
}

/**
 * Retry NLP + AI structuring on an already preserved document without duplicating records.
 */
export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;
  const doc = await prisma.academicDocument.findFirst({
    where: { id, userId: user.id },
  });

  if (!doc) {
    return NextResponse.json({ error: "Academic document not found." }, { status: 404 });
  }

  try {
    let pages: DocumentPageContent[] = [];
    let existingWarnings: string[] = [];
    try {
      if (doc.pagesJson) pages = JSON.parse(doc.pagesJson);
      if (doc.warningsJson) existingWarnings = JSON.parse(doc.warningsJson);
    } catch {
      // fallback
    }

    const analyzed = await analyzeAcademicDocument({
      rawText: doc.rawText,
      pages,
      filename: doc.filename,
      ocrUsed: doc.ocrUsed,
      extractionWarnings: existingWarnings,
    });

    const hasLowConfidence =
      doc.ocrUsed ||
      analyzed.aiMetadata.averageConfidence < 0.65 ||
      analyzed.subjects.some((s) => s.needsVerification);

    await prisma.academicDocument.update({
      where: { id: doc.id },
      data: {
        structuredJson: JSON.stringify(analyzed),
        warningsJson: JSON.stringify(analyzed.warnings),
        aiMetadataJson: JSON.stringify(analyzed.aiMetadata),
        processingStage: "review",
        processingStatus: "ready_for_review",
        errorMessage: null,
        needsVerification: hasLowConfidence,
      },
    });

    return NextResponse.json({
      success: true,
      documentId: doc.id,
      filename: doc.filename,
      fileExtension: doc.fileExtension,
      fileSizeBytes: doc.fileSizeBytes,
      numPages: pages.length || 1,
      ocrUsed: doc.ocrUsed,
      needsVerification: hasLowConfidence,
      rawText: doc.rawText,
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
    const message = err instanceof Error ? err.message : "Retry failed.";
    await prisma.academicDocument
      .update({
        where: { id: doc.id },
        data: {
          processingStage: "failed",
          processingStatus: "failed",
          errorMessage: message,
        },
      })
      .catch(() => {});
    return NextResponse.json({ error: message }, { status: 422 });
  }
}

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;
  const doc = await prisma.academicDocument.findFirst({
    where: { id, userId: user.id },
  });

  if (!doc) {
    return NextResponse.json({ error: "Academic document not found." }, { status: 404 });
  }

  await deleteOriginalDocumentFile(doc.storedFilePath);
  await prisma.academicDocument.delete({ where: { id: doc.id } });

  return NextResponse.json({ success: true });
}
