import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { parseSyllabusDocument } from "@/lib/ai/service";
import { extractTextFromPDF } from "@/lib/pdf";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let numPages = 1;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const textParam = formData.get("text") as string | null;

      if (textParam && textParam.trim().length > 0) {
        rawText = textParam.trim();
      } else if (file) {
        // Validate file size (max 15MB)
        if (file.size > 15 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Syllabus file size exceeds 15MB limit. Please upload a smaller file." },
            { status: 400 }
          );
        }

        const fileNameLower = file.name.toLowerCase();
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        if (fileNameLower.endsWith(".pdf") || file.type === "application/pdf") {
          const pdfResult = await extractTextFromPDF(buffer);
          if (pdfResult.isScannedOrEmpty) {
            return NextResponse.json(
              {
                error:
                  "Unable to extract readable text from this PDF. If this is a scanned document, please upload a text-readable PDF.",
              },
              { status: 400 }
            );
          }
          rawText = pdfResult.text;
          numPages = pdfResult.numPages;
        } else if (fileNameLower.endsWith(".txt") || fileNameLower.endsWith(".md")) {
          rawText = buffer.toString("utf-8");
        } else {
          return NextResponse.json(
            { error: "Unsupported file format. Please upload a PDF (.pdf), Text (.txt), or Markdown (.md) document." },
            { status: 400 }
          );
        }
      }
    } else {
      const body = await req.json();
      rawText = body.text || "";
    }

    if (!rawText || rawText.trim().length < 15) {
      return NextResponse.json(
        { error: "Unable to find meaningful syllabus text in the provided file. Please upload a valid syllabus document." },
        { status: 400 }
      );
    }

    const parsed = await parseSyllabusDocument(rawText);

    if (!parsed || !parsed.subjects || parsed.subjects.length === 0) {
      return NextResponse.json(
        {
          error:
            "Unable to reliably identify any subjects or curriculum units in this document. Please check the document formatting and try again.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      extractedTextLength: rawText.length,
      numPages,
      programme: parsed.programme || null,
      department: parsed.department || null,
      semester: parsed.semester || null,
      academicYear: parsed.academicYear || null,
      subjects: parsed.subjects,
      // Backward compatibility for single-subject preview
      syllabus: {
        subjectName: parsed.subjects[0]?.name || "New Subject",
        code: parsed.subjects[0]?.code || null,
        programme: parsed.subjects[0]?.programme || null,
        department: parsed.subjects[0]?.department || null,
        semester: parsed.subjects[0]?.semester || null,
        credits: parsed.subjects[0]?.credits || null,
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
