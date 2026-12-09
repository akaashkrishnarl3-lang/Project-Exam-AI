import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveAcademicHierarchyIds } from "@/lib/hierarchy";

interface ConfirmTopicPayload {
  name: string;
  description?: string | null;
  subtopics?: string[];
  order?: number;
  sourcePage?: number | null;
  confidence?: number;
  needsVerification?: boolean;
  sourceRef?: { pageNumber?: number | null } | null;
}

interface ConfirmUnitPayload {
  name: string;
  type?: string;
  unitNumber?: number | null;
  sourcePage?: number | null;
  order?: number;
  sourceRef?: { pageNumber?: number | null } | null;
  topics: (string | ConfirmTopicPayload)[];
}

interface ConfirmSubjectPayload {
  name: string;
  code?: string | null;
  courseType?: string | null;
  programme?: string | null;
  department?: string | null;
  degree?: string | null;
  semester?: string | null;
  academicYear?: string | null;
  credits?: number | null;
  duration?: string | null;
  description?: string | null;
  objectives?: string[];
  outcomes?: string[];
  prerequisites?: string[];
  examInfo?: unknown;
  references?: string[];
  practicalInfo?: string | null;
  academicNotes?: string | null;
  institution?: {
    universityName?: string | null;
    collegeName?: string | null;
    institutionName?: string | null;
    regulation?: string | null;
  } | null;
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
    const documentId: string | null =
      typeof body.documentId === "string" && body.documentId.trim()
        ? body.documentId.trim()
        : null;

    let subjectsToSave: ConfirmSubjectPayload[] = [];

    if (Array.isArray(body.subjects) && body.subjects.length > 0) {
      subjectsToSave = body.subjects;
    } else if (body.units && Array.isArray(body.units) && body.units.length > 0) {
      subjectsToSave = [
        {
          name: body.subjectName || "New Subject",
          code: body.code || null,
          semester: body.semester || null,
          credits: body.credits ?? null,
          description: body.description || null,
          examDate: body.examDate || null,
          existingSubjectId: body.subjectId || null,
          updateMode: body.updateMode || (body.subjectId ? "append" : "create_new"),
          units: body.units,
        },
      ];
    } else {
      return NextResponse.json(
        { error: "Academic structure must contain at least one subject." },
        { status: 400 }
      );
    }

    let ownedDocumentId: string | null = null;
    if (documentId) {
      const doc = await prisma.academicDocument.findFirst({
        where: { id: documentId, userId: user.id },
        select: { id: true },
      });
      if (!doc) {
        return NextResponse.json(
          { error: "Referenced academic document was not found or access denied." },
          { status: 403 }
        );
      }
      ownedDocumentId = doc.id;
    }

