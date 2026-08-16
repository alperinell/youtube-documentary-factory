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
  if (!match) throw new FactoryError("INVALID_AUDIO_RANGE", "The requested audio byte range is invalid.");
  const start = match[1] === "" ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = match[2] === "" ? size - 1 : Number(match[2]);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= size) {
    throw new FactoryError("INVALID_AUDIO_RANGE", "The requested audio byte range is outside the narration track.");
  }
  return { start, end: Math.min(end, size - 1) };
}

function scopedAudioPath(projectId: string, persistedPath: string, voiceoverCacheDirectory: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) throw new FactoryError("INVALID_PROJECT_ID", "The project identifier is invalid.");
  const cacheDirectory = resolve(voiceoverCacheDirectory);
  const pathname = resolve(persistedPath);
  const localPath = relative(cacheDirectory, pathname);
  if (isAbsolute(localPath) || localPath.split(sep).includes("..") || localPath !== `${projectId}${sep}narration.wav`) {
    throw new FactoryError("INVALID_AUDIO_PATH", "The narration track is outside the project voiceover cache.");
  }
  return pathname;
}

export async function GET(request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const { database, voiceover, voiceoverCacheDirectory } = dashboardContext();
    database.getProject(projectId);
    const snapshot = voiceover.getVoiceoverSnapshot(projectId);
    const persistedPath = snapshot.track?.finalAudioPath;
    if (!persistedPath) throw new FactoryError("VOICEOVER_AUDIO_NOT_READY", "A final narration track is not available yet.");
    const pathname = scopedAudioPath(projectId, persistedPath, voiceoverCacheDirectory);
    if (!existsSync(pathname)) throw new FactoryError("VOICEOVER_AUDIO_NOT_READY", "The saved narration track is not available on disk.");
    const size = statSync(pathname).size;
    if (size <= 0) throw new FactoryError("VOICEOVER_AUDIO_NOT_READY", "The saved narration track is empty.");
    const { start, end } = parseRange(request.headers.get("range"), size);
    const handle = await open(pathname, "r");
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          const buffer = Buffer.alloc(end - start + 1);
          await handle.read(buffer, 0, buffer.length, start);
          controller.enqueue(buffer);
          controller.close();
        } catch (error) {
          controller.error(error);
        } finally {
          await handle.close();
        }
      }
    });
    const partial = Boolean(request.headers.get("range"));
    return new Response(stream, {
      status: partial ? 206 : 200,
      headers: {
        "accept-ranges": "bytes",
        "content-length": String(end - start + 1),
        ...(partial ? { "content-range": `bytes ${start}-${end}/${size}` } : {}),
        "content-type": "audio/wav",
        "cache-control": "no-store"
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}
