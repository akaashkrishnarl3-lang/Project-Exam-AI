import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adaptStudyPlanAfterQuiz, classifyAccuracy } from "@/lib/performance";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;

  const quiz = await prisma.quiz.findFirst({
    where: { id, userId: user.id },
    include: {
      subject: { select: { id: true, name: true } },
      questions: {
        include: {
          question: {
            include: {
              topic: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { order: "asc" },
      },
      attempts: {
        where: { userId: user.id },
        orderBy: { startedAt: "desc" },
        take: 3,
        include: {
          answers: true,
        },
      },
    },
  });

  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  // Format questions for student quiz taking
  const questions = quiz.questions.map((item) => {
    let parsedOptions: string[] = [];
    try {
      parsedOptions = JSON.parse(item.question.options);
    } catch {
      parsedOptions = [];
    }

    return {
      id: item.question.id,
      order: item.order,
      questionText: item.question.questionText,
      type: item.question.type,
      difficulty: item.question.difficulty,
      options: parsedOptions,
      topicId: item.question.topicId,
      topicName: item.question.topic.name,
      // For immediate review mode we can include correctAnswer & explanation after submission
    };
  });

  return NextResponse.json({
    quiz: {
      id: quiz.id,
      title: quiz.title,
      subjectId: quiz.subjectId,
      subjectName: quiz.subject.name,
      createdAt: quiz.createdAt,
      questions,
      previousAttempts: quiz.attempts,
    },
  });
}

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;
  const body = await req.json();
  const { answers, startedAt } = body;

  const quiz = await prisma.quiz.findFirst({
    where: { id, userId: user.id },
    include: {
      questions: {
        include: {
          question: {
            include: { topic: true },
          },
        },
      },
    },
  });

  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  // Evaluate submissions
  const questionMap = new Map(quiz.questions.map((q) => [q.question.id, q.question]));
  let score = 0;
  const evaluatedAnswers: {
    questionId: string;
    questionText: string;
    topicId: string;
    topicName: string;
    difficulty: string;
    selectedAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanation: string;
    timeTaken?: number;
  }[] = [];

  const topicBreakdown: Record<string, { topicName: string; correct: number; total: number }> = {};
  const difficultyBreakdown: Record<string, { correct: number; total: number }> = {
    easy: { correct: 0, total: 0 },
    medium: { correct: 0, total: 0 },
    hard: { correct: 0, total: 0 },
  };

  const submittedList = Array.isArray(answers) ? answers : [];

  for (const sub of submittedList) {
    const q = questionMap.get(sub.questionId);
    if (!q) continue;

    const cleanSelected = (sub.selectedAnswer || "").trim().toLowerCase();
    const cleanCorrect = (q.correctAnswer || "").trim().toLowerCase();
    const isCorrect = cleanSelected === cleanCorrect;

    if (isCorrect) score++;

    // Topic stat
    if (!topicBreakdown[q.topicId]) {
      topicBreakdown[q.topicId] = { topicName: q.topic.name, correct: 0, total: 0 };
    }
    topicBreakdown[q.topicId].total++;
    if (isCorrect) topicBreakdown[q.topicId].correct++;

    // Difficulty stat
    const diff = q.difficulty.toLowerCase();
    if (!difficultyBreakdown[diff]) {
      difficultyBreakdown[diff] = { correct: 0, total: 0 };
    }
    difficultyBreakdown[diff].total++;
    if (isCorrect) difficultyBreakdown[diff].correct++;

    evaluatedAnswers.push({
      questionId: q.id,
      questionText: q.questionText,
      topicId: q.topicId,
      topicName: q.topic.name,
      difficulty: q.difficulty,
      selectedAnswer: sub.selectedAnswer || "No Answer",
      correctAnswer: q.correctAnswer,
      isCorrect,
      explanation: q.explanation,
      timeTaken: sub.timeTaken || 0,
    });
  }

  // Create attempt record
  const attempt = await prisma.quizAttempt.create({
    data: {
      userId: user.id,
      quizId: quiz.id,
      score,
      totalQuestions: evaluatedAnswers.length,
      startedAt: startedAt ? new Date(startedAt) : new Date(Date.now() - 300000),
      completedAt: new Date(),
    },
  });

  // Save individual answers
  for (const ea of evaluatedAnswers) {
    await prisma.answer.create({
      data: {
        attemptId: attempt.id,
        questionId: ea.questionId,
        selectedAnswer: ea.selectedAnswer,
        isCorrect: ea.isCorrect,
        timeTaken: ea.timeTaken,
      },
    });
  }

  // Trigger Adaptive Study Plan Updater (Section 14)
  const adaptiveUpdate = await adaptStudyPlanAfterQuiz(user.id, quiz.subjectId);

  const accuracy = evaluatedAnswers.length > 0 ? Math.round((score / evaluatedAnswers.length) * 100) : 0;

  // Format topic performance with classification
  const topicResults = Object.entries(topicBreakdown).map(([topicId, item]) => {
    const acc = Math.round((item.correct / item.total) * 100);
    return {
      topicId,
      topicName: item.topicName,
      correct: item.correct,
      total: item.total,
      accuracy: acc,
      status: classifyAccuracy(acc),
    };
  });

  return NextResponse.json({
    success: true,
    attemptId: attempt.id,
    score,
    totalQuestions: evaluatedAnswers.length,
    accuracy,
    topicResults,
    difficultyBreakdown,
    evaluatedAnswers,
    adaptivePlanUpdated: !!adaptiveUpdate,
    celebrate: accuracy >= 70,
  });
}
