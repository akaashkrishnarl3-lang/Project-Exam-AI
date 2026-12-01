import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteProps {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/tutor/conversations/[id]
 * Retrieves conversation details and all associated messages in chronological order.
 * Strictly verifies user ownership.
 */
export async function GET(req: Request, props: RouteProps) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;

  try {
    const conversation = await prisma.tutorConversation.findFirst({
      where: {
        id,
        userId: user.id, // Ownership check
      },
      include: {
        subject: { select: { id: true, name: true } },
        topic: { select: { id: true, name: true } },
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const formattedMessages = conversation.messages.map((m) => {
      let citedSources: string[] = [];
      let keyTakeaways: string[] = [];
      let followUpQuestions: string[] = [];

      try {
        if (m.citedSources) citedSources = JSON.parse(m.citedSources);
      } catch {
        citedSources = m.citedSources ? [m.citedSources] : [];
      }

      try {
        if (m.keyTakeaways) keyTakeaways = JSON.parse(m.keyTakeaways);
      } catch {
        keyTakeaways = [];
      }

      try {
        if (m.followUpQuestions) followUpQuestions = JSON.parse(m.followUpQuestions);
      } catch {
        followUpQuestions = [];
      }

      return {
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
        isGroundedInMaterial: m.isGroundedInMaterial,
        citedSources,
        keyTakeaways,
        followUpQuestions,
        createdAt: m.createdAt,
      };
    });

    return NextResponse.json({
      conversation: {
        id: conversation.id,
        title: conversation.title,
        subjectId: conversation.subjectId,
        subjectName: conversation.subject?.name || null,
        topicId: conversation.topicId,
        topicName: conversation.topic?.name || null,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messages: formattedMessages,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load conversation";
    console.error("GET /api/tutor/conversations/[id] error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * PATCH /api/tutor/conversations/[id]
 * Renames or updates a conversation.
 * Strictly verifies user ownership.
 */
export async function PATCH(req: Request, props: RouteProps) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;

  try {
    const existing = await prisma.tutorConversation.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const body = await req.json();
    const { title, subjectId, topicId } = body;

    const updated = await prisma.tutorConversation.update({
      where: { id: existing.id },
      data: {
        ...(title !== undefined ? { title: title.trim() || "Untitled Chat" } : {}),
        ...(subjectId !== undefined ? { subjectId: subjectId || null } : {}),
        ...(topicId !== undefined ? { topicId: topicId || null } : {}),
      },
      include: {
        subject: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({
      success: true,
      conversation: {
        id: updated.id,
        title: updated.title,
        subjectId: updated.subjectId,
        subjectName: updated.subject?.name || null,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update conversation";
    console.error("PATCH /api/tutor/conversations/[id] error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/tutor/conversations/[id]
 * Deletes a conversation and all its messages (cascade).
 * Strictly verifies user ownership.
 */
export async function DELETE(req: Request, props: RouteProps) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await props.params;

  try {
    const existing = await prisma.tutorConversation.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    await prisma.tutorConversation.delete({
      where: { id: existing.id },
    });

    return NextResponse.json({
      success: true,
      message: "Conversation deleted successfully.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete conversation";
    console.error("DELETE /api/tutor/conversations/[id] error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
