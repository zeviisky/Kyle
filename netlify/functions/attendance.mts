import type { Config } from "@netlify/functions";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { attendanceRecords, students } from "../../db/schema.js";
import { cleanText, isDate, isStatus, jsonError } from "../../db/validate.js";

// Sets or clears one student's attendance status for a given date.
// Body: { studentId, date: "YYYY-MM-DD", status: "Present" | "Absent" | "Late" | null }
export default async (req: Request) => {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid request body.", 400);
  }

  const studentId = cleanText(body.studentId, 64);
  const { date, status } = body;

  if (!studentId) return jsonError("Missing student ID.", 400);
  if (!isDate(date)) return jsonError("Invalid date.", 400);

  if (status === null || status === "") {
    await db
      .delete(attendanceRecords)
      .where(and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.date, date)));
    return new Response(null, { status: 204 });
  }

  if (!isStatus(status)) return jsonError("Invalid attendance status.", 400);

  const [student] = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, studentId));
  if (!student) return jsonError("Student not found.", 404);

  await db
    .insert(attendanceRecords)
    .values({ studentId, date, status })
    .onConflictDoUpdate({
      target: [attendanceRecords.studentId, attendanceRecords.date],
      set: { status, updatedAt: sql`now()` },
    });

  return Response.json({ studentId, date, status });
};

export const config: Config = {
  path: "/api/attendance",
  method: "PUT",
};
