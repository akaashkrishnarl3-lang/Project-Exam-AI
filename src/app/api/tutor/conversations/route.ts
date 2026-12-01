import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/tutor/conversations
 * Returns lightweight list of conversations belonging to the authenticated user.
 * Sorted by updatedAt DESC (most recently active first).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const conversations = await prisma.tutorConversation.findMany({
      where: { userId: user.id },
      include: {
        subject: { select: { id: true, name: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    const formatted = conversations.map((c) => ({
      id: c.id,
      title: c.title,
      subjectId: c.subjectId,
      subjectName: c.subject?.name || null,
      topicId: c.topicId,
      messageCount: c._count.messages,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    return NextResponse.json({ conversations: formatted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load conversations";
    console.error("GET /api/tutor/conversations error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * POST /api/tutor/conversations
 * Creates a new conversation for the authenticated user.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { title, subjectId, topicId } = body;

    const conversation = await prisma.tutorConversation.create({
      data: {
        userId: user.id,
        title: title?.trim() || "New Conversation",
        subjectId: subjectId || null,
        topicId: topicId || null,
      },
      include: {
        subject: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({
      success: true,
      conversation: {
        id: conversation.id,
        title: conversation.title,
        subjectId: conversation.subjectId,
        subjectName: conversation.subject?.name || null,
        topicId: conversation.topicId,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messageCount: 0,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create conversation";
    console.error("POST /api/tutor/conversations error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
