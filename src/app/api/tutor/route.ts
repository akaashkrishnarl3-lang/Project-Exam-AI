import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { explainConcept } from "@/lib/ai/service";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { query, topic, subjectId, conversationId, chatHistory } = body;

    if (!query || query.trim().length === 0) {
      return NextResponse.json({ error: "Query message is required." }, { status: 400 });
    }

    const trimmedQuery = query.trim();

    // 1. Resolve or create persistent TutorConversation
    let conversation: { id: string; title: string } | null = null;

    if (conversationId) {
      conversation = await prisma.tutorConversation.findFirst({
        where: { id: conversationId, userId: user.id }, // Ownership check
        select: { id: true, title: true },
      });

      if (!conversation) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
      }
    } else {
      // Auto-create conversation if none provided
      const autoTitle = trimmedQuery.slice(0, 50).replace(/^["']|["']$/g, "").trim();
      conversation = await prisma.tutorConversation.create({
        data: {
          userId: user.id,
          title: autoTitle.charAt(0).toUpperCase() + autoTitle.slice(1) || "New Conversation",
          subjectId: subjectId || null,
        },
        select: { id: true, title: true },
      });
    }

    // 2. Persist student user message
    await prisma.tutorMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: trimmedQuery,
      },
    });

    // 3. Auto-title conversation if it was "New Conversation"
    if (conversation.title === "New Conversation") {
      const cleanTitle = trimmedQuery.slice(0, 50).replace(/^["']|["']$/g, "").trim();
      const updatedTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
      await prisma.tutorConversation.update({
        where: { id: conversation.id },
        data: { title: updatedTitle || "Study Session" },
      });
    }

    // 4. Retrieve persistent prior conversation messages for rich multi-turn context
    const priorDbMessages = await prisma.tutorMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: "asc" },
      take: 8, // last 8 message turns
    });

    const fullHistory: { role: "user" | "assistant"; content: string }[] =
      priorDbMessages.length > 0
        ? priorDbMessages.map((m) => ({
            role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
            content: m.content,
          }))
        : Array.isArray(chatHistory)
        ? chatHistory
        : [];

    // 5. Retrieve uploaded study materials for this subject / topic
    const materials = await prisma.studyMaterial.findMany({
      where: {
        userId: user.id,
        ...(subjectId ? { subjectId } : {}),
      },
      take: 4,
    });

    const materialSnippets = materials.map((m) => {
      return `File: ${m.filename}\nSummary: ${m.summary || "No summary"}\nContent: ${m.extractedText.slice(0, 1500)}`;
    });

    // 6. Generate AI Tutor explanation (grounded in notes + conversation history)
    const response = await explainConcept({
      query: trimmedQuery,
      topic: topic || "Course Concept",
      materialSnippets,
      chatHistory: fullHistory,
    });

    // 7. Persist AI assistant response
    await prisma.tutorMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: response.answer,
        isGroundedInMaterial: response.isGroundedInMaterial,
        citedSources: response.citedSources ? JSON.stringify(response.citedSources) : null,
        keyTakeaways: response.keyTakeaways ? JSON.stringify(response.keyTakeaways) : null,
        followUpQuestions: response.followUpQuestions ? JSON.stringify(response.followUpQuestions) : null,
      },
    });

    // 8. Update conversation updatedAt timestamp
    await prisma.tutorConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({
      success: true,
      conversationId: conversation.id,
      answer: response.answer,
      isGroundedInMaterial: response.isGroundedInMaterial,
      citedSources: response.citedSources,
      keyTakeaways: response.keyTakeaways,
      followUpQuestions: response.followUpQuestions,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Tutor query failed";
    console.error("Tutor error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
