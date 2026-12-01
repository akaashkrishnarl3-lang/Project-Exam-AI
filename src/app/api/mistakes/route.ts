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
  const difficulty = searchParams.get("difficulty");

  // Fetch all incorrect answers submitted by this user
  const incorrectAnswers = await prisma.answer.findMany({
    where: {
      attempt: { userId: user.id },
      isCorrect: false,
      ...(subjectId ? { question: { subjectId } } : {}),
      ...(topicId ? { question: { topicId } } : {}),
      ...(difficulty ? { question: { difficulty } } : {}),
    },
    include: {
      question: {
        include: {
          subject: { select: { id: true, name: true } },
          topic: { select: { id: true, name: true } },
        },
      },
      attempt: { select: { completedAt: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Group by questionId to calculate recurrence and most recent wrong answer
  const mistakeMap: Record<
    string,
    {
      questionId: string;
      questionText: string;
      subjectId: string;
      subjectName: string;
      topicId: string;
      topicName: string;
      difficulty: string;
      type: string;
      options: string[];
      lastSelectedAnswer: string;
      correctAnswer: string;
      explanation: string;
      mistakeCount: number;
      lastOccurredAt: Date;
    }
  > = {};

  for (const ans of incorrectAnswers) {
    const q = ans.question;
    let parsedOptions: string[] = [];
    try {
      parsedOptions = JSON.parse(q.options);
    } catch {
      parsedOptions = [];
    }

    if (!mistakeMap[q.id]) {
      mistakeMap[q.id] = {
        questionId: q.id,
        questionText: q.questionText,
        subjectId: q.subjectId,
        subjectName: q.subject.name,
        topicId: q.topicId,
        topicName: q.topic.name,
        difficulty: q.difficulty,
        type: q.type,
        options: parsedOptions,
        lastSelectedAnswer: ans.selectedAnswer,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        mistakeCount: 1,
        lastOccurredAt: ans.createdAt,
      };
    } else {
      mistakeMap[q.id].mistakeCount++;
    }
  }

  const mistakes = Object.values(mistakeMap);

  return NextResponse.json({
    totalMistakes: mistakes.length,
    mistakes,
  });
}

// POST: "Practice My Mistakes" targeted quiz generator
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { subjectId, questionIds } = body;

    let targetQuestionIds: string[] = questionIds;

    if (!targetQuestionIds || targetQuestionIds.length === 0) {
      // Find recent questions student missed
      const incorrectAnswers = await prisma.answer.findMany({
        where: {
          attempt: { userId: user.id },
          isCorrect: false,
          ...(subjectId ? { question: { subjectId } } : {}),
        },
        select: { questionId: true },
        distinct: ["questionId"],
        take: 10,
      });

      targetQuestionIds = incorrectAnswers.map((a) => a.questionId);
    }

    if (targetQuestionIds.length === 0) {
      return NextResponse.json({ error: "No past mistakes found to practice." }, { status: 400 });
    }

    // Fetch subject for title
    const firstQ = await prisma.question.findUnique({
      where: { id: targetQuestionIds[0] },
      include: { subject: true },
    });

    const quiz = await prisma.quiz.create({
      data: {
        userId: user.id,
        subjectId: firstQ?.subjectId || subjectId,
        title: `Targeted Mistake Drill: ${firstQ?.subject.name || "Revision"} (${targetQuestionIds.length} Questions)`,
      },
    });

    for (let i = 0; i < targetQuestionIds.length; i++) {
      await prisma.quizQuestion.create({
        data: {
          quizId: quiz.id,
          questionId: targetQuestionIds[i],
          order: i + 1,
        },
      });
    }

    return NextResponse.json({
      success: true,
      quizId: quiz.id,
      questionsCount: targetQuestionIds.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create mistake drill";
    console.error("Mistake drill error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
