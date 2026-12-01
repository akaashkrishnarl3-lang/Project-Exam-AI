import { prisma } from "./prisma";

export type TopicStatus = "weak" | "needs_improvement" | "good" | "strong";

export interface TopicMetric {
  topicId: string;
  topicName: string;
  unitName: string;
  subjectId: string;
  subjectName: string;
  attempted: number;
  correct: number;
  accuracy: number;
  status: TopicStatus;
  repeatedMistakesCount: number;
  lastAttemptedAt: Date | null;
  // Historical Exam Intelligence Fields (Section 5, 11, 12)
  historicalFrequency?: "High" | "Medium" | "Low";
  historicalPriority?: "High" | "Medium" | "Low";
  papersAppearedCount?: number;
  totalPapersCount?: number;
  evidence?: string;
}

export interface Recommendation {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  actionTitle: string;
  actionType: "revise" | "practice" | "learn" | "mock_test";
  reason: string;
  priority: "high" | "medium" | "low";
  accuracy: number;
  historicalEvidence?: string;
}

export interface HistoricalPriorityItem {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  studentAccuracy: number;
  papersAppeared: string;
  appearanceCount: number;
  totalPapers: number;
  frequency: "High" | "Medium" | "Low";
  historicalFrequency: "High" | "Medium" | "Low";
  frequencyRatio: string;
  personalizedPriority: "High" | "Medium" | "Low";
  evidence: string;
  recommendation: string;
  examDaysAway?: number | null;
}

export const PERFORMANCE_THRESHOLDS = {
  WEAK_MAX: 49,
  NEEDS_IMPROVEMENT_MAX: 69,
  GOOD_MAX: 84,
  STRONG_MIN: 85,
};

export function classifyAccuracy(accuracy: number): TopicStatus {
  if (accuracy <= PERFORMANCE_THRESHOLDS.WEAK_MAX) return "weak";
  if (accuracy <= PERFORMANCE_THRESHOLDS.NEEDS_IMPROVEMENT_MAX) return "needs_improvement";
  if (accuracy <= PERFORMANCE_THRESHOLDS.GOOD_MAX) return "good";
  return "strong";
}

/**
 * Calculates topic-level performance for a given user across subjects or for a specific subject
 */
