import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { extractAcademicDocument } from "@/lib/documents/extractor";
import { analyzeAcademicDocument } from "@/lib/documents/analyzer";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let numPages = 1;
    let pages = undefined;
    let filename = "Pasted-Syllabus.txt";
    let warnings: string[] = [];
    let ocrUsed = false;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const textParam = formData.get("text") as string | null;

      if (textParam && textParam.trim().length > 0) {
        rawText = textParam.trim();
      } else if (file) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const extracted = await extractAcademicDocument({
          buffer,
          filename: file.name,
          mimeType: file.type,
        });
        rawText = extracted.rawText;
        pages = extracted.pages;
        numPages = extracted.pages.length || 1;
        filename = extracted.filename;
        warnings = extracted.warnings;
        ocrUsed = extracted.ocrUsed;
      }
    } else {
      const body = await req.json();
      rawText = body.text || "";
    }

    if (!rawText || rawText.trim().length < 15) {
      return NextResponse.json(
        {
          error:
            "Unable to find meaningful syllabus text in the provided input. Please upload a valid academic document or paste your syllabus.",
        },
        { status: 400 }
      );
    }

    const parsed = await analyzeAcademicDocument({
      rawText,
      pages,
      filename,
      ocrUsed,
      extractionWarnings: warnings,
    });

    return NextResponse.json({
      success: true,
      extractedTextLength: rawText.length,
      numPages,
      ocrUsed,
      rawText,
      pages: pages || [],
      warnings: parsed.warnings,
      institution: parsed.institution,
      programme: parsed.programme || null,
      department: parsed.department || null,
      semester: parsed.semester || null,
      academicYear: parsed.academicYear || null,
      subjects: parsed.subjects,
      aiMetadata: parsed.aiMetadata,
      syllabus: {
        subjectName: parsed.subjects[0]?.name || "New Subject",
        code: parsed.subjects[0]?.code || null,
        programme: parsed.subjects[0]?.programme || null,
        department: parsed.subjects[0]?.department || null,
        semester: parsed.subjects[0]?.semester || null,
        credits: parsed.subjects[0]?.credits ?? null,
        description: parsed.subjects[0]?.description || null,
        units: parsed.subjects[0]?.units || [],
        sections: parsed.subjects[0]?.sections || [],
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Syllabus processing failed";
    console.error("Syllabus extract error:", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
