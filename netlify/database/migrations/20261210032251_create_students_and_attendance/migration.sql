CREATE TABLE "attendance_records" (
	"student_id" text,
	"date" date,
	"status" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_records_pkey" PRIMARY KEY("student_id","date")
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"section" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "attendance_records_date_idx" ON "attendance_records" ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "students_id_lower_idx" ON "students" (lower("id"));--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;