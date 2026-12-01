import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const subjects = await prisma.subject.findMany({
    where: { userId: user.id },
    include: {
      units: {
        include: {
          topics: true,
        },
        orderBy: { order: "asc" },
      },
      materials: {
        select: { id: true, filename: true },
      },
      quizzes: {
        select: { id: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const formatted = subjects.map((sub) => {
    const totalTopics = sub.units.reduce((acc, u) => acc + u.topics.length, 0);
    const daysRemaining = sub.examDate
      ? Math.max(0, Math.ceil((new Date(sub.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      : null;

    return {
      id: sub.id,
      name: sub.name,
      description: sub.description,
      examDate: sub.examDate,
      daysRemaining,
      dailyStudyMinutes: sub.dailyStudyMinutes,
      targetScore: sub.targetScore,
      unitsCount: sub.units.length,
      topicsCount: totalTopics,
      materialsCount: sub.materials.length,
      quizzesCount: sub.quizzes.length,
      units: sub.units,
    };
  });

  return NextResponse.json({ subjects: formatted });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, description, examDate, dailyStudyMinutes, targetScore, units } = body;

    if (!name || name.trim().length === 0) {
      return NextResponse.json({ error: "Subject name is required." }, { status: 400 });
    }

    const subject = await prisma.subject.create({
      data: {
        userId: user.id,
        name: name.trim(),
        description: description?.trim() || null,
        examDate: examDate ? new Date(examDate) : null,
        dailyStudyMinutes: dailyStudyMinutes ? parseInt(dailyStudyMinutes) : 60,
        targetScore: targetScore ? parseInt(targetScore) : 85,
        units: {
          create:
            Array.isArray(units) && units.length > 0
              ? units.map((u: { name: string; order?: number; topics?: { name: string; order?: number }[] }, idx: number) => ({
                  name: u.name,
                  order: u.order || idx + 1,
                  topics: {
                    create: Array.isArray(u.topics)
                      ? u.topics.map((t: { name: string; order?: number }, tIdx: number) => ({
                          name: t.name,
                          order: t.order || tIdx + 1,
                        }))
                      : [],
                  },
                }))
              : [],
        },
      },
      include: {
        units: {
          include: {
            topics: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, subject });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create subject";
    console.error("Create subject error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