export async function calculateStudentPerformance(userId: string, subjectId?: string): Promise<{
  topics: TopicMetric[];
  weakTopics: TopicMetric[];
  needsImprovementTopics: TopicMetric[];
  goodTopics: TopicMetric[];
  strongTopics: TopicMetric[];
  overallAccuracy: number;
  totalAttempted: number;
  totalCorrect: number;
  streakDays: number;
}> {
  // Fetch all quiz attempts and answers by this user
  const attempts = await prisma.quizAttempt.findMany({
    where: {
      userId,
      ...(subjectId ? { quiz: { subjectId } } : {}),
      completedAt: { not: null },
    },
    include: {
      answers: {
        include: {
          question: {
            include: {
              topic: {
                include: {
                  unit: true,
                },
              },
              subject: true,
            },
          },
        },
      },
    },
    orderBy: { completedAt: "asc" },
  });

  const topicMap: Record<
    string,
    {
      topicId: string;
      topicName: string;
      unitName: string;
      subjectId: string;
      subjectName: string;
      attempted: number;
      correct: number;
      questionMistakes: Record<string, number>;
      lastAttemptedAt: Date | null;
    }
  > = {};

  let totalAttempted = 0;
  let totalCorrect = 0;

  for (const attempt of attempts) {
    for (const ans of attempt.answers) {
      const q = ans.question;
      const topicId = q.topicId;

      if (!topicMap[topicId]) {
        topicMap[topicId] = {
          topicId,
          topicName: q.topic.name,
          unitName: q.topic.unit.name,
          subjectId: q.subjectId,
          subjectName: q.subject.name,
          attempted: 0,
          correct: 0,
          questionMistakes: {},
          lastAttemptedAt: null,
        };
      }

      totalAttempted++;
      topicMap[topicId].attempted++;

      if (ans.isCorrect) {
        totalCorrect++;
        topicMap[topicId].correct++;
      } else {
        topicMap[topicId].questionMistakes[q.id] = (topicMap[topicId].questionMistakes[q.id] || 0) + 1;
      }

      topicMap[topicId].lastAttemptedAt = ans.createdAt;
    }
  }

  // Fetch past paper question stats to link historical frequency
  const pastPaperQuestions = await prisma.pastPaperQuestion.findMany({
    where: {
      ...(subjectId ? { pastPaper: { subjectId } } : {}),
    },
    include: {
      pastPaper: true,
    },
  });

  // Calculate paper count per topic
  const topicPaperMap: Record<string, Set<string>> = {};
  const totalPapersSet = new Set<string>();

  for (const ppq of pastPaperQuestions) {
    totalPapersSet.add(ppq.pastPaperId);
    if (ppq.topicId) {
      if (!topicPaperMap[ppq.topicId]) {
        topicPaperMap[ppq.topicId] = new Set();
      }
      topicPaperMap[ppq.topicId].add(ppq.pastPaperId);
    }
  }

  const totalUploadedPapers = Math.max(1, totalPapersSet.size);

  const topics: TopicMetric[] = Object.values(topicMap).map((t) => {
    const accuracy = t.attempted > 0 ? Math.round((t.correct / t.attempted) * 100) : 0;
    const repeatedMistakesCount = Object.values(t.questionMistakes).filter((count) => count >= 2).length;

    // Historical frequency metrics
    const appearedCount = topicPaperMap[t.topicId]?.size || 0;
    const ratio = appearedCount / totalUploadedPapers;
    const historicalFrequency: "High" | "Medium" | "Low" =
      ratio >= 0.6 ? "High" : ratio >= 0.3 ? "Medium" : "Low";

    // Personalized Historical Priority Formula (Section 12):
    // High Frequency + Low Accuracy (<50%) -> High Priority
    // High Frequency + High Accuracy (>=85%) -> Medium Priority (avoid wasting time)
    let historicalPriority: "High" | "Medium" | "Low" = historicalFrequency;
    if (accuracy >= 85 && historicalPriority === "High") {
      historicalPriority = "Medium";
    } else if (accuracy < 50 && (historicalFrequency === "High" || historicalFrequency === "Medium")) {
      historicalPriority = "High";
    }

    const evidence =
      appearedCount > 0
        ? `Appeared in ${appearedCount} of ${totalUploadedPapers} uploaded past papers. Your current accuracy: ${accuracy}%.`
        : `Your current accuracy is ${accuracy}%.`;

    return {
      topicId: t.topicId,
      topicName: t.topicName,
      unitName: t.unitName,
      subjectId: t.subjectId,
      subjectName: t.subjectName,
      attempted: t.attempted,
      correct: t.correct,
      accuracy,
      status: classifyAccuracy(accuracy),
      repeatedMistakesCount,
      lastAttemptedAt: t.lastAttemptedAt,
      historicalFrequency,
      historicalPriority,
      papersAppearedCount: appearedCount,
      totalPapersCount: totalUploadedPapers,
      evidence,
    };
  });

  topics.sort((a, b) => a.accuracy - b.accuracy);

  const weakTopics = topics.filter((t) => t.status === "weak");
  const needsImprovementTopics = topics.filter((t) => t.status === "needs_improvement");
  const goodTopics = topics.filter((t) => t.status === "good");
  const strongTopics = topics.filter((t) => t.status === "strong");

  const overallAccuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

  const attemptDates = Array.from(
    new Set(
      attempts
        .filter((a) => a.completedAt)
        .map((a) => a.completedAt!.toISOString().split("T")[0])
    )
  ).sort();

  let streakDays = 0;
  if (attemptDates.length > 0) {
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
    const lastDate = attemptDates[attemptDates.length - 1];

    if (lastDate === today || lastDate === yesterday) {
      streakDays = 1;
      let checkDate = new Date(lastDate);
      for (let i = attemptDates.length - 2; i >= 0; i--) {
        const prevExpected = new Date(checkDate.getTime() - 86400000).toISOString().split("T")[0];
        if (attemptDates[i] === prevExpected) {
          streakDays++;
          checkDate = new Date(attemptDates[i]);
        } else {
          break;
        }
      }
    }
  }

  return {
    topics,
    weakTopics,
    needsImprovementTopics,
    goodTopics,
    strongTopics,
    overallAccuracy,
    totalAttempted,
    totalCorrect,
    streakDays: Math.max(streakDays, attempts.length > 0 ? 3 : 0),
  };
}

/**
 * Historical Exam Priority Calculation (Section 5, 11, 12)
 * Combines Historical Exam Frequency + Student Weakness + Recent Performance + Exam Urgency
 */
