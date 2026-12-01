import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateStudentPerformance } from "@/lib/performance";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const subjectId = searchParams.get("subjectId");

  // 1. Calculate topic and overall stats
  const performance = await calculateStudentPerformance(user.id, subjectId || undefined);

  // 2. Fetch quiz history table
  const attempts = await prisma.quizAttempt.findMany({
    where: {
      userId: user.id,
      completedAt: { not: null },
      ...(subjectId ? { quiz: { subjectId } } : {}),
    },
    include: {
      quiz: {
        include: {
          subject: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { completedAt: "asc" },
  });

  const quizHistory = attempts.map((a) => {
    const accuracy = a.totalQuestions > 0 ? Math.round((a.score / a.totalQuestions) * 100) : 0;
    return {
      attemptId: a.id,
      quizId: a.quizId,
      title: a.quiz.title,
      subjectId: a.quiz.subjectId,
      subjectName: a.quiz.subject.name,
      score: a.score,
      totalQuestions: a.totalQuestions,
      accuracy,
      date: a.completedAt?.toISOString(),
    };
  });

  // 3. Overall accuracy over time (chronological timeline)
  let cumulativeScore = 0;
  let cumulativeQuestions = 0;

  const accuracyOverTime = quizHistory.map((item, idx) => {
    cumulativeScore += item.score;
    cumulativeQuestions += item.totalQuestions;
    const runningAccuracy = cumulativeQuestions > 0 ? Math.round((cumulativeScore / cumulativeQuestions) * 100) : 0;
    const dateFormatted = item.date ? new Date(item.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : `Quiz ${idx + 1}`;

    return {
      index: idx + 1,
      date: dateFormatted,
      quizAccuracy: item.accuracy,
      runningAccuracy,
      quizTitle: item.title,
    };
  });

  // 4. Subject comparison breakdown
  const subjects = await prisma.subject.findMany({
    where: { userId: user.id },
    include: {
      quizzes: {
        include: {
          attempts: {
            where: { userId: user.id, completedAt: { not: null } },
          },
        },
      },
    },
  });

  const subjectPerformance = subjects.map((sub) => {
    let subScore = 0;
    let subQuestions = 0;

    for (const q of sub.quizzes) {
      for (const a of q.attempts) {
        subScore += a.score;
        subQuestions += a.totalQuestions;
      }
    }

    const accuracy = subQuestions > 0 ? Math.round((subScore / subQuestions) * 100) : 0;
    return {
      subjectId: sub.id,
      subjectName: sub.name,
      totalQuizzes: sub.quizzes.length,
      questionsAttempted: subQuestions,
      accuracy,
    };
  });

  return NextResponse.json({
    overallAccuracy: performance.overallAccuracy,
    totalAttempted: performance.totalAttempted,
    totalCorrect: performance.totalCorrect,
    streakDays: performance.streakDays,
    accuracyOverTime,
    topicPerformance: performance.topics.map((t) => ({
      name: t.topicName,
      subject: t.subjectName,
      accuracy: t.accuracy,
      attempted: t.attempted,
      status: t.status,
    })),
    subjectPerformance,
    quizHistory: quizHistory.reverse(), // most recent first for table
  });
}
