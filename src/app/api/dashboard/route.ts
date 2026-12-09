import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateStudentPerformance,
  calculateHistoricalExamPriority,
  generatePersonalizedRecommendations,
} from "@/lib/performance";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 1. Calculate overall performance metrics
  const performance = await calculateStudentPerformance(user.id);

  // 2. Calculate Historical Exam Priority (Section 5, 11, 12)
  const historicalPriorities = await calculateHistoricalExamPriority(user.id);

  // 3. Personalized recommendations with explicit reasons
  const recommendations = await generatePersonalizedRecommendations(user.id);

  // 4. Today's study tasks
  const todayStr = new Date().toISOString().split("T")[0];
  const activePlan = await prisma.studyPlan.findFirst({
    where: { userId: user.id },
    include: {
      subject: { select: { id: true, name: true } },
      tasks: {
        include: {
          topic: { select: { id: true, name: true } },
        },
        orderBy: [{ priority: "desc" }, { date: "asc" }],
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const todayTasks = activePlan
    ? activePlan.tasks.filter((t) => t.date.toISOString().split("T")[0] === todayStr)
    : [];

  // Fallback to next pending tasks if no tasks explicitly scheduled today
  const pendingTasks = activePlan
    ? (todayTasks.length > 0 ? todayTasks : activePlan.tasks.filter((t) => t.status === "pending").slice(0, 4))
    : [];

  // 5. Upcoming exam across subjects & subject count
  const subjectsCount = await prisma.subject.count({
    where: { userId: user.id },
  });

  const upcomingSubject = await prisma.subject.findFirst({
    where: {
      userId: user.id,
      examDate: { gte: new Date() },
    },
    orderBy: { examDate: "asc" },
  });

  const daysRemaining = upcomingSubject?.examDate
    ? Math.max(0, Math.ceil((new Date(upcomingSubject.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  // 6. Determine Primary Action (Section 27: "Never leave user wondering what to do next")
  let primaryAction =
    subjectsCount === 0
      ? {
          title: "Upload your academic syllabus to get started",
          subtitle: "Import PDF, DOCX, PPTX, spreadsheet, or image outlines to build your academic structure.",
          actionUrl: "/subjects?mode=upload",
          buttonText: "Upload Academic Document",
          badge: "Getting Started",
        }
      : {
          title: "Take a Diagnostic Quiz",
          subtitle: "Identify your baseline knowledge and reveal weak topics automatically.",
          actionUrl: "/quiz/generate",
          buttonText: "Start Diagnostic Quiz",
          badge: "Recommended First Step",
        };

  // If a topic has High Historical Exam Priority and weak student accuracy, prioritize it!
  const highPriorityHistorical = historicalPriorities.find((p) => p.personalizedPriority === "High");

  if (highPriorityHistorical) {
    primaryAction = {
      title: `Prioritize High-Yield Topic: ${highPriorityHistorical.topicName}`,
      subtitle: `${highPriorityHistorical.evidence} ${highPriorityHistorical.recommendation}`,
      actionUrl: `/past-papers/practice?topicId=${highPriorityHistorical.topicId}&subjectId=${highPriorityHistorical.subjectId}`,
      buttonText: `Practice Past-Paper Patterns`,
      badge: "High Historical Priority",
    };
  } else if (performance.weakTopics.length > 0) {
    const topWeak = performance.weakTopics[0];
    primaryAction = {
      title: `Practice Weakest Topic: ${topWeak.topicName}`,
      subtitle: `Your current accuracy is ${topWeak.accuracy}%. Dedicated practice now will boost your exam readiness score.`,
      actionUrl: `/quiz/generate?topicId=${topWeak.topicId}&subjectId=${topWeak.subjectId}`,
      buttonText: `Practice ${topWeak.topicName}`,
      badge: "Targeted Weak Area",
    };
  } else if (pendingTasks.length > 0 && pendingTasks.some((t) => t.status === "pending")) {
    const nextTask = pendingTasks.find((t) => t.status === "pending")!;
    primaryAction = {
      title: `Continue Today's Plan: ${nextTask.title}`,
      subtitle: `Estimated duration: ${nextTask.duration} mins • Priority: ${nextTask.priority.toUpperCase()}`,
      actionUrl: "/study-plan",
      buttonText: "Open Study Plan",
      badge: "Scheduled for Today",
    };
  }

  return NextResponse.json({
    user: {
      name: user.name,
      email: user.email,
      studyHours: user.studyHours,
    },
    stats: {
      overallAccuracy: performance.overallAccuracy,
      totalAttempted: performance.totalAttempted,
      totalCorrect: performance.totalCorrect,
      streakDays: performance.streakDays,
      preparationScore: Math.min(100, Math.round(performance.overallAccuracy * 0.8 + Math.min(20, performance.totalAttempted * 0.5))),
    },
    weakTopics: performance.weakTopics.slice(0, 4),
    strongTopics: performance.strongTopics.slice(0, 4),
    needsImprovementTopics: performance.needsImprovementTopics.slice(0, 3),
    todayTasks: pendingTasks,
    upcomingExam: upcomingSubject
      ? {
          subjectName: upcomingSubject.name,
          examDate: upcomingSubject.examDate,
          daysRemaining,
          targetScore: upcomingSubject.targetScore,
        }
      : null,
    primaryAction,
    recommendations,
    historicalPriorities: historicalPriorities.slice(0, 4),
  });
}
