import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveAcademicHierarchyIds } from "@/lib/hierarchy";

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const subjects = await prisma.subject.findMany({
    where: { userId: user.id },
    include: {
      programmeRef: { select: { id: true, name: true, degree: true, universityName: true } },
      departmentRef: { select: { id: true, name: true } },
      semesterRef: { select: { id: true, name: true, number: true } },
      units: {
        include: {
          topics: {
            include: {
              subtopics: {
                orderBy: { order: "asc" },
              },
            },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
      materials: {
        select: { id: true, filename: true },
      },
      quizzes: {
        select: { id: true },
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
    },
    orderBy: { createdAt: "desc" },
  });

  const formatted = subjects.map((sub) => {
    const totalTopics = sub.units.reduce((acc, u) => acc + u.topics.length, 0);
    const daysRemaining = sub.examDate
      ? Math.max(
          0,
          Math.ceil((new Date(sub.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        )
      : null;

    const unitsWithParsed = sub.units.map((u) => ({
      id: u.id,
      subjectId: u.subjectId,
      name: u.name,
      unitNumber: u.unitNumber,
      sourcePage: u.sourcePage,
      sectionType: u.sectionType,
      order: u.order,
      sourceRef: safeParseJson<Record<string, unknown> | null>(u.sourceRefJson, null),
      topics: u.topics.map((t) => {
        const normalizedSubtopics =
          t.subtopics && t.subtopics.length > 0
            ? t.subtopics.map((st) => st.name)
            : safeParseJson<string[]>(t.subtopicsJson, []);

        return {
          id: t.id,
          unitId: t.unitId,
          name: t.name,
          description: t.description,
          sourcePage: t.sourcePage,
          subtopics: normalizedSubtopics,
          subtopicRecords: t.subtopics,
          sourceRef: safeParseJson<Record<string, unknown> | null>(t.sourceRefJson, null),
          confidence: t.confidence,
          needsVerification: t.needsVerification,
          order: t.order,
        };
      }),
    }));

    return {
      id: sub.id,
      name: sub.name,
      code: sub.code,
      courseType: sub.courseType,
      programmeId: sub.programmeId,
      departmentId: sub.departmentId,
      semesterId: sub.semesterId,
      programme: sub.programmeRef?.name || sub.programme,
      department: sub.departmentRef?.name || sub.department,
      degree: sub.degree || sub.programmeRef?.degree || null,
      semester: sub.semesterRef?.name || sub.semester,
      academicYear: sub.academicYear,
      credits: sub.credits,
      duration: sub.duration,
      description: sub.description,
      objectives: safeParseJson<string[]>(sub.objectivesJson, []),
      outcomes: safeParseJson<string[]>(sub.outcomesJson, []),
      prerequisites: safeParseJson<string[]>(sub.prerequisitesJson, []),
      examInfo: safeParseJson<Record<string, unknown> | null>(sub.examInfoJson, null),
      references: safeParseJson<string[]>(sub.referencesJson, []),
      practicalInfo: sub.practicalInfo,
      academicNotes: sub.academicNotes,
      institution: safeParseJson<Record<string, unknown> | null>(sub.institutionJson, null),
      examDate: sub.examDate,
      daysRemaining,
      dailyStudyMinutes: sub.dailyStudyMinutes,
      targetScore: sub.targetScore,
      unitsCount: sub.units.length,
      topicsCount: totalTopics,
      materialsCount: sub.materials.length,
      quizzesCount: sub.quizzes.length,
      linkedDocuments: sub.documents.map((d) => d.document),
      units: unitsWithParsed,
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
    const {
      name,
      code,
      courseType,
      programme,
      department,
      degree,
      semester,
      academicYear,
      credits,
      duration,
      description,
      objectives,
      outcomes,
      prerequisites,
      examDate,
      dailyStudyMinutes,
      targetScore,
      units,
    } = body;

    if (!name || String(name).trim().length === 0) {
      return NextResponse.json({ error: "Subject name is required." }, { status: 400 });
    }

    const cleanName = String(name).trim();
    const parsedCredits =
      credits !== undefined && credits !== null && credits !== ""
        ? Number(credits)
        : null;

    const subject = await prisma.$transaction(async (tx) => {
      const hierarchyIds = await resolveAcademicHierarchyIds(tx, {
        userId: user.id,
        programme: programme ? String(programme) : null,
        degree: degree ? String(degree) : null,
        academicYear: academicYear ? String(academicYear) : null,
        department: department ? String(department) : null,
        semester: semester ? String(semester) : null,
      });

      return tx.subject.create({
        data: {
          userId: user.id,
          programmeId: hierarchyIds.programmeId,
          departmentId: hierarchyIds.departmentId,
          semesterId: hierarchyIds.semesterId,
          name: cleanName,
          code: code ? String(code).trim() : null,
          courseType: courseType ? String(courseType).trim() : null,
          programme: programme ? String(programme).trim() : null,
          department: department ? String(department).trim() : null,
          degree: degree ? String(degree).trim() : null,
          semester: semester ? String(semester).trim() : null,
          academicYear: academicYear ? String(academicYear).trim() : null,
          credits: parsedCredits !== null && !isNaN(parsedCredits) ? parsedCredits : null,
          duration: duration ? String(duration).trim() : null,
          description: description ? String(description).trim() : null,
          objectivesJson:
            Array.isArray(objectives) && objectives.length > 0
              ? JSON.stringify(objectives)
              : null,
          outcomesJson:
            Array.isArray(outcomes) && outcomes.length > 0
              ? JSON.stringify(outcomes)
              : null,
          prerequisitesJson:
            Array.isArray(prerequisites) && prerequisites.length > 0
              ? JSON.stringify(prerequisites)
              : null,
          examDate: examDate ? new Date(examDate) : null,
          dailyStudyMinutes: dailyStudyMinutes ? parseInt(String(dailyStudyMinutes)) || 60 : 60,
          targetScore: targetScore ? parseInt(String(targetScore)) || 85 : 85,
          units: {
            create:
              Array.isArray(units) && units.length > 0
                ? units.map(
                    (
                      u: {
                        name: string;
                        unitNumber?: number;
                        sectionType?: string;
                        order?: number;
                        topics?: { name: string; subtopics?: string[]; order?: number }[];
                      },
                      idx: number
                    ) => ({
                      name: u.name,
                      unitNumber: u.unitNumber ?? idx + 1,
                      sectionType: u.sectionType || "unit",
                      order: u.order || idx + 1,
                      topics: {
                        create: Array.isArray(u.topics)
                          ? u.topics.map((t, tIdx: number) => ({
                              name: t.name,
                              subtopicsJson:
                                Array.isArray(t.subtopics) && t.subtopics.length > 0
                                  ? JSON.stringify(t.subtopics)
                                  : null,
                              order: t.order || tIdx + 1,
                              subtopics: {
                                create: Array.isArray(t.subtopics)
                                  ? t.subtopics.map((st, stIdx) => ({
                                      name: st,
                                      order: stIdx + 1,
                                    }))
                                  : [],
                              },
                            }))
                          : [],
                      },
                    })
                  )
                : [],
          },
        },
        include: {
          units: {
            include: {
              topics: {
                include: { subtopics: true },
              },
            },
          },
        },
      });
    });

    return NextResponse.json({ success: true, subject });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create subject";
    console.error("Create subject error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
