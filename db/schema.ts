import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  date,
  timestamp,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const students = pgTable(
  "students",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    section: text().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    // Student IDs are unique regardless of letter case.
    uniqueIndex("students_id_lower_idx").on(sql`lower(${t.id})`),
  ],
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade", onUpdate: "cascade" }),
    date: date({ mode: "string" }).notNull(),
    status: text().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.studentId, t.date] }),
    index("attendance_records_date_idx").on(t.date),
  ],
);
