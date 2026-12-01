import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const subjectsCount = await prisma.subject.count({ where: { userId: user.id } });
  const quizzesCount = await prisma.quizAttempt.count({ where: { userId: user.id } });
  const materialsCount = await prisma.studyMaterial.count({ where: { userId: user.id } });

  return NextResponse.json({
    user,
    stats: {
      subjectsCount,
      quizzesCount,
      materialsCount,
    },
  });
}

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, studyHours } = body;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(studyHours ? { studyHours: parseFloat(studyHours) } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        studyHours: true,
      },
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Profile update failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
