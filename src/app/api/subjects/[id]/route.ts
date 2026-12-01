import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;

  const subject = await prisma.subject.findFirst({
    where: { id, userId: user.id },
    include: {
      units: {
        include: {
          topics: {
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
      materials: {
        orderBy: { createdAt: "desc" },
      },
      quizzes: {
        orderBy: { createdAt: "desc" },
        include: {
          attempts: {
            where: { userId: user.id },
            orderBy: { startedAt: "desc" },
            take: 1,
          },
        },
      },
      studyPlans: {
        orderBy: { updatedAt: "desc" },
        take: 1,
        include: {
          tasks: {
            orderBy: { date: "asc" },
          },
        },
      },
    },
  });

  if (!subject) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  const daysRemaining = subject.examDate
    ? Math.max(0, Math.ceil((new Date(subject.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return NextResponse.json({
    subject: {
      ...subject,
      daysRemaining,
    },
  });
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;
  const body = await req.json();
  const { name, description, examDate, dailyStudyMinutes, targetScore, addUnit, addTopic } = body;

  const existing = await prisma.subject.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  // Handle adding new Unit
  if (addUnit && addUnit.name) {
    const highestUnit = await prisma.unit.findFirst({
      where: { subjectId: id },
      orderBy: { order: "desc" },
    });
    const order = (highestUnit?.order || 0) + 1;
    const newUnit = await prisma.unit.create({
      data: {
        subjectId: id,
        name: addUnit.name,
        order,
      },
    });
    return NextResponse.json({ success: true, unit: newUnit });
  }

  // Handle adding new Topic
  if (addTopic && addTopic.unitId && addTopic.name) {
    const highestTopic = await prisma.topic.findFirst({
      where: { unitId: addTopic.unitId },
      orderBy: { order: "desc" },
    });
    const order = (highestTopic?.order || 0) + 1;
    const newTopic = await prisma.topic.create({
      data: {
        unitId: addTopic.unitId,
        name: addTopic.name,
        description: addTopic.description || null,
        order,
      },
    });
    return NextResponse.json({ success: true, topic: newTopic });
  }

  // Standard Subject update
  const updated = await prisma.subject.update({
    where: { id },
    data: {
      ...(name ? { name: name.trim() } : {}),
      ...(description !== undefined ? { description: description?.trim() || null } : {}),
      ...(examDate !== undefined ? { examDate: examDate ? new Date(examDate) : null } : {}),
      ...(dailyStudyMinutes ? { dailyStudyMinutes: parseInt(dailyStudyMinutes) } : {}),
      ...(targetScore ? { targetScore: parseInt(targetScore) } : {}),
    },
  });

  return NextResponse.json({ success: true, subject: updated });
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;

  const existing = await prisma.subject.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  await prisma.subject.delete({
    where: { id },
  });

  return NextResponse.json({ success: true, message: "Subject deleted successfully" });
}
