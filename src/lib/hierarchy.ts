import type { Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

function extractNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const digit = raw.match(/\d+/);
  if (digit) return parseInt(digit[0], 10);
  const roman: Record<string, number> = {
    I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10,
  };
  const upper = raw.replace(/^semester\s*/i, "").trim().toUpperCase();
  return roman[upper] ?? null;
}

/**
 * Find or create normalized Programme -> Department -> Semester hierarchy records
 * for the authenticated student without creating duplicates.
 */
export async function resolveAcademicHierarchyIds(
  db: DbClient,
  params: {
    userId: string;
    programme?: string | null;
    degree?: string | null;
    universityName?: string | null;
    institutionName?: string | null;
    academicYear?: string | null;
    regulation?: string | null;
    department?: string | null;
    semester?: string | null;
  }
): Promise<{
  programmeId: string | null;
  departmentId: string | null;
  semesterId: string | null;
}> {
  const { userId } = params;
  let programmeId: string | null = null;
  let departmentId: string | null = null;
  let semesterId: string | null = null;

  const progName = params.programme?.trim();
  if (progName) {
    const existingProgs = await db.programme.findMany({ where: { userId } });
    let prog = existingProgs.find(
      (p) => p.name.trim().toLowerCase() === progName.toLowerCase()
    );
    if (!prog) {
      prog = await db.programme.create({
        data: {
          userId,
          name: progName,
          degree: params.degree?.trim() || null,
          universityName: params.universityName?.trim() || null,
          institutionName: params.institutionName?.trim() || null,
          academicYear: params.academicYear?.trim() || null,
          regulation: params.regulation?.trim() || null,
        },
      });
    }
    programmeId = prog.id;
  }

  const deptName = params.department?.trim();
  if (deptName) {
    const existingDepts = await db.department.findMany({ where: { userId } });
    let dept = existingDepts.find(
      (d) =>
        d.name.trim().toLowerCase() === deptName.toLowerCase() &&
        (!programmeId || !d.programmeId || d.programmeId === programmeId)
    );
    if (!dept) {
      dept = await db.department.create({
        data: {
          userId,
          programmeId,
          name: deptName,
        },
      });
    } else if (programmeId && !dept.programmeId) {
      dept = await db.department.update({
        where: { id: dept.id },
        data: { programmeId },
      });
    }
    departmentId = dept.id;
  }

  const semName = params.semester?.trim();
  if (semName) {
    const existingSems = await db.semester.findMany({ where: { userId } });
    let sem = existingSems.find(
      (s) =>
        s.name.trim().toLowerCase() === semName.toLowerCase() &&
        (!departmentId || !s.departmentId || s.departmentId === departmentId)
    );
    if (!sem) {
      sem = await db.semester.create({
        data: {
          userId,
          departmentId,
          name: semName,
          number: extractNumber(semName),
          academicYear: params.academicYear?.trim() || null,
        },
      });
    } else if (departmentId && !sem.departmentId) {
      sem = await db.semester.update({
        where: { id: sem.id },
        data: { departmentId },
      });
    }
    semesterId = sem.id;
  }

  return { programmeId, departmentId, semesterId };
}
