import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { students } from "../../db/schema.js";
import { cleanText, jsonError } from "../../db/validate.js";

export default async (req: Request) => {
  if (req.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const id = cleanText(body.id, 64);
    const name = cleanText(body.name);
    const section = cleanText(body.section, 100);

    if (!id || !name || !section) {
      return jsonError("Student ID, name and section are required.", 400);
    }

    const [created] = await db
      .insert(students)
      .values({ id, name, section })
      .onConflictDoNothing()
      .returning({ id: students.id, name: students.name, section: students.section });

    if (!created) {
      return jsonError("That student ID is already registered.", 409);
    }

    return Response.json(created, { status: 201 });
  }

  if (req.method === "DELETE") {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return jsonError("Missing student ID.", 400);

    // Attendance records are removed automatically by the cascading foreign key.
    const deleted = await db
      .delete(students)
      .where(eq(students.id, id))
      .returning({ id: students.id });

    if (!deleted.length) return jsonError("Student not found.", 404);

    return new Response(null, { status: 204 });
  }

  return jsonError("Method not allowed", 405);
};

export const config: Config = {
  path: "/api/students",
  method: ["POST", "DELETE"],
};
