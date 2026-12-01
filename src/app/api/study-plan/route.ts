import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateStudyPlan } from "@/lib/ai/service";
import { calculateStudentPerformance } from "@/lib/performance";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const subjectId = searchParams.get("subjectId");

  const studyPlan = await prisma.studyPlan.findFirst({
    where: {
      userId: user.id,
      ...(subjectId ? { subjectId } : {}),
    },
    include: {
      subject: { select: { id: true, name: true, examDate: true } },
      tasks: {
        include: {
          topic: { select: { id: true, name: true } },
        },
        orderBy: [{ date: "asc" }, { priority: "desc" }],
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  if (!studyPlan) {
    return NextResponse.json({ studyPlan: null, tasks: [] });
  }

  const completedCount = studyPlan.tasks.filter((t) => t.status === "completed").length;
  const totalCount = studyPlan.tasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Filter tasks for Today
  const todayStr = new Date().toISOString().split("T")[0];
  const todayTasks = studyPlan.tasks.filter(
    (t) => t.date.toISOString().split("T")[0] === todayStr
  );

  return NextResponse.json({
    studyPlan: {
      id: studyPlan.id,
      subjectId: studyPlan.subjectId,
      subjectName: studyPlan.subject.name,
      examDate: studyPlan.examDate || studyPlan.subject.examDate,
      availableHoursPerDay: studyPlan.availableHoursPerDay,
      preferredDays: studyPlan.preferredDays,
      createdAt: studyPlan.createdAt,
      updatedAt: studyPlan.updatedAt,
      completedCount,
      totalCount,
      progressPercent,
    },
    todayTasks,
    allTasks: studyPlan.tasks,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { subjectId, examDate, availableHoursPerDay = 2.0, preferredDays = "Mon,Tue,Wed,Thu,Fri,Sat,Sun" } = body;

    if (!subjectId) {
      return NextResponse.json({ error: "Subject is required." }, { status: 400 });
    }

    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: user.id },
      include: {
        units: {
          include: { topics: true },
        },
      },
    });

    if (!subject) {
      return NextResponse.json({ error: "Subject not found." }, { status: 404 });
    }

    const allTopics = subject.units.flatMap((u) => u.topics);
    if (allTopics.length === 0) {
      return NextResponse.json(
        { error: "Subject must have topics to generate a study plan." },
        { status: 400 }
      );
    }

    // Calculate real student performance to detect weak and good topics
    const performance = await calculateStudentPerformance(user.id, subject.id);

    const weakTopicsData = performance.weakTopics.map((t) => ({
      name: t.topicName,
      accuracy: t.accuracy,
    }));

    const goodTopicsData = performance.goodTopics.concat(performance.strongTopics).map((t) => ({
      name: t.topicName,
      accuracy: t.accuracy,
    }));

    // Call AI service to generate adaptive tasks
    const aiPlan = await generateStudyPlan({
      subjectName: subject.name,
      examDate: examDate ? new Date(examDate) : subject.examDate,
      dailyHours: parseFloat(availableHoursPerDay) || 2.0,
      weakTopics: weakTopicsData,
      goodTopics: goodTopicsData,
      allTopics: allTopics.map((t) => t.name),
    });

    // Delete previous pending study plans for this subject to keep it clean
    await prisma.studyPlan.deleteMany({
      where: { userId: user.id, subjectId: subject.id },
    });

    const now = new Date();
    const targetExamDate = examDate ? new Date(examDate) : subject.examDate;

    // Create new StudyPlan
    const newPlan = await prisma.studyPlan.create({
      data: {
        userId: user.id,
        subjectId: subject.id,
        examDate: targetExamDate,
        availableHoursPerDay: parseFloat(availableHoursPerDay) || 2.0,
        preferredDays,
      },
    });

    // Topic map for fast lookup
    const topicLookup = new Map(allTopics.map((t) => [t.name.toLowerCase(), t.id]));

    // Persist generated tasks
    for (const t of aiPlan.tasks) {
      let matchedTopicId = topicLookup.get(t.topicName.toLowerCase());
      if (!matchedTopicId) {
        // Fallback to fuzzy match or first topic
        const found = allTopics.find((top) =>
          top.name.toLowerCase().includes(t.topicName.toLowerCase()) ||
          t.topicName.toLowerCase().includes(top.name.toLowerCase())
        );
        matchedTopicId = found ? found.id : allTopics[0].id;
      }

      const taskDate = new Date(now.getTime() + (t.dayOffset || 0) * 24 * 60 * 60 * 1000);

      await prisma.studyTask.create({
        data: {
          studyPlanId: newPlan.id,
          topicId: matchedTopicId,
          title: t.title,
          date: taskDate,
          duration: t.duration || 30,
          taskType: t.taskType || "practice",
          priority: t.priority || "medium",
          status: "pending",
        },
      });
    }

    return NextResponse.json({
      success: true,
      studyPlanId: newPlan.id,
      summary: aiPlan.summary,
      adaptationReason: aiPlan.adaptationReason,
      tasksCount: aiPlan.tasks.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate study plan";
    console.error("Study plan generate error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { taskId, status } = body;

    if (!taskId || !status) {
      return NextResponse.json({ error: "taskId and status are required." }, { status: 400 });
    }

    const task = await prisma.studyTask.findUnique({
      where: { id: taskId },
      include: { studyPlan: true },
    });

    if (!task || task.studyPlan.userId !== user.id) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const updated = await prisma.studyTask.update({
      where: { id: taskId },
      data: { status },
    });

    return NextResponse.json({ success: true, task: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
