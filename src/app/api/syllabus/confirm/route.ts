import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface ConfirmTopicPayload {
  name: string;
  description?: string | null;
  subtopics?: string[];
  order?: number;
}

interface ConfirmUnitPayload {
  name: string;
  type?: string;
  order?: number;
  topics: (string | ConfirmTopicPayload)[];
}

interface ConfirmSubjectPayload {
  name: string;
  code?: string | null;
  programme?: string | null;
  department?: string | null;
  degree?: string | null;
  semester?: string | null;
  academicYear?: string | null;
  credits?: number | null;
  description?: string | null;
  objectives?: string[];
  outcomes?: string[];
  prerequisites?: string[];
  examDate?: string | null;
  existingSubjectId?: string | null;
  updateMode?: "replace" | "append" | "create_new";
  sections?: ConfirmUnitPayload[];
  units?: ConfirmUnitPayload[];
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    // Standardize input into an array of subjects
    let subjectsToSave: ConfirmSubjectPayload[] = [];

    if (Array.isArray(body.subjects) && body.subjects.length > 0) {
      subjectsToSave = body.subjects;
    } else if (body.units && Array.isArray(body.units) && body.units.length > 0) {
      // Legacy single subject payload
      subjectsToSave = [
        {
          name: body.subjectName || "New Subject",
          code: body.code || null,
          semester: body.semester || null,
          credits: body.credits || null,
          description: body.description || null,
          examDate: body.examDate || null,
          existingSubjectId: body.subjectId || null,
          updateMode: body.updateMode || (body.subjectId ? "append" : "create_new"),
          units: body.units,
        },
      ];
    } else {
      return NextResponse.json({ error: "Syllabus must contain at least one subject with units." }, { status: 400 });
    }

    const savedResults: { id: string; name: string; unitsCount: number; isUpdate: boolean }[] = [];

