import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQuestions } from "@/lib/ai/service";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      subjectId,
      topicId,
      unitId,
      difficulty = "medium",
      count = 5,
      questionType = "mcq",
      title,
    } = body;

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

    // Resolve topic name
    let targetTopic = "";
    let targetTopicId = topicId;

    if (topicId) {
      const topicObj = await prisma.topic.findUnique({ where: { id: topicId } });
      if (topicObj) {
        targetTopic = topicObj.name;
      }
    } else if (unitId) {
      const unitObj = subject.units.find((u) => u.id === unitId);
      if (unitObj && unitObj.topics.length > 0) {
        targetTopic = unitObj.topics[0].name;
        targetTopicId = unitObj.topics[0].id;
      }
    }

    if (!targetTopic) {
      const firstTopic = subject.units[0]?.topics[0];
      if (firstTopic) {
        targetTopic = firstTopic.name;
        targetTopicId = firstTopic.id;
      } else {
        return NextResponse.json(
          { error: "Subject must have at least one topic to generate questions." },
          { status: 400 }
        );
      }
    }

    // Fetch any uploaded study materials for this subject & topic to ground questions
    const materials = await prisma.studyMaterial.findMany({
      where: {
        userId: user.id,
        subjectId,
        ...(targetTopicId ? { topicId: targetTopicId } : {}),
      },
      take: 2,
    });

    const materialContext = materials.map((m) => m.extractedText).join("\n\n");

    // Call server-side AI service
    const generated = await generateQuestions({
      topic: targetTopic,
      subjectName: subject.name,
      materialContext,
      difficulty,
      count: Math.min(Math.max(parseInt(count) || 5, 1), 20),
      questionType,
    });

    if (!generated || generated.length === 0) {
      return NextResponse.json({ error: "Failed to generate questions. Please retry." }, { status: 500 });
    }

    // Create Quiz in database
    const quizTitle = title?.trim() || `${subject.name} – ${targetTopic} (${difficulty.toUpperCase()})`;
    const quiz = await prisma.quiz.create({
      data: {
        userId: user.id,
        subjectId: subject.id,
        title: quizTitle,
      },
    });

    // Save questions and link to quiz
    for (let i = 0; i < generated.length; i++) {
      const q = generated[i];
      const createdQ = await prisma.question.create({
        data: {
          subjectId: subject.id,
          topicId: targetTopicId,
          sourceMaterialId: materials[0]?.id || null,
          questionText: q.question,
          type: q.type,
          difficulty: q.difficulty,
          options: JSON.stringify(q.options),
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        },
      });

      await prisma.quizQuestion.create({
        data: {
          quizId: quiz.id,
          questionId: createdQ.id,
          order: i + 1,
        },
      });
    }

    return NextResponse.json({
      success: true,
      quizId: quiz.id,
      questionsCount: generated.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Quiz generation failed";
    console.error("Quiz generate error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
