import { existsSync, statSync } from "node:fs";
import { open } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ projectId: string }> };

function parseRange(range: string | null, size: number) {
  if (!range) return { start: 0, end: size - 1 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) throw new FactoryError("INVALID_VIDEO_RANGE", "The requested video byte range is invalid.");
  const start = match[1] === "" ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = match[2] === "" ? size - 1 : Number(match[2]);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= size) throw new FactoryError("INVALID_VIDEO_RANGE", "The requested video byte range is outside the rendered output.");
  return { start, end: Math.min(end, size - 1) };
}

function scopedVideoPath(projectId: string, persistedPath: string, renderCacheDirectory: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) throw new FactoryError("INVALID_PROJECT_ID", "The project identifier is invalid.");
  const localPath = relative(resolve(renderCacheDirectory), resolve(persistedPath));
  if (isAbsolute(localPath) || localPath.split(sep).includes("..") || ![`${projectId}${sep}final-video.mp4`, `${projectId}${sep}final-video-v2.mp4`, `${projectId}${sep}final-video-v3.mp4`].includes(localPath)) throw new FactoryError("INVALID_VIDEO_PATH", "The rendered output is outside the project render cache.");
  return resolve(persistedPath);
}

export async function GET(request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const { database, renderer, renderCacheDirectory } = dashboardContext();
    database.getProject(projectId);
    const persistedPath = renderer.getRenderSnapshot(projectId).render?.finalVideoPath;
    if (!persistedPath) throw new FactoryError("RENDER_VIDEO_NOT_READY", "A final video is not available yet.");
    const pathname = scopedVideoPath(projectId, persistedPath, renderCacheDirectory);
    if (!existsSync(pathname) || statSync(pathname).size <= 0) throw new FactoryError("RENDER_VIDEO_NOT_READY", "The saved final video is not available on disk.");
    const size = statSync(pathname).size;
    const { start, end } = parseRange(request.headers.get("range"), size);
    const handle = await open(pathname, "r");
    const stream = new ReadableStream<Uint8Array>({ async start(controller) { try { const buffer = Buffer.alloc(end - start + 1); await handle.read(buffer, 0, buffer.length, start); controller.enqueue(buffer); controller.close(); } catch (error) { controller.error(error); } finally { await handle.close(); } } });
    const partial = Boolean(request.headers.get("range"));
    return new Response(stream, { status: partial ? 206 : 200, headers: { "accept-ranges": "bytes", "content-length": String(end - start + 1), ...(partial ? { "content-range": `bytes ${start}-${end}/${size}` } : {}), "content-type": "video/mp4", "cache-control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
