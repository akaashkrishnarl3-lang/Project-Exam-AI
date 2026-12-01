import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { analyzePastPaper } from "@/lib/ai/service";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const subjectId = searchParams.get("subjectId");

  const papers = await prisma.pastPaper.findMany({
    where: {
      userId: user.id,
      ...(subjectId ? { subjectId } : {}),
    },
    include: {
      subject: { select: { id: true, name: true } },
      questions: {
        include: {
          topic: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const formatted = papers.map((p) => {
    const totalMarks = p.questions.reduce((sum, q) => sum + q.marks, 0);
    return {
      id: p.id,
      title: p.title,
      examYear: p.examYear,
      filename: p.filename,
      subjectId: p.subjectId,
      subjectName: p.subject.name,
      questionsCount: p.questions.length,
      totalMarks: totalMarks || 100,
      createdAt: p.createdAt,
      questions: p.questions,
    };
  });

  return NextResponse.json({ papers: formatted });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let subjectId = "";
    let rawText = "";
    let filename = "PastExamPaper.pdf";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      subjectId = (formData.get("subjectId") as string) || "";
      const textParam = formData.get("text") as string | null;
      const file = formData.get("file") as File | null;

      if (!subjectId) {
        return NextResponse.json({ error: "Subject is required." }, { status: 400 });
      }

      if (textParam && textParam.trim()) {
        rawText = textParam.trim();
        filename = (formData.get("filename") as string) || "PastPaper.txt";
      } else if (file) {
        filename = file.name;
        const buffer = Buffer.from(await file.arrayBuffer());
        if (filename.toLowerCase().endsWith(".pdf")) {
          try {
            const { extractTextFromPDF } = await import("@/lib/pdf");
            const pdfResult = await extractTextFromPDF(buffer);
            rawText = pdfResult.text;
          } catch (pdfErr) {
            console.warn("PDF extraction failed:", pdfErr);
            rawText = "";
          }
        } else {
          rawText = buffer.toString("utf-8");
        }
      }
    } else {
      const body = await req.json();
      subjectId = body.subjectId;
      rawText = body.text || "";
      filename = body.filename || "PastPaper.txt";
    }

    if (!rawText || rawText.trim().length < 20) {
      return NextResponse.json(
        { error: "Past exam paper document is empty or unreadable." },
        { status: 400 }
      );
    }

    // Verify subject & get available topics
    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: user.id },
      include: {
        units: { include: { topics: true } },
      },
    });

    if (!subject) {
      return NextResponse.json({ error: "Subject not found." }, { status: 404 });
    }

    const availableTopics = subject.units.flatMap((u) => u.topics.map((t) => t.name));

    // Call server AI service to extract questions, marks, and infer topics
    const analyzed = await analyzePastPaper({
      rawText,
      subjectName: subject.name,
      filename,
      availableTopics,
    });

    return NextResponse.json({
      success: true,
      extractedPaper: analyzed,
      rawTextLength: rawText.length,
      filename,
      subjectId: subject.id,
      subjectName: subject.name,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to analyze past paper";
    console.error("Past paper upload error:", message);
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
    return NextResponse.json({ error: "Paper ID required" }, { status: 400 });
  }

  const paper = await prisma.pastPaper.findFirst({
    where: { id, userId: user.id },
  });

  if (!paper) {
    return NextResponse.json({ error: "Paper not found" }, { status: 404 });
  }

  await prisma.pastPaper.delete({ where: { id } });

  return NextResponse.json({ success: true, message: "Past paper deleted." });
}
