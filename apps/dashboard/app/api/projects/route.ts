import type { SqliteDatabase } from "@factory/database";
import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const summarize = (project: ReturnType<SqliteDatabase["getProject"]>) => ({
  id: project.id,
  title: project.title ?? "Untitled documentary",
  status: project.status,
  createdAt: project.createdAt
});

export async function GET() {
  try {
    return Response.json(dashboardContext().database.listProjects().map(summarize));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { title?: unknown };
    if (body.title !== undefined && (typeof body.title !== "string" || body.title.trim().length > 160)) {
      throw new FactoryError("INVALID_PROJECT_TITLE", "Title must be a string of at most 160 characters.");
    }
    const { database, channelId } = dashboardContext();
    const title = typeof body.title === "string" && body.title.trim() ? body.title.trim() : undefined;
    return Response.json(summarize(database.createProject({ channelId, ...(title ? { title } : {}) })), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
