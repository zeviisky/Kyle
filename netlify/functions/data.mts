import type { Config } from "@netlify/functions";
import { asc } from "drizzle-orm";
import { db } from "../../db/index.js";
import { students, attendanceRecords } from "../../db/schema.js";

// Returns every student and attendance record in the shape the dashboard uses:
// { students: [{ id, name, section }], records: { "YYYY-MM-DD": { [studentId]: status } } }
export default async () => {
  const [studentRows, recordRows] = await Promise.all([
    db
      .select({ id: students.id, name: students.name, section: students.section })
      .from(students)
      .orderBy(asc(students.createdAt), asc(students.id)),
    db
      .select({
        studentId: attendanceRecords.studentId,
        date: attendanceRecords.date,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords),
  ]);

  const records: Record<string, Record<string, string>> = {};
  for (const r of recordRows) {
    (records[r.date] ||= {})[r.studentId] = r.status;
  }

  return Response.json(
    { students: studentRows, records },
    { headers: { "Cache-Control": "no-store" } },
  );
};

export const config: Config = {
  path: "/api/data",
  method: "GET",
};
