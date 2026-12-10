import type { Config } from "@netlify/functions";
import { inArray } from "drizzle-orm";
import { db } from "../../db/index.js";
import { attendanceRecords, students } from "../../db/schema.js";
import { cleanText, isDate, isStatus, jsonError } from "../../db/validate.js";

// One-time import of data that older versions of the app kept in the browser.
// Existing database rows always win; only missing students and records are added.
export default async (req: Request) => {
  let body: { students?: unknown; records?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid request body.", 400);
  }

  const incomingStudents = (Array.isArray(body.students) ? body.students : [])
    .map((s: Record<string, unknown>) => ({
      id: cleanText(s?.id, 64),
      name: cleanText(s?.name),
      section: cleanText(s?.section, 100),
    }))
    .filter((s) => s.id && s.name && s.section)
    .slice(0, 5000);

  let addedStudents = 0;
  if (incomingStudents.length) {
    const inserted = await db
      .insert(students)
      .values(incomingStudents)
      .onConflictDoNothing()
      .returning({ id: students.id });
    addedStudents = inserted.length;
  }

  const rawRecords =
    body.records && typeof body.records === "object" ? (body.records as Record<string, unknown>) : {};

  const candidate: { studentId: string; date: string; status: string }[] = [];
  for (const [date, day] of Object.entries(rawRecords)) {
    if (!isDate(date) || !day || typeof day !== "object") continue;
    for (const [studentId, status] of Object.entries(day as Record<string, unknown>)) {
      if (studentId && isStatus(status)) candidate.push({ studentId, date, status });
    }
  }

  let addedRecords = 0;
  if (candidate.length) {
    const ids = [...new Set(candidate.map((r) => r.studentId))];
    const known = new Set(
      (await db.select({ id: students.id }).from(students).where(inArray(students.id, ids))).map(
        (s) => s.id,
      ),
    );
    const valid = candidate.filter((r) => known.has(r.studentId));

    for (let i = 0; i < valid.length; i += 1000) {
      const inserted = await db
        .insert(attendanceRecords)
        .values(valid.slice(i, i + 1000))
        .onConflictDoNothing()
        .returning({ studentId: attendanceRecords.studentId });
      addedRecords += inserted.length;
    }
  }

  return Response.json({ addedStudents, addedRecords });
};

export const config: Config = {
  path: "/api/import",
  method: "POST",
};
