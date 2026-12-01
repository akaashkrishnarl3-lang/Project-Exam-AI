import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { subjectId, title, examYear, filename, rawText, questions } = body;

    if (!subjectId || !questions || !Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json(
        { error: "Subject and at least one confirmed question are required." },
        { status: 400 }
      );
    }

    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: user.id },
      include: {
        units: { include: { topics: true } },
      },
    });

    if (!subject) {
      return NextResponse.json({ error: "Subject not found." }, { status: 404 });
    }

    const allTopics = subject.units.flatMap((u) => u.topics);
    const topicMap = new Map(allTopics.map((t) => [t.name.toLowerCase(), t.id]));

    // Create PastPaper record
    const paper = await prisma.pastPaper.create({
      data: {
        userId: user.id,
        subjectId,
        title: title || `${subject.name} Past Paper (${examYear || "Exam"})`,
        examYear: examYear || "2024",
        filename: filename || "PastPaper.pdf",
        extractedText: rawText || "Extracted past exam paper content",
        processingStatus: "completed",
      },
    });

    // Save individual confirmed questions with topic links
    for (const q of questions) {
      let matchedTopicId: string | null = null;
      if (q.topicId) {
        matchedTopicId = q.topicId;
      } else if (q.topicName) {
        matchedTopicId = topicMap.get(q.topicName.toLowerCase()) || null;
        if (!matchedTopicId) {
          const found = allTopics.find((t) =>
            t.name.toLowerCase().includes(q.topicName.toLowerCase()) ||
            q.topicName.toLowerCase().includes(t.name.toLowerCase())
          );
          if (found) matchedTopicId = found.id;
        }
      }

      await prisma.pastPaperQuestion.create({
        data: {
          pastPaperId: paper.id,
          questionText: q.questionText,
          questionType: q.questionType || "descriptive",
          marks: parseInt(q.marks) || 5,
          topicId: matchedTopicId || allTopics[0]?.id || null,
          difficulty: q.difficulty || "medium",
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Past examination paper confirmed and saved successfully!",
      paperId: paper.id,
      questionsCount: questions.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Confirmation failed";
    console.error("Past paper confirm error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
