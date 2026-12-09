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
      documents: {
        include: {
          document: {
            select: {
              id: true,
              filename: true,
              fileExtension: true,
              documentKind: true,
              processingStatus: true,
              ocrUsed: true,
              createdAt: true,
            },
          },
        },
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
    ? Math.max(
        0,
        Math.ceil((new Date(subject.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      )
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
  const {
    name,
    code,
    programme,
    department,
    semester,
    credits,
    description,
    examDate,
    dailyStudyMinutes,
    targetScore,
    addUnit,
    updateUnit,
    deleteUnitId,
    addTopic,
    updateTopic,
    deleteTopicId,
  } = body;

  const existing = await prisma.subject.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  // Add new Unit / Section
  if (addUnit && addUnit.name) {
    const highestUnit = await prisma.unit.findFirst({
      where: { subjectId: id },
      orderBy: { order: "desc" },
    });
    const order = (highestUnit?.order || 0) + 1;
    const newUnit = await prisma.unit.create({
      data: {
        subjectId: id,
        name: String(addUnit.name).trim(),
        sectionType: addUnit.sectionType || "unit",
        order,
      },
    });
    return NextResponse.json({ success: true, unit: newUnit });
  }

  // Update Unit / Section name or order
  if (updateUnit && updateUnit.id) {
    const unitOwned = await prisma.unit.findFirst({
      where: { id: updateUnit.id, subjectId: id },
    });
    if (!unitOwned) {
      return NextResponse.json({ error: "Unit not found" }, { status: 404 });
    }
    const updatedUnit = await prisma.unit.update({
      where: { id: updateUnit.id },
      data: {
        ...(updateUnit.name ? { name: String(updateUnit.name).trim() } : {}),
        ...(typeof updateUnit.order === "number" ? { order: updateUnit.order } : {}),
      },
    });
    return NextResponse.json({ success: true, unit: updatedUnit });
  }

  // Delete Unit / Section
  if (deleteUnitId) {
    const unitOwned = await prisma.unit.findFirst({
      where: { id: String(deleteUnitId), subjectId: id },
    });
    if (!unitOwned) {
      return NextResponse.json({ error: "Unit not found" }, { status: 404 });
    }
    await prisma.unit.delete({ where: { id: unitOwned.id } });
    return NextResponse.json({ success: true });
  }

  // Add new Topic (must verify unit belongs to this subject!)
  if (addTopic && addTopic.unitId && addTopic.name) {
    const unitOwned = await prisma.unit.findFirst({
      where: { id: String(addTopic.unitId), subjectId: id },
    });
    if (!unitOwned) {
      return NextResponse.json({ error: "Unit not found" }, { status: 404 });
    }
    const highestTopic = await prisma.topic.findFirst({
      where: { unitId: unitOwned.id },
      orderBy: { order: "desc" },
    });
    const order = (highestTopic?.order || 0) + 1;
    const subtopics = Array.isArray(addTopic.subtopics)
      ? addTopic.subtopics.map((s: string) => s.trim()).filter(Boolean)
      : [];

    const newTopic = await prisma.topic.create({
      data: {
        unitId: unitOwned.id,
        name: String(addTopic.name).trim(),
        description:
          addTopic.description ||
          (subtopics.length > 0 ? `Subtopics: ${subtopics.join(", ")}` : null),
        subtopicsJson: subtopics.length > 0 ? JSON.stringify(subtopics) : null,
        order,
        subtopics: {
          create: subtopics.map((stName: string, stIdx: number) => ({
            name: stName,
            order: stIdx + 1,
          })),
        },
      },
    });
    return NextResponse.json({ success: true, topic: newTopic });
  }

  // Update existing Topic (rename, edit subtopics, mark verified)
  if (updateTopic && updateTopic.id) {
    const topicOwned = await prisma.topic.findFirst({
      where: { id: String(updateTopic.id), unit: { subjectId: id } },
    });
    if (!topicOwned) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }
    const subtopics = Array.isArray(updateTopic.subtopics)
      ? updateTopic.subtopics.map((s: string) => s.trim()).filter(Boolean)
      : undefined;

    const updatedTopic = await prisma.$transaction(async (tx) => {
      if (subtopics !== undefined) {
        await tx.subtopic.deleteMany({ where: { topicId: topicOwned.id } });
      }
      return tx.topic.update({
        where: { id: topicOwned.id },
        data: {
          ...(updateTopic.name ? { name: String(updateTopic.name).trim() } : {}),
          ...(subtopics !== undefined
            ? {
                subtopicsJson: subtopics.length > 0 ? JSON.stringify(subtopics) : null,
                description:
                  subtopics.length > 0 ? `Subtopics: ${subtopics.join(", ")}` : null,
                subtopics: {
                  create: subtopics.map((stName: string, stIdx: number) => ({
                    name: stName,
                    order: stIdx + 1,
                  })),
                },
              }
            : {}),
          ...(typeof updateTopic.needsVerification === "boolean"
            ? { needsVerification: updateTopic.needsVerification }
            : {}),
          ...(typeof updateTopic.order === "number" ? { order: updateTopic.order } : {}),
        },
      });
    });
    return NextResponse.json({ success: true, topic: updatedTopic });
  }

  // Delete Topic
  if (deleteTopicId) {
    const topicOwned = await prisma.topic.findFirst({
      where: { id: String(deleteTopicId), unit: { subjectId: id } },
    });
    if (!topicOwned) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }
    await prisma.topic.delete({ where: { id: topicOwned.id } });
    return NextResponse.json({ success: true });
  }

  // Standard Subject metadata update
  const updated = await prisma.subject.update({
    where: { id },
    data: {
      ...(name ? { name: String(name).trim() } : {}),
      ...(code !== undefined ? { code: code ? String(code).trim() : null } : {}),
      ...(programme !== undefined ? { programme: programme ? String(programme).trim() : null } : {}),
      ...(department !== undefined ? { department: department ? String(department).trim() : null } : {}),
      ...(semester !== undefined ? { semester: semester ? String(semester).trim() : null } : {}),
      ...(credits !== undefined
        ? { credits: credits !== null && credits !== "" ? Number(credits) : null }
        : {}),
      ...(description !== undefined ? { description: description?.trim() || null } : {}),
      ...(examDate !== undefined ? { examDate: examDate ? new Date(examDate) : null } : {}),
      ...(dailyStudyMinutes ? { dailyStudyMinutes: parseInt(String(dailyStudyMinutes)) } : {}),
      ...(targetScore ? { targetScore: parseInt(String(targetScore)) } : {}),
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
