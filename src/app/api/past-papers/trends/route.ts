import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { identifyQuestionPatterns } from "@/lib/ai/service";
import { calculateStudentPerformance } from "@/lib/performance";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const subjectId = searchParams.get("subjectId");

  // Fetch subject
  const subject = await prisma.subject.findFirst({
    where: {
      userId: user.id,
      ...(subjectId ? { id: subjectId } : {}),
    },
    include: {
      units: { include: { topics: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  // Fetch all past papers for this subject
  const papers = await prisma.pastPaper.findMany({
    where: {
      userId: user.id,
      subjectId: subject.id,
    },
    include: {
      questions: {
        include: {
          topic: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { examYear: "asc" },
  });

  const allTopics = subject.units.flatMap((u) => u.topics.map((t) => t.name));
  const allYears = Array.from(new Set(papers.map((p) => p.examYear || "2024")));

  // Calculate current student accuracy by topic for personalized correlation
  const performance = await calculateStudentPerformance(user.id, subject.id);
  const studentAccuracyByTopic: Record<string, number> = {};
  for (const t of performance.topics) {
    studentAccuracyByTopic[t.topicName] = t.accuracy;
  }

  // Flatten questions with year and topic
  const allPaperQuestions = papers.flatMap((p) =>
    p.questions.map((q) => ({
      questionText: q.questionText,
      marks: q.marks,
      year: p.examYear || "2024",
      topicName: q.topic?.name || allTopics[0] || "General Topic",
    }))
  );

  // Compute trends and pattern clusters
  const trends = await identifyQuestionPatterns({
    subjectName: subject.name,
    allPaperQuestions,
    allTopics,
    allYears,
    studentAccuracyByTopic,
  });

  // Also query persistent QuestionPattern records for this subject
  const savedPatterns = await prisma.questionPattern.findMany({
    where: { subjectId: subject.id },
    include: { topic: { select: { id: true, name: true } } },
    orderBy: { frequency: "desc" },
  });

  // 1. Format Repeated Questions
  const repeatedQuestions = [
    ...savedPatterns
      .filter((p) => p.patternType === "repeated")
      .map((p) => {
        let years: string[] = [];
        try {
          years = JSON.parse(p.yearsAppeared);
        } catch {
          years = [p.yearsAppeared];
        }
        return {
          questionText: p.description.replace(/^Repeated Question:\s*"?|"?$/g, ""),
          yearsAppeared: years,
          frequency: p.frequency,
          evidence: p.evidence,
        };
      }),
    ...trends.repeatedQuestions.map((q) => ({
      questionText: q.questionText,
      yearsAppeared: q.years,
      frequency: q.occurrences,
      evidence: `Appeared in ${q.occurrences} examination cycles (${q.years.join(", ")}).`,
    })),
  ];

  // 2. Format Similar Question Patterns
  const similarQuestionPatterns = [
    ...savedPatterns
      .filter((p) => p.patternType === "similar" || p.patternType === "frequent_concept")
      .map((p) => {
        let years: string[] = [];
        try {
          years = JSON.parse(p.yearsAppeared);
        } catch {
          years = [p.yearsAppeared];
        }
        // Extract sample variations from actual questions
        const matchingQs = allPaperQuestions.filter(
          (q) => p.topic && q.topicName.toLowerCase().includes(p.topic.name.toLowerCase())
        );
        const variations = matchingQs.slice(0, 3).map((q) => ({
          year: q.year,
          questionText: q.questionText,
        }));

        return {
          concept: p.description,
          variations: variations.length > 0 ? variations : [{ year: years[0] || "2024", questionText: p.description }],
          frequency: p.frequency,
          evidence: p.evidence,
        };
      }),
    ...trends.similarPatterns.map((p) => ({
      concept: `${p.topicName} — Analytical & Applied Concept Drill`,
      variations: p.sampleQuestions.map((sq, i) => ({
        year: p.yearsAppeared[i % p.yearsAppeared.length] || "2024",
        questionText: sq,
      })),
      frequency: p.frequency,
      evidence: p.evidence,
    })),
  ];

  // 3. Format Frequently Tested Topics with Personalized Priority
  const totalPapers = Math.max(1, papers.length);
  const frequentlyTestedTopics = trends.frequentlyTestedTopics.map((t) => {
    const acc = studentAccuracyByTopic[t.topicName] ?? 50;
    const prio = trends.evidenceBasedPriorities.find((p) => p.topicName === t.topicName);

    return {
      topicName: t.topicName,
      papersAppeared: t.papersAppeared,
      historicalFrequency: t.frequencyTier as "High" | "Medium" | "Low",
      studentAccuracy: acc,
      personalizedPriority: (prio?.historicalPriority || t.frequencyTier) as "High" | "Medium" | "Low",
      weightageLevel: t.averageMarks >= 10 ? "High (10 Marks)" : "Medium (5 Marks)",
      evidence: prio?.evidence || `Appeared in ${t.papersAppeared} uploaded exam papers.`,
      recommendation: prio?.recommendation || `Prioritize revision and practice for this topic.`,
    };
  });

  // 4. Marks Analysis
  const marksMap: Record<string, { five: number; ten: number; totalMarks: number; count: number }> = {};
  for (const q of allPaperQuestions) {
    const t = q.topicName;
    if (!marksMap[t]) marksMap[t] = { five: 0, ten: 0, totalMarks: 0, count: 0 };
    marksMap[t].totalMarks += q.marks;
    marksMap[t].count++;
    if (q.marks >= 10) marksMap[t].ten++;
    else marksMap[t].five++;
  }

  const marksAnalysis = Object.entries(marksMap).map(([topicName, stat]) => ({
    topicName,
    fiveMarkCount: stat.five,
    tenMarkCount: stat.ten,
    avgMarksPerPaper: Math.round(stat.totalMarks / totalPapers),
  }));

  // 5. Unit Distribution
  const unitCounts: Record<string, number> = {};
  for (const u of subject.units) {
    const topicNames = new Set(u.topics.map((t) => t.name.toLowerCase()));
    let count = 0;
    for (const q of allPaperQuestions) {
      if (topicNames.has(q.topicName.toLowerCase())) count++;
    }
    unitCounts[u.name] = count;
  }
  const totalQs = allPaperQuestions.length || 1;
  const unitDistribution = Object.entries(unitCounts).map(([unitName, cnt]) => ({
    unitName,
    totalQuestions: cnt,
    percentage: Math.round((cnt / totalQs) * 100),
  }));

  // 6. Year by Year Trends
  const yearGroup: Record<string, Record<string, number>> = {};
  for (const q of allPaperQuestions) {
    if (!yearGroup[q.year]) yearGroup[q.year] = {};
    yearGroup[q.year][q.topicName] = (yearGroup[q.year][q.topicName] || 0) + 1;
  }
  const yearByYearTrends = Object.entries(yearGroup).map(([year, topics]) => ({
    year,
    topics: Object.entries(topics).map(([topicName, count]) => ({ topicName, count })),
  }));

  return NextResponse.json({
    subject: { id: subject.id, name: subject.name },
    papersCount: papers.length,
    uploadedPapers: papers.map((p) => ({
      id: p.id,
      title: p.title,
      year: p.examYear,
      questionsCount: p.questions.length,
    })),
    trends: {
      repeatedQuestions,
      similarQuestionPatterns,
      frequentlyTestedTopics,
      marksAnalysis,
      unitDistribution,
      yearByYearTrends,
    },
  });
}
