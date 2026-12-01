import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const subjectId = searchParams.get("subjectId");
  const topicId = searchParams.get("topicId");

  const materials = await prisma.studyMaterial.findMany({
    where: {
      userId: user.id,
      ...(subjectId ? { subjectId } : {}),
      ...(topicId ? { topicId } : {}),
    },
    include: {
      subject: { select: { id: true, name: true } },
      topic: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ materials });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let subjectId = "";
    let topicId = "";
    let filename = "notes.txt";
    let fileType = "text/plain";
    let extractedText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      subjectId = (formData.get("subjectId") as string) || "";
      topicId = (formData.get("topicId") as string) || "";
      const textParam = formData.get("text") as string | null;

      if (!subjectId) {
        return NextResponse.json({ error: "Subject is required." }, { status: 400 });
      }

      if (textParam && textParam.trim()) {
        extractedText = textParam.trim();
        filename = (formData.get("title") as string) || "Pasted Lecture Notes.txt";
        fileType = "text/plain";
      } else if (file) {
        filename = file.name;
        fileType = file.type || "application/octet-stream";
        const buffer = Buffer.from(await file.arrayBuffer());

        if (filename.toLowerCase().endsWith(".pdf") || fileType === "application/pdf") {
          try {
            const { extractTextFromPDF } = await import("@/lib/pdf");
            const pdfResult = await extractTextFromPDF(buffer);
            extractedText = pdfResult.text;
          } catch (pdfErr) {
            console.warn("PDF extraction failed:", pdfErr);
            extractedText = "";
          }
        } else {
          extractedText = buffer.toString("utf-8");
        }
      }
    } else {
      const body = await req.json();
      subjectId = body.subjectId;
      topicId = body.topicId;
      filename = body.title || "Study Note.txt";
      fileType = "text/plain";
      extractedText = body.content || body.text || "";
    }

    if (!extractedText || extractedText.trim().length < 10) {
      return NextResponse.json(
        { error: "Study material content cannot be empty." },
        { status: 400 }
      );
    }

    // Verify subject ownership
    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: user.id },
    });

    if (!subject) {
      return NextResponse.json({ error: "Subject not found or access denied." }, { status: 404 });
    }

    // Generate a quick automatic summary from the first 300 chars
    const summary = extractedText.slice(0, 240).replace(/\s+/g, " ").trim() + "...";

    const material = await prisma.studyMaterial.create({
      data: {
        userId: user.id,
        subjectId,
        topicId: topicId || null,
        filename,
        fileType,
        extractedText,
        summary,
      },
      include: {
        subject: { select: { id: true, name: true } },
        topic: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ success: true, material });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Upload failed";
    console.error("Material upload error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Material ID required." }, { status: 400 });
  }

  const material = await prisma.studyMaterial.findFirst({
    where: { id, userId: user.id },
  });

  if (!material) {
    return NextResponse.json({ error: "Material not found." }, { status: 404 });
  }

  await prisma.studyMaterial.delete({ where: { id } });

  return NextResponse.json({ success: true, message: "Material deleted." });
}
