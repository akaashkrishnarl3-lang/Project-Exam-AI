import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateHistoricalPatternQuiz } from "@/lib/ai/service";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { subjectId, topicId, difficulty = "medium", count = 5, questionType = "mcq" } = body;

    if (!subjectId) {
      return NextResponse.json({ error: "Subject is required." }, { status: 400 });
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

    let targetTopic = "";
    let targetTopicId = topicId;

    if (topicId) {
      const t = await prisma.topic.findUnique({ where: { id: topicId } });
      if (t) {
        targetTopic = t.name;
      }
    }

    if (!targetTopic) {
      const firstTopic = subject.units[0]?.topics[0];
      if (firstTopic) {
        targetTopic = firstTopic.name;
        targetTopicId = firstTopic.id;
      } else {
        return NextResponse.json({ error: "No topics found in subject." }, { status: 400 });
      }
    }

    // Fetch past paper questions for this topic to ground the pattern
    const pastQuestions = await prisma.pastPaperQuestion.findMany({
      where: {
        pastPaper: { subjectId: subject.id },
        ...(targetTopicId ? { topicId: targetTopicId } : {}),
      },
      take: 6,
    });

    const sampleTexts = pastQuestions.map((q) => q.questionText);

    // Generate ORIGINAL questions based on historical concept patterns
    const generated = await generateHistoricalPatternQuiz({
      topic: targetTopic,
      subjectName: subject.name,
      patternDescription: `Historical past-paper concept drill for ${targetTopic}.`,
      sampleHistoricalQuestions: sampleTexts,
      difficulty,
      count: Math.min(Math.max(parseInt(count) || 5, 1), 20),
      questionType,
    });

    // Create Quiz in database
    const quizTitle = `Past-Paper Pattern Drill: ${targetTopic} (${difficulty.toUpperCase()})`;
    const quiz = await prisma.quiz.create({
      data: {
        userId: user.id,
        subjectId: subject.id,
        title: quizTitle,
      },
    });

    for (let i = 0; i < generated.length; i++) {
      const q = generated[i];
      const createdQ = await prisma.question.create({
        data: {
          subjectId: subject.id,
          topicId: targetTopicId,
          questionText: q.question,
          type: q.type,
          difficulty: q.difficulty,
          options: JSON.stringify(q.options),
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        },
      });

      await prisma.quizQuestion.create({
        data: {
          quizId: quiz.id,
          questionId: createdQ.id,
          order: i + 1,
        },
      });
    }

    return NextResponse.json({
      success: true,
      quizId: quiz.id,
      questionsCount: generated.length,
      topicName: targetTopic,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate pattern quiz";
    console.error("Pattern quiz error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