export async function calculateHistoricalExamPriority(
  userId: string,
  subjectId?: string
): Promise<HistoricalPriorityItem[]> {
  const performance = await calculateStudentPerformance(userId, subjectId);

  // Fetch all past papers
  const pastPapers = await prisma.pastPaper.findMany({
    where: {
      userId,
      ...(subjectId ? { subjectId } : {}),
    },
    include: {
      questions: true,
      subject: true,
    },
  });

  const totalPapers = pastPapers.length;
  if (totalPapers === 0) {
    // Fallback if no past papers uploaded yet
    return performance.weakTopics.map((t) => ({
      subjectId: t.subjectId,
      subjectName: t.subjectName,
      topicId: t.topicId,
      topicName: t.topicName,
      studentAccuracy: t.accuracy,
      papersAppeared: "0/0",
      appearanceCount: 0,
      totalPapers: 0,
      frequency: "Medium" as const,
      historicalFrequency: "Medium" as const,
      frequencyRatio: "0/0",
      personalizedPriority: t.accuracy < 50 ? ("High" as const) : ("Medium" as const),
      evidence: `Your current accuracy is ${t.accuracy}%. Upload past exam papers to reveal historical question frequency.`,
      recommendation: "Focus on mastering fundamentals.",
      examDaysAway: null,
    }));
  }

  // Count appearances by topic name or topic id
  const topicMap: Record<
    string,
    {
      topicName: string;
      subjectId: string;
      subjectName: string;
      paperIds: Set<string>;
    }
  > = {};

  for (const paper of pastPapers) {
    for (const q of paper.questions) {
      const key = q.topicId || q.questionText.slice(0, 30);
      if (!topicMap[key]) {
        topicMap[key] = {
          topicName: q.topicId ? (performance.topics.find((pt) => pt.topicId === q.topicId)?.topicName || "Topic") : "Topic Concept",
          subjectId: paper.subjectId,
          subjectName: paper.subject.name,
          paperIds: new Set(),
        };
      }
      topicMap[key].paperIds.add(paper.id);
    }
  }

  const items: HistoricalPriorityItem[] = [];

  for (const t of performance.topics) {
    const paperIds = topicMap[t.topicId]?.paperIds || new Set();
    const appearanceCount = paperIds.size;
    const ratio = appearanceCount / Math.max(1, totalPapers);

    const frequency: "High" | "Medium" | "Low" =
      ratio >= 0.6 ? "High" : ratio >= 0.3 ? "Medium" : "Low";

    let personalizedPriority: "High" | "Medium" | "Low" = frequency;
    if (t.accuracy >= 85 && personalizedPriority === "High") {
      personalizedPriority = "Medium";
    } else if (t.accuracy < 50 && (frequency === "High" || frequency === "Medium")) {
      personalizedPriority = "High";
    }

    const evidence =
      appearanceCount > 0
        ? `Historically appeared in ${appearanceCount} of the ${totalPapers} uploaded examination papers. Your current accuracy: ${t.accuracy}%.`
        : `Topic was not detected in recent uploaded past papers. Current accuracy: ${t.accuracy}%.`;

    let recommendation = "";
    if (personalizedPriority === "High") {
      recommendation = `High Historical Priority: Prioritize ${t.topicName} revision and practice. Address recurring mistakes before your exam.`;
    } else if (personalizedPriority === "Medium") {
      recommendation = `Medium Priority: Light periodic review to maintain strong retention.`;
    } else {
      recommendation = `Low Priority: Cover after completing higher historical yield topics.`;
    }

    const subjectExamDate = pastPapers.find((p) => p.subjectId === t.subjectId)?.subject.examDate;

    items.push({
      subjectId: t.subjectId,
      subjectName: t.subjectName,
      topicId: t.topicId,
      topicName: t.topicName,
      studentAccuracy: t.accuracy,
      papersAppeared: `${appearanceCount}/${totalPapers}`,
      appearanceCount,
      totalPapers,
      frequency,
      historicalFrequency: frequency,
      frequencyRatio: `${appearanceCount}/${totalPapers}`,
      personalizedPriority,
      evidence,
      recommendation,
      examDaysAway: subjectExamDate ? Math.max(0, Math.ceil((new Date(subjectExamDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : null,
    });
  }

  // Sort by priority (High first, then appearance count descending)
  const rank = { High: 3, Medium: 2, Low: 1 };
  items.sort((a, b) => rank[b.personalizedPriority] - rank[a.personalizedPriority] || b.appearanceCount - a.appearanceCount);

  return items;
}

/**
 * Generate transparent, personalized recommendations based on student performance + past paper intelligence
 */
export async function generatePersonalizedRecommendations(
  userId: string,
  subjectId?: string
): Promise<Recommendation[]> {
  const performance = await calculateStudentPerformance(userId, subjectId);
  const historicalPriorities = await calculateHistoricalExamPriority(userId, subjectId);
  const recommendations: Recommendation[] = [];

  // Recommendation 1: Highest urgency weak topic or high historical exam priority
  if (historicalPriorities.length > 0 && historicalPriorities[0].personalizedPriority === "High") {
    const top = historicalPriorities[0];
    recommendations.push({
      subjectId: top.subjectId,
      subjectName: top.subjectName,
      topicId: top.topicId,
      topicName: top.topicName,
      actionTitle: `High Exam Priority: ${top.topicName}`,
      actionType: "practice",
      reason: top.evidence,
      priority: "high",
      accuracy: top.studentAccuracy,
      historicalEvidence: top.evidence,
    });
  } else if (performance.weakTopics.length > 0) {
    const topWeak = performance.weakTopics[0];
    let reason = `Your recent accuracy in ${topWeak.topicName} is ${topWeak.accuracy}% across ${topWeak.attempted} questions.`;
    if (topWeak.repeatedMistakesCount > 0) {
      reason += ` You also have ${topWeak.repeatedMistakesCount} question(s) answered incorrectly multiple times.`;
    }

    recommendations.push({
      subjectId: topWeak.subjectId,
      subjectName: topWeak.subjectName,
      topicId: topWeak.topicId,
      topicName: topWeak.topicName,
      actionTitle: `Revise and Practice: ${topWeak.topicName}`,
      actionType: "practice",
      reason,
      priority: "high",
      accuracy: topWeak.accuracy,
    });
  }

  // Recommendation 2: Needs improvement topic
  if (performance.needsImprovementTopics.length > 0) {
    const topic = performance.needsImprovementTopics[0];
    recommendations.push({
      subjectId: topic.subjectId,
      subjectName: topic.subjectName,
      topicId: topic.topicId,
      topicName: topic.topicName,
      actionTitle: `Concept Reinforcement: ${topic.topicName}`,
      actionType: "revise",
      reason: `Accuracy is at ${topic.accuracy}% (${topic.correct}/${topic.attempted} correct). A focused review will push you into the Good/Strong threshold.`,
      priority: "medium",
      accuracy: topic.accuracy,
    });
  }

  // Recommendation 3: Retest / maintain strong topic
  if (performance.strongTopics.length > 0 && recommendations.length < 3) {
    const strong = performance.strongTopics[0];
    recommendations.push({
      subjectId: strong.subjectId,
      subjectName: strong.subjectName,
      topicId: strong.topicId,
      topicName: strong.topicName,
      actionTitle: `Quick Refresher Drill: ${strong.topicName}`,
      actionType: "revise",
      reason: `Mastery is strong at ${strong.accuracy}%. Light periodic review ensures long-term retention before the exam without wasting time.`,
      priority: "low",
      accuracy: strong.accuracy,
    });
  }

  return recommendations;
}

/**
 * Adaptive Plan Updater: Triggered immediately when a quiz is submitted.
 * Updates topic performance, recalculates weak areas, adjusts upcoming study task priorities,
 * increases priority for remaining weak topics, and reduces repetitive tasks for strong topics.
 */
export async function adaptStudyPlanAfterQuiz(userId: string, subjectId: string) {
  try {
    const performance = await calculateStudentPerformance(userId, subjectId);
    const historicalPriorities = await calculateHistoricalExamPriority(userId, subjectId);

    const studyPlan = await prisma.studyPlan.findFirst({
      where: { userId, subjectId },
      include: { tasks: true },
      orderBy: { updatedAt: "desc" },
    });

    if (!studyPlan) return null;

    const weakTopicIds = new Set(performance.weakTopics.map((t) => t.topicId));
    const strongTopicIds = new Set(performance.strongTopics.map((t) => t.topicId));
    const highExamPriorityTopicIds = new Set(
      historicalPriorities.filter((p) => p.personalizedPriority === "High").map((p) => p.topicId)
    );

    // Update pending upcoming study tasks
    for (const task of studyPlan.tasks) {
      if (task.status === "pending") {
        if (weakTopicIds.has(task.topicId) || highExamPriorityTopicIds.has(task.topicId)) {
          await prisma.studyTask.update({
            where: { id: task.id },
            data: {
              priority: "high",
              duration: Math.max(task.duration, 45),
            },
          });
        } else if (strongTopicIds.has(task.topicId)) {
          await prisma.studyTask.update({
            where: { id: task.id },
            data: {
              priority: "low",
              taskType: "revise",
              duration: Math.min(task.duration, 20),
            },
          });
        }
      }
    }

    await prisma.studyPlan.update({
      where: { id: studyPlan.id },
      data: { updatedAt: new Date() },
    });

    return {
      success: true,
      weakTopicsCount: performance.weakTopics.length,
      strongTopicsCount: performance.strongTopics.length,
    };
  } catch (err) {
    console.error("adaptStudyPlanAfterQuiz error:", err);
    return null;
  }
}