    const savedResults = await prisma.$transaction(async (tx) => {
      const results: { id: string; name: string; unitsCount: number; isUpdate: boolean }[] = [];

      for (const sub of subjectsToSave) {
        const subjectName = sub.name?.trim();
        if (!subjectName) continue;

        const unitsList =
          sub.sections && sub.sections.length > 0 ? sub.sections : sub.units || [];

        const cleanCode = sub.code?.trim() || null;
        const cleanCredits =
          typeof sub.credits === "number" && !isNaN(sub.credits) ? sub.credits : null;

        // Resolve normalized Programme -> Department -> Semester FKs
        const hierarchyIds = await resolveAcademicHierarchyIds(tx, {
          userId: user.id,
          programme: sub.programme,
          degree: sub.degree,
          universityName: sub.institution?.universityName,
          institutionName: sub.institution?.institutionName || sub.institution?.collegeName,
          academicYear: sub.academicYear,
          regulation: sub.institution?.regulation,
          department: sub.department,
          semester: sub.semester,
        });

        const metadataParts: string[] = [];
        if (cleanCode) metadataParts.push(`Code: ${cleanCode}`);
        if (sub.programme) metadataParts.push(`Programme: ${sub.programme}`);
        if (sub.department) metadataParts.push(`Department: ${sub.department}`);
        if (sub.degree) metadataParts.push(`Degree: ${sub.degree}`);
        if (sub.semester) metadataParts.push(`Semester: ${sub.semester}`);
        if (sub.academicYear) metadataParts.push(`Academic Year: ${sub.academicYear}`);
        if (cleanCredits !== null) metadataParts.push(`Credits: ${cleanCredits}`);

        let fullDescription = sub.description?.trim() || "";
        if (metadataParts.length > 0) {
          const metaStr = metadataParts.join(" | ");
          if (!fullDescription.includes(metaStr)) {
            fullDescription = fullDescription ? `${metaStr}\n${fullDescription}` : metaStr;
          }
        }

        let targetSubject = null;
        if (sub.existingSubjectId) {
          targetSubject = await tx.subject.findFirst({
            where: { id: sub.existingSubjectId, userId: user.id },
          });
        } else if (sub.updateMode !== "create_new") {
          const candidates = await tx.subject.findMany({
            where: { userId: user.id },
          });
          targetSubject =
            candidates.find(
              (c) =>
                c.name.trim().toLowerCase() === subjectName.toLowerCase() ||
                (cleanCode && c.code && c.code.trim().toLowerCase() === cleanCode.toLowerCase())
            ) || null;
        }

        const structuredFields = {
          programmeId: hierarchyIds.programmeId,
          departmentId: hierarchyIds.departmentId,
          semesterId: hierarchyIds.semesterId,
          code: cleanCode,
          courseType: sub.courseType?.trim() || null,
          programme: sub.programme?.trim() || null,
          department: sub.department?.trim() || null,
          degree: sub.degree?.trim() || null,
          semester: sub.semester?.trim() || null,
          academicYear: sub.academicYear?.trim() || null,
          credits: cleanCredits,
          duration: sub.duration?.trim() || null,
          objectivesJson:
            sub.objectives && sub.objectives.length > 0
              ? JSON.stringify(sub.objectives)
              : null,
          outcomesJson:
            sub.outcomes && sub.outcomes.length > 0
              ? JSON.stringify(sub.outcomes)
              : null,
          prerequisitesJson:
            sub.prerequisites && sub.prerequisites.length > 0
              ? JSON.stringify(sub.prerequisites)
              : null,
          examInfoJson: sub.examInfo ? JSON.stringify(sub.examInfo) : null,
          referencesJson:
            sub.references && sub.references.length > 0
              ? JSON.stringify(sub.references)
              : null,
          practicalInfo: sub.practicalInfo?.trim() || null,
          academicNotes: sub.academicNotes?.trim() || null,
          institutionJson: sub.institution ? JSON.stringify(sub.institution) : null,
        };

        const isUpdate = Boolean(targetSubject && sub.updateMode !== "create_new");
        let savedSubjectId: string;
        let savedSubjectName: string;

        const createUnitWithChildren = async (u: ConfirmUnitPayload, orderVal: number) => {
          const uSourcePage = u.sourcePage ?? u.sourceRef?.pageNumber ?? null;
          const createdUnit = await tx.unit.create({
            data: {
              subjectId: savedSubjectId,
              name: u.name.trim() || `Section ${orderVal}`,
              unitNumber: u.unitNumber ?? orderVal,
              sourcePage: uSourcePage,
              sectionType: u.type || "unit",
              sourceRefJson: u.sourceRef ? JSON.stringify(u.sourceRef) : null,
              order: orderVal,
            },
          });

          if (Array.isArray(u.topics)) {
            for (let tIdx = 0; tIdx < u.topics.length; tIdx++) {
              const t = u.topics[tIdx];
              const tName = typeof t === "string" ? t.trim() : t.name.trim();
              if (!tName) continue;

              const subtopics =
                typeof t === "object" && Array.isArray(t.subtopics)
                  ? t.subtopics.map((x) => x.trim()).filter(Boolean)
                  : [];
              const tSourcePage =
                typeof t === "object"
                  ? t.sourcePage ?? t.sourceRef?.pageNumber ?? uSourcePage
                  : uSourcePage;
              let tDesc = typeof t === "object" ? t.description || null : null;
              if (subtopics.length > 0 && (!tDesc || !tDesc.includes("Subtopics:"))) {
                const subStr = `Subtopics: ${subtopics.join(", ")}`;
                tDesc = tDesc ? `${tDesc} (${subStr})` : subStr;
              }

              await tx.topic.create({
                data: {
                  unitId: createdUnit.id,
                  name: tName,
                  description: tDesc,
                  sourcePage: tSourcePage,
                  subtopicsJson: subtopics.length > 0 ? JSON.stringify(subtopics) : null,
                  sourceRefJson:
                    typeof t === "object" && t.sourceRef ? JSON.stringify(t.sourceRef) : null,
                  confidence:
                    typeof t === "object" && typeof t.confidence === "number"
                      ? t.confidence
                      : null,
                  needsVerification:
                    typeof t === "object" ? Boolean(t.needsVerification) : false,
                  order: tIdx + 1,
                  subtopics: {
                    create: subtopics.map((stName, stIdx) => ({
                      name: stName,
                      sourcePage: tSourcePage,
                      order: stIdx + 1,
                    })),
                  },
                },
              });
            }
          }
        };

        if (isUpdate && targetSubject) {
          if (sub.updateMode === "replace") {
            await tx.unit.deleteMany({
              where: { subjectId: targetSubject.id },
            });
          }

          const updatedSub = await tx.subject.update({
            where: { id: targetSubject.id },
            data: {
              name: subjectName,
              description: fullDescription || targetSubject.description,
              examDate: sub.examDate ? new Date(sub.examDate) : targetSubject.examDate,
              programmeId: structuredFields.programmeId ?? targetSubject.programmeId,
              departmentId: structuredFields.departmentId ?? targetSubject.departmentId,
              semesterId: structuredFields.semesterId ?? targetSubject.semesterId,
              code: structuredFields.code ?? targetSubject.code,
              courseType: structuredFields.courseType ?? targetSubject.courseType,
              programme: structuredFields.programme ?? targetSubject.programme,
              department: structuredFields.department ?? targetSubject.department,
              degree: structuredFields.degree ?? targetSubject.degree,
              semester: structuredFields.semester ?? targetSubject.semester,
              academicYear: structuredFields.academicYear ?? targetSubject.academicYear,
              credits: structuredFields.credits ?? targetSubject.credits,
              duration: structuredFields.duration ?? targetSubject.duration,
              objectivesJson: structuredFields.objectivesJson ?? targetSubject.objectivesJson,
              outcomesJson: structuredFields.outcomesJson ?? targetSubject.outcomesJson,
              prerequisitesJson:
                structuredFields.prerequisitesJson ?? targetSubject.prerequisitesJson,
              examInfoJson: structuredFields.examInfoJson ?? targetSubject.examInfoJson,
              referencesJson: structuredFields.referencesJson ?? targetSubject.referencesJson,
              practicalInfo: structuredFields.practicalInfo ?? targetSubject.practicalInfo,
              academicNotes: structuredFields.academicNotes ?? targetSubject.academicNotes,
              institutionJson: structuredFields.institutionJson ?? targetSubject.institutionJson,
            },
          });

          savedSubjectId = updatedSub.id;
          savedSubjectName = updatedSub.name;

          const baseOrder =
            sub.updateMode === "append"
              ? await tx.unit.count({ where: { subjectId: targetSubject.id } })
              : 0;

          for (let uIdx = 0; uIdx < unitsList.length; uIdx++) {
            const u = unitsList[uIdx];
            await createUnitWithChildren(u, baseOrder + (u.order || uIdx + 1));
          }
        } else {
          const newSubject = await tx.subject.create({
            data: {
              userId: user.id,
              name: subjectName,
              description: fullDescription || null,
              examDate: sub.examDate ? new Date(sub.examDate) : null,
              ...structuredFields,
            },
          });

          savedSubjectId = newSubject.id;
          savedSubjectName = newSubject.name;

          for (let uIdx = 0; uIdx < unitsList.length; uIdx++) {
            const u = unitsList[uIdx];
            await createUnitWithChildren(u, u.order || uIdx + 1);
          }
        }

        if (ownedDocumentId) {
          await tx.academicDocumentSubject.upsert({
            where: {
              documentId_subjectId: {
                documentId: ownedDocumentId,
                subjectId: savedSubjectId,
              },
            },
            update: {},
            create: {
              documentId: ownedDocumentId,
              subjectId: savedSubjectId,
            },
          });
        }

        results.push({
          id: savedSubjectId,
          name: savedSubjectName,
          unitsCount: unitsList.length,
          isUpdate,
        });
      }

      if (ownedDocumentId && results.length > 0) {
        await tx.academicDocument.update({
          where: { id: ownedDocumentId },
          data: {
            processingStage: "confirmed",
            processingStatus: "confirmed",
            structuredJson: JSON.stringify(body.subjects || subjectsToSave),
          },
        });
      }

      return results;
    });

    if (savedResults.length === 0) {
      return NextResponse.json(
        { error: "No valid subjects could be saved from the confirmed academic structure." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Saved ${savedResults.length} subject(s) to Academic Structure & Syllabus.`,
      savedCount: savedResults.length,
      subjects: savedResults,
      subjectId: savedResults[0].id,
      documentId: ownedDocumentId,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Confirmation failed";
    console.error("Syllabus confirm error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