    for (const sub of subjectsToSave) {
      const subjectName = sub.name?.trim();
      if (!subjectName) continue;

      const unitsList = (sub.sections && sub.sections.length > 0) ? sub.sections : (sub.units || []);

      // Determine subject description, appending all extracted metadata
      const metadataParts: string[] = [];
      if (sub.code) metadataParts.push(`Code: ${sub.code}`);
      if (sub.programme) metadataParts.push(`Programme: ${sub.programme}`);
      if (sub.department) metadataParts.push(`Department: ${sub.department}`);
      if (sub.degree) metadataParts.push(`Degree: ${sub.degree}`);
      if (sub.semester) metadataParts.push(`Semester: ${sub.semester}`);
      if (sub.academicYear) metadataParts.push(`Academic Year: ${sub.academicYear}`);
      if (sub.credits) metadataParts.push(`Credits: ${sub.credits}`);
      if (sub.objectives && sub.objectives.length > 0) {
        metadataParts.push(`Objectives: ${sub.objectives.join("; ")}`);
      }
      if (sub.outcomes && sub.outcomes.length > 0) {
        metadataParts.push(`Outcomes: ${sub.outcomes.join("; ")}`);
      }
      if (sub.prerequisites && sub.prerequisites.length > 0) {
        metadataParts.push(`Prerequisites: ${sub.prerequisites.join("; ")}`);
      }

      let fullDescription = sub.description?.trim() || "";
      if (metadataParts.length > 0) {
        const metaStr = metadataParts.join(" | ");
        if (!fullDescription.includes(metaStr)) {
          fullDescription = fullDescription ? `${metaStr}\n${fullDescription}` : metaStr;
        }
      }

      // Check if subject already exists for this user (either explicitly via ID or by matching name/code)
      let targetSubject = null;
      if (sub.existingSubjectId) {
        targetSubject = await prisma.subject.findFirst({
          where: { id: sub.existingSubjectId, userId: user.id },
        });
      } else if (sub.updateMode !== "create_new") {
        targetSubject = await prisma.subject.findFirst({
          where: {
            userId: user.id,
            name: { equals: subjectName },
          },
        });
      }

      const isUpdate = Boolean(targetSubject && sub.updateMode !== "create_new");

      if (isUpdate && targetSubject) {
        // Handle update
        if (sub.updateMode === "replace") {
          // Clear existing units and cascade-delete topics
          await prisma.unit.deleteMany({
            where: { subjectId: targetSubject.id },
          });
        }

        // Update subject metadata
        await prisma.subject.update({
          where: { id: targetSubject.id },
          data: {
            description: fullDescription || targetSubject.description,
            examDate: sub.examDate ? new Date(sub.examDate) : targetSubject.examDate,
          },
        });

        // Insert confirmed units and topics
        const baseOrder =
          sub.updateMode === "append"
            ? (await prisma.unit.count({ where: { subjectId: targetSubject.id } }))
            : 0;

        for (let uIdx = 0; uIdx < unitsList.length; uIdx++) {
          const u = unitsList[uIdx];
          const createdUnit = await prisma.unit.create({
            data: {
              subjectId: targetSubject.id,
              name: u.name.trim(),
              order: baseOrder + (u.order || uIdx + 1),
            },
          });

          if (Array.isArray(u.topics)) {
            for (let tIdx = 0; tIdx < u.topics.length; tIdx++) {
              const t = u.topics[tIdx];
              const tName = typeof t === "string" ? t.trim() : t.name.trim();
              let tDesc = typeof t === "object" ? t.description || null : null;
              if (typeof t === "object" && Array.isArray(t.subtopics) && t.subtopics.length > 0) {
                const subtopicStr = `Subtopics: ${t.subtopics.join(", ")}`;
                tDesc = tDesc ? `${tDesc} (${subtopicStr})` : subtopicStr;
              }

              if (tName) {
                await prisma.topic.create({
                  data: {
                    unitId: createdUnit.id,
                    name: tName,
                    description: tDesc,
                    order: tIdx + 1,
                  },
                });
              }
            }
          }
        }

        savedResults.push({
          id: targetSubject.id,
          name: targetSubject.name,
          unitsCount: unitsList.length,
          isUpdate: true,
        });
      } else {
        // Create new Subject with nested units and topics
        const newSubject = await prisma.subject.create({
          data: {
            userId: user.id,
            name: subjectName,
            description: fullDescription || "Imported syllabus via PrepAI",
            examDate: sub.examDate ? new Date(sub.examDate) : null,
            units: {
              create: unitsList.map((u, uIdx) => ({
                name: u.name.trim(),
                order: u.order || uIdx + 1,
                topics: {
                  create: Array.isArray(u.topics)
                    ? u.topics.map((t, tIdx) => {
                        const tName = typeof t === "string" ? t.trim() : t.name.trim();
                        let tDesc = typeof t === "object" ? t.description || null : null;
                        if (typeof t === "object" && Array.isArray(t.subtopics) && t.subtopics.length > 0) {
                          const subtopicStr = `Subtopics: ${t.subtopics.join(", ")}`;
                          tDesc = tDesc ? `${tDesc} (${subtopicStr})` : subtopicStr;
                        }

                        return {
                          name: tName || `Topic ${tIdx + 1}`,
                          description: tDesc,
                          order: tIdx + 1,
                        };
                      })
                    : [],
                },
              })),
            },
          },
        });

        savedResults.push({
          id: newSubject.id,
          name: newSubject.name,
          unitsCount: unitsList.length,
          isUpdate: false,
        });
      }
    }

    if (savedResults.length === 0) {
      return NextResponse.json({ error: "No subjects could be saved from the confirmed syllabus." }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: `Successfully saved ${savedResults.length} subject(s) to your syllabus database!`,
      savedCount: savedResults.length,
      subjects: savedResults,
      subjectId: savedResults[0].id,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Confirmation failed";
    console.error("Syllabus confirm error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
