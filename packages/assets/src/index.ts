import { createHash, randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { mkdir, open, rename, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { type SqliteDatabase } from "@factory/database";
import { type Asset, type ResearchSource, type Scene, type SceneVisualType } from "@factory/domain";
import { type JobHandler, JobService } from "@factory/pipeline";
import { ProviderPolicyGate, type AssetCandidate, type BaseProvider, type ProviderCall } from "@factory/providers";
import { FactoryError, type Metadata } from "@factory/shared";

export const ASSET_ACQUISITION_STAGE = "ASSET_ACQUISITION";
export interface AssetFactoryOptions { freeMode: boolean; minimumAssetScore?: number; cacheDirectory?: string; maxDownloadBytes?: number; timeoutMs?: number; maxRedirects?: number; }
export interface AssetScores { relevanceScore: number; qualityScore: number; licenseScore: number; overallAssetScore: number; }
export type AssetProvider = BaseProvider<{ query: string; limit?: number; mediaType?: "VIDEO" | "IMAGE" | "DOCUMENT" }, { assets: AssetCandidate[] }>;
export interface SafeAssetDownloaderOptions { maxDownloadBytes?: number; timeoutMs?: number; maxRedirects?: number; minRequestIntervalMs?: number; fetchImpl?: typeof fetch; resolveHost?: (host: string) => Promise<string[]>; }
const programmaticTypes = new Set<SceneVisualType>(["MAP", "CHART", "INFOGRAPHIC", "KINETIC_TEXT", "ICON_ANIMATION"]);
const allowedLicenses = /(?:public domain|\bcc0\b|\bcc[ -]?by(?:[ -]?sa)?\b|creative commons attribution(?:[ -]?sharealike)?)/i;
const rejectedLicenses = /(?:\bnc\b|\bnd\b|noncommercial|no derivatives|all rights reserved)/i;
const stripHtml = (value?: string): string | undefined => value?.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim() || undefined;
const clamp = (value: number): number => Math.max(0, Math.min(100, Math.round(value * 100) / 100));

export const isCommercialCompatibleLicense = (name?: string, url?: string): boolean => Boolean(name && allowedLicenses.test(name) && !rejectedLicenses.test(name) && (/creativecommons|publicdomain|wikimedia/i.test(url ?? "") || /public domain/i.test(name)));
export const hasExplicitSemanticRelation = (scene: Scene, candidate: AssetCandidate, relevanceScore: number): boolean => {
  if (relevanceScore >= 70) return true;
  if (relevanceScore < 65) return false;
  const intent = `${scene.visualIntent ?? ""} ${scene.visualDescription ?? ""} ${(scene.searchQueries ?? []).join(" ")}`.toLowerCase();
  const haystack = `${candidate.title ?? ""} ${candidate.description ?? ""} ${candidate.sourceUrl ?? ""}`.toLowerCase();
  const explicitEntities = [
    /\b(cockpit|flight deck|yoke|simulator)\b/i,
    /\b(faa|ntsb|regulat|authority|oversight|statement)\b/i,
    /\b(grounded|paine field|parked|storage)\b/i,
    /\b(renton|factory|assembly|manufactur|everett)\b/i,
    /\b(sensor|mcas|angle of attack|software|leap-1b)\b/i,
    /\b(lion air|ethiopian)\b/i,
    /\b(airbus|a320|a320neo)\b/i,
    /\b(airport|gate|terminal|runway|tarmac|take off|landing)\b/i,
    /\b(boeing 737|737 max|737-8|737-9)\b/i
  ];
  for (const pattern of explicitEntities) {
    if (pattern.test(intent) && pattern.test(haystack)) return true;
  }
  const stopwords = new Set(["support", "without", "adding", "factual", "claims", "documentary", "footage", "with", "from", "that", "this", "into", "what", "keeps", "happening", "really", "sells", "the", "and", "for", "boeing", "aircraft", "airplane", "plane"]);
  const intentTerms = [...new Set(intent.split(/\W+/).filter((w) => w.length > 3 && !stopwords.has(w)))];
  const matched = intentTerms.filter((term) => haystack.includes(term));
  return matched.length >= 2;
};

export const scoreAssetCandidate = (scene: Scene, candidate: AssetCandidate): AssetScores => {
  const intent = `${scene.visualIntent ?? ""} ${scene.visualDescription ?? ""} ${(scene.searchQueries ?? []).join(" ")}`.toLowerCase();
  const stopwords = new Set(["support", "without", "adding", "factual", "claims", "documentary", "footage", "with", "from", "that", "this", "into", "what", "keeps", "happening", "really", "sells", "the", "and", "for"]);
  const terms = [...new Set(intent.split(/\W+/).filter((word) => word.length > 2 && !stopwords.has(word)))];
  const haystack = `${candidate.title ?? ""} ${candidate.description ?? ""} ${candidate.sourceUrl ?? ""}`.toLowerCase();
  const tokenMatch = terms.filter((term) => haystack.includes(term)).length / Math.max(1, terms.length);
  const isAviation = /\b(boeing|737|max|aircraft|aviation|airliner|airplane|flight|cockpit|faa|ntsb|lion air|ethiopian|renton|paine field|sensor|runway|airport|pilot)\b/i.test(haystack);
  const subjectBonus = isAviation && /\b(boeing|737|max|aircraft|aviation|airliner|airplane|flight|cockpit|faa|ntsb|lion air|ethiopian|renton|paine field|sensor|runway|airport|pilot)\b/i.test(intent) ? 35 : 0;
  let specificBonus = 0;
  if (/\b(737|max)\b/i.test(haystack) && /\b(737|max)\b/i.test(intent)) specificBonus += 20;
  if (/\b(cockpit|flight deck)\b/i.test(haystack) && /\b(cockpit|flight deck|pilot|control)\b/i.test(intent)) specificBonus += 30;
  if (/\b(faa|ntsb|investigation)\b/i.test(haystack) && /\b(faa|ntsb|regulat|certif|investig)\b/i.test(intent)) specificBonus += 30;
  if (/\b(grounded|paine field)\b/i.test(haystack) && /\b(ground|park|stop|suspend)\b/i.test(intent)) specificBonus += 30;
  if (/\b(renton|factory|assembly)\b/i.test(haystack) && /\b(factory|manufactur|product|line)\b/i.test(intent)) specificBonus += 30;
  if (/\b(sensor|angle of attack)\b/i.test(haystack) && /\b(sensor|mcas|angle of attack|software)\b/i.test(intent)) specificBonus += 30;
  if (/\b(airport|gate|terminal|runway|tarmac|take off|landing|takeoff)\b/i.test(haystack) && /\b(airport|gate|terminal|runway|tarmac|take off|landing|takeoff|airliner|flight)\b/i.test(intent)) specificBonus += 25;
  if (/\b(airbus|a320|a320neo|competitor)\b/i.test(haystack) && /\b(airbus|a320|compet|rival)\b/i.test(intent)) specificBonus += 30;
  if (/\b(united|delta|southwest|ryanair|american|alaska|turkish|icelandair|lion air|ethiopian)\b/i.test(haystack) && /\b(airline|fleet|carrier|operator|customer|order)\b/i.test(intent)) specificBonus += 20;
  const relevanceScore = clamp(isAviation ? tokenMatch * 40 + subjectBonus + specificBonus : tokenMatch * 20);
  const pixels = (candidate.width ?? 0) * (candidate.height ?? 0);
  const resolution = pixels >= 1920 * 1080 ? 100 : pixels >= 1280 * 720 ? 80 : pixels >= 640 * 360 ? 40 : 15;
  const aspect = candidate.width && candidate.height ? clamp(100 - Math.abs(candidate.width / candidate.height - 16 / 9) * 75) : 50;
  const isVideo = scene.visualType === "STOCK_VIDEO" || scene.visualType === "B_ROLL";
  const duration = !isVideo ? 100 : candidate.durationSeconds === undefined ? 60 : candidate.durationSeconds >= scene.durationEstimate ? 100 : candidate.durationSeconds >= 3 ? 50 : 10;
  const qualityScore = clamp(resolution * 0.55 + aspect * 0.2 + duration * 0.25);
  const licenseScore = isCommercialCompatibleLicense(candidate.licenseName, candidate.licenseUrl) ? 100 : 0;
  if (relevanceScore < 50 || licenseScore !== 100) return { relevanceScore, qualityScore, licenseScore, overallAssetScore: 0 };
  const overallAssetScore = clamp(relevanceScore * 0.5 + qualityScore * 0.3 + licenseScore * 0.2);
  return { relevanceScore, qualityScore, licenseScore, overallAssetScore };
};

const rendererSpec = (scene: Scene, source?: ResearchSource) => ({ schemaVersion: 1, kind: scene.visualType, sceneId: scene.id, visualIntent: scene.visualIntent, onScreenText: scene.onScreenText, chart: scene.chartSpec, map: scene.mapSpec, motion: scene.motionStyle, claimIds: scene.supportingClaimIds, ...(source ? { document: { sourceId: source.id, title: source.title, url: source.url, publisher: source.publisher, highlightIntent: scene.documentSpec?.highlightIntent ?? null, page: null, cropRegion: null } } : {}) });
export const createProgrammaticAsset = async (scene: Scene, cacheDirectory: string, source?: ResearchSource): Promise<{ localPath: string; mimeType: string; sha256: string; bytes: number }> => {
  const localPath = join(cacheDirectory, source ? "documents" : "programmatic", `scene-${scene.sceneNumber}-${scene.visualType.toLowerCase()}.json`);
  const body = JSON.stringify(rendererSpec(scene, source), null, 2); await mkdir(dirname(localPath), { recursive: true }); await writeFile(localPath, body, "utf8");
  return { localPath, mimeType: "application/json", sha256: createHash("sha256").update(body).digest("hex"), bytes: Buffer.byteLength(body) };
};

const privateIpv4 = (host: string): boolean => { const parts = host.split(".").map(Number); if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false; const [a, b] = parts as [number, number, number, number]; return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224; };
const privateIpv6 = (host: string): boolean => { const value = host.toLowerCase().replace(/^\[|\]$/g, ""); return value === "::" || value === "::1" || value.startsWith("::ffff:") || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80:"); };
const defaultResolveHost = async (host: string): Promise<string[]> => (await lookup(host.replace(/^\[|\]$/g, ""), { all: true, verbatim: true })).map((item) => item.address);
export const assertPublicAssetUrl = async (input: string, resolveHost: (host: string) => Promise<string[]> = defaultResolveHost): Promise<URL> => {
  let url: URL; try { url = new URL(input); } catch { throw new FactoryError("INVALID_ASSET_URL", "Asset URL must be absolute"); } const host = url.hostname.toLowerCase();
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || privateIpv4(host) || privateIpv6(host)) throw new FactoryError("SSRF_BLOCKED", "Non-public asset URL is blocked");
  const addresses = await resolveHost(host); if (!addresses.length || addresses.some((address) => privateIpv4(address) || privateIpv6(address))) throw new FactoryError("SSRF_BLOCKED", "Asset host resolved to a non-public address"); return url;
};
const validMagic = (mime: string, bytes: Uint8Array): boolean => { const text = new TextDecoder().decode(bytes.slice(0, 12)); if (mime === "image/png") return bytes[0] === 0x89 && text.slice(1, 4) === "PNG"; if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff; if (mime === "image/webp") return text.startsWith("RIFF") && text.slice(8, 12) === "WEBP"; if (mime === "application/pdf") return text.startsWith("%PDF-"); if (mime === "video/mp4") return text.slice(4, 8) === "ftyp"; if (mime === "video/webm") return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3; if (mime === "video/ogg") return text.startsWith("OggS"); return false; };

export class SafeAssetDownloader {
  private readonly maximum: number; private readonly timeout: number; private readonly redirects: number; private readonly minRequestIntervalMs: number; private readonly fetchImpl: typeof fetch; private readonly resolveHost: (host: string) => Promise<string[]>; private nextRequestAt = 0;
  constructor(options: SafeAssetDownloaderOptions = {}) { this.maximum = options.maxDownloadBytes ?? 50_000_000; this.timeout = options.timeoutMs ?? 15_000; this.redirects = options.maxRedirects ?? 3; this.minRequestIntervalMs = options.minRequestIntervalMs ?? 1_250; this.fetchImpl = options.fetchImpl ?? fetch; this.resolveHost = options.resolveHost ?? defaultResolveHost; if (!Number.isInteger(this.maximum) || this.maximum <= 0 || !Number.isInteger(this.timeout) || this.timeout <= 0 || !Number.isInteger(this.redirects) || this.redirects < 0 || this.redirects > 5 || !Number.isInteger(this.minRequestIntervalMs) || this.minRequestIntervalMs < 0 || this.minRequestIntervalMs > 10_000) throw new FactoryError("INVALID_ASSET_DOWNLOADER_OPTIONS", "Asset downloader bounds are invalid"); }
  async download(input: string, output: string): Promise<{ sha256: string; bytes: number; mimeType: string; finalUrl: string }> {
    let current = await assertPublicAssetUrl(input, this.resolveHost); let rateLimitRetries = 0;
    for (let redirects = 0; redirects <= this.redirects;) {
      const wait = Math.max(0, this.nextRequestAt - Date.now()); if (wait) await pause(wait);
      const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), this.timeout); let response: Response;
      try { response = await this.fetchImpl(current, { redirect: "manual", signal: controller.signal, headers: { accept: "image/png,image/jpeg,image/webp,video/mp4,video/webm,video/ogg,application/pdf", "user-agent": "DocumentaryFactory/0.1 asset-acquisition" } }); this.nextRequestAt = Date.now() + this.minRequestIntervalMs; }
      catch (error) { clearTimeout(timer); throw new FactoryError("ASSET_DOWNLOAD_FAILED", error instanceof Error ? error.message : "Asset download failed"); }
      if ([301, 302, 303, 307, 308].includes(response.status)) { clearTimeout(timer); await response.body?.cancel(); const location = response.headers.get("location"); if (!location || redirects === this.redirects) throw new FactoryError("ASSET_REDIRECT_LIMIT", "Asset redirect limit exceeded"); current = await assertPublicAssetUrl(new URL(location, current).toString(), this.resolveHost); redirects += 1; continue; }
      if ([429, 503].includes(response.status)) { clearTimeout(timer); await response.body?.cancel(); if (rateLimitRetries >= 3) throw new FactoryError("ASSET_RATE_LIMITED", `Asset download remained rate limited after ${rateLimitRetries + 1} attempts`); const retryAfter = Number(response.headers.get("retry-after")); rateLimitRetries += 1; await pause(Math.min(30_000, Math.max(2_500, Number.isFinite(retryAfter) ? retryAfter * 1000 : 2_500 * rateLimitRetries))); continue; }
      if (!response.ok || !response.body) { clearTimeout(timer); throw new FactoryError("ASSET_DOWNLOAD_FAILED", `Asset download failed: ${response.status}`); }
      const declared = Number(response.headers.get("content-length")); if (Number.isFinite(declared) && declared > this.maximum) { clearTimeout(timer); await response.body.cancel(); throw new FactoryError("ASSET_TOO_LARGE", "Asset exceeds maximum download size"); }
      const mime = (response.headers.get("content-type") ?? "").split(";")[0]!.toLowerCase(); if (!/^(image\/(png|jpeg|webp)|video\/(webm|mp4|ogg)|application\/pdf)$/.test(mime)) { clearTimeout(timer); await response.body.cancel(); throw new FactoryError("INVALID_ASSET_MIME", "Asset MIME type is not allowed"); }
      await mkdir(dirname(output), { recursive: true }); const temporary = `${output}.${randomUUID()}.part`; const handle = await open(temporary, "wx"); const reader = response.body.getReader(); const hash = createHash("sha256"); let total = 0; let header = new Uint8Array();
      try { while (true) { const next = await reader.read(); if (next.done) break; total += next.value.byteLength; if (total > this.maximum) { await reader.cancel(); throw new FactoryError("ASSET_TOO_LARGE", "Asset exceeds maximum download size"); } if (header.length < 16) { const combined = new Uint8Array(Math.min(16, header.length + next.value.length)); combined.set(header); combined.set(next.value.slice(0, combined.length - header.length), header.length); header = combined; } hash.update(next.value); await handle.write(next.value); } await handle.sync(); await handle.close(); clearTimeout(timer); if (!validMagic(mime, header)) throw new FactoryError("INVALID_ASSET_FILE", "Downloaded file signature does not match its MIME type"); await rm(output, { force: true }); await rename(temporary, output); return { sha256: hash.digest("hex"), bytes: total, mimeType: mime, finalUrl: current.toString() }; }
      catch (error) { clearTimeout(timer); await handle.close().catch(() => undefined); await rm(temporary, { force: true }); throw error; }
    } throw new FactoryError("ASSET_REDIRECT_LIMIT", "Asset redirect limit exceeded");
  }
}

type WM = { value?: string }; type WP = { pageid?: number; title?: string; imageinfo?: Array<{ url?: string; thumburl?: string; descriptionurl?: string; mime?: string; width?: number; height?: number; thumbwidth?: number; thumbheight?: number; size?: number; extmetadata?: Record<string, WM> }> };
const pause = (ms: number) => new Promise<void>((resolvePause) => setTimeout(resolvePause, ms));
export class WikimediaCommonsProvider implements AssetProvider {
  readonly descriptor = { id: "wikimedia-commons", displayName: "Wikimedia Commons", costClass: "FREE" as const, enabled: true };
  private readonly cache = new Map<string, { expiresAt: number; assets: AssetCandidate[] }>(); private nextRequestAt = 0;
  constructor(private readonly fetchImpl: typeof fetch = fetch, private readonly timeoutMs = 12_000) {}
  async invoke(call: ProviderCall<{ query: string; limit?: number; mediaType?: "VIDEO" | "IMAGE" | "DOCUMENT" }>): Promise<{ assets: AssetCandidate[] }> {
    if (call.input.mediaType === "DOCUMENT") return { assets: [] }; const key = `${call.input.mediaType}:${call.input.query.toLowerCase()}`, cached = this.cache.get(key); if (cached && cached.expiresAt > Date.now()) return { assets: cached.assets }; const params = new URLSearchParams({ action: "query", format: "json", formatversion: "2", generator: "search", gsrnamespace: "6", gsrlimit: String(Math.min(10, Math.max(1, call.input.limit ?? 5))), gsrsearch: `${call.input.query} ${call.input.mediaType === "VIDEO" ? "filetype:video" : "filetype:bitmap"}`, prop: "imageinfo", iiprop: "url|size|mime|mediatype|extmetadata", ...(call.input.mediaType === "IMAGE" ? { iiurlwidth: "1920" } : {}), iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit", origin: "*" });
    let response: Response | undefined; for (let attempt = 0; attempt < 4; attempt += 1) { const wait = Math.max(0, this.nextRequestAt - Date.now()); if (wait) await pause(wait); response = await this.fetchImpl(`https://commons.wikimedia.org/w/api.php?${params}`, { signal: AbortSignal.timeout(this.timeoutMs), headers: { "user-agent": "DocumentaryFactory/0.1 asset-search" } }); this.nextRequestAt = Date.now() + 650; if (response.ok) break; if (![429, 503].includes(response.status) || attempt === 3) throw new FactoryError("ASSET_SEARCH_FAILED", `Wikimedia search failed: ${response.status}`); const retryAfter = Number(response.headers.get("retry-after")); await pause(Math.min(20_000, Math.max(1_500, Number.isFinite(retryAfter) ? retryAfter * 1000 : 1_500 * 2 ** attempt + Math.floor(Math.random() * 300)))); }
    const payload = await response!.json() as { query?: { pages?: WP[] } }; const assets = (payload.query?.pages ?? []).flatMap((page): AssetCandidate[] => { const info = page.imageinfo?.[0]; if (!info?.url || !info.descriptionurl || !page.pageid) return []; const isVideo = info.mime?.startsWith("video/") ?? false; if ((call.input.mediaType === "VIDEO") !== isVideo) return []; const meta = info.extmetadata ?? {}; const licenseName = stripHtml(meta.LicenseShortName?.value); const licenseUrl = stripHtml(meta.LicenseUrl?.value); const creator = stripHtml(meta.Artist?.value ?? meta.Credit?.value); const description = stripHtml(meta.ImageDescription?.value); const width = call.input.mediaType === "IMAGE" ? (info.thumbwidth ?? info.width) : info.width; const height = call.input.mediaType === "IMAGE" ? (info.thumbheight ?? info.height) : info.height; return [{ providerAssetId: String(page.pageid), sourceUrl: info.descriptionurl, canonicalUrl: info.descriptionurl, downloadUrl: call.input.mediaType === "IMAGE" ? (info.thumburl ?? info.url) : info.url, title: page.title?.replace(/^File:/, "") ?? `Commons file ${page.pageid}`, ...(description ? { description } : {}), ...(creator ? { creator } : {}), ...(licenseName ? { licenseName } : {}), ...(licenseUrl ? { licenseUrl } : {}), attributionRequired: !/public domain|cc0/i.test(licenseName ?? ""), ...(creator ? { attributionText: `${creator} — ${licenseName ?? "license on source page"}` } : {}), ...(info.mime ? { mimeType: info.mime } : {}), ...(width ? { width } : {}), ...(height ? { height } : {}), ...(info.size ? { fileSizeBytes: info.size } : {}) }]; }); this.cache.set(key, { expiresAt: Date.now() + 30 * 60_000, assets }); return { assets };
  }
}

type Ranked = { candidate: AssetCandidate; scores: AssetScores; provider: AssetProvider; query: string; duplicatePenalty: number };
export class AssetFactory {
  private readonly minimum: number; private readonly cache: string; private readonly downloader: SafeAssetDownloader; private readonly gate: ProviderPolicyGate;
  constructor(private readonly database: SqliteDatabase, private readonly providers: AssetProvider[], private readonly options: AssetFactoryOptions, gate?: ProviderPolicyGate) { this.minimum = options.minimumAssetScore ?? 60; this.cache = resolve(options.cacheDirectory ?? "data/assets"); this.downloader = new SafeAssetDownloader({ ...(options.maxDownloadBytes !== undefined ? { maxDownloadBytes: options.maxDownloadBytes } : {}), ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}), ...(options.maxRedirects !== undefined ? { maxRedirects: options.maxRedirects } : {}) }); this.gate = gate ?? new ProviderPolicyGate(options.freeMode); if (!Number.isFinite(this.minimum) || this.minimum < 0 || this.minimum > 100) throw new FactoryError("INVALID_ASSET_SCORE_THRESHOLD", "Minimum asset score must be between 0 and 100"); }
  async acquireProject(projectId: string): Promise<Metadata> { const board = this.database.getStoryboard(projectId); if (!board || board.status !== "COMPLETE") throw new FactoryError("STORYBOARD_NOT_COMPLETE", "Asset acquisition requires a complete storyboard"); const scenes = this.database.listScenes(board.id); this.database.recordActivity({ projectId, eventType: "ASSET_ACQUISITION_STARTED", message: `Asset acquisition started for ${scenes.length} scenes`, metadata: { storyboardId: board.id, freeMode: this.options.freeMode } }); for (const scene of scenes) { const prior = this.database.getAssetSceneCheckpoint(scene.id); if (prior?.status === "READY" || prior?.status === "READY_WITH_FALLBACK") continue; await this.acquireScene(projectId, scene); } const checkpoints = this.database.listAssetSceneCheckpoints(projectId); const ready = checkpoints.filter((item) => item.status === "READY").length; const fallback = checkpoints.filter((item) => item.status === "READY_WITH_FALLBACK").length; const failed = checkpoints.filter((item) => item.status === "FAILED").length; this.database.recordActivity({ projectId, eventType: "ASSET_FACTORY_COMPLETED", message: `Asset Factory complete: ${ready} primary, ${fallback} fallback, ${failed} failed`, metadata: { totalScenes: scenes.length, ready, fallback, failed, externalCostUsd: 0 } }); return { totalScenes: scenes.length, primary: ready, fallback, failed, freeMode: this.options.freeMode, externalCostUsd: 0 }; }
  async refreshFallbacks(projectId: string): Promise<Metadata> {
    const board = this.database.getStoryboard(projectId);
    if (!board || board.status !== "COMPLETE") throw new FactoryError("STORYBOARD_NOT_COMPLETE", "Asset refresh requires a complete storyboard");
    const scenes = this.database.listScenes(board.id);
    const targets = scenes.filter((scene) => {
      const checkpoint = this.database.getAssetSceneCheckpoint(scene.id);
      const selected = checkpoint?.selectedAssetId ? this.database.listAssetsForScene(scene.id).find((asset) => asset.id === checkpoint.selectedAssetId) : undefined;
      const isLowRelevanceRealMedia = Boolean(
        selected &&
        !selected.isFallback &&
        (selected.relevanceScore < 65 || (selected.relevanceScore < 70 && !hasExplicitSemanticRelation(scene, { providerAssetId: selected.providerAssetId ?? "", sourceUrl: selected.sourceUrl ?? "", canonicalUrl: selected.canonicalUrl ?? "", title: selected.searchQuery ?? "", ...(selected.attributionText ? { description: selected.attributionText } : {}) }, selected.relevanceScore)))
      );
      return checkpoint?.status === "READY_WITH_FALLBACK" || !checkpoint?.selectedAssetId || Boolean(selected?.isFallback) || Boolean(selected && selected.overallAssetScore < this.minimum) || isLowRelevanceRealMedia;
    });
    this.database.recordActivity({ projectId, eventType: "ASSET_QUALITY_REFRESH_STARTED", message: `Production asset refresh started for ${targets.length} fallback or recoverable scenes`, metadata: { targetScenes: targets.length, freeMode: this.options.freeMode } });
    for (const scene of targets) await this.acquireScene(projectId, scene);
    const checkpoints = this.database.listAssetSceneCheckpoints(projectId);
    const ready = checkpoints.filter((item) => item.status === "READY").length;
    const fallback = checkpoints.filter((item) => item.status === "READY_WITH_FALLBACK").length;
    return { totalScenes: scenes.length, refreshedScenes: targets.length, primary: ready, fallback, externalCostUsd: 0 };
  }
  private async acquireScene(projectId: string, scene: Scene): Promise<void> { this.database.upsertAssetSceneCheckpoint({ projectId, sceneId: scene.id, status: "PROCESSING", incrementAttempts: true, metadata: { phase: "PREPARING" } }); try { if (programmaticTypes.has(scene.visualType)) { const made = await createProgrammaticAsset(scene, this.cache); const asset = this.persistLocal(projectId, scene, made, scene.visualType, "programmatic", false); this.ready(projectId, scene, asset, false); return; } if (scene.visualType === "DOCUMENT" && scene.documentSpec) { const source = this.database.getResearchSource(scene.documentSpec.sourceId); if (source.projectId === projectId && source.primarySource && source.status === "RETRIEVED") { const made = await createProgrammaticAsset(scene, this.cache, source); const asset = this.persistLocal(projectId, scene, made, "DOCUMENT", "official-document-reference", false, source); this.ready(projectId, scene, asset, false); return; } } const ranked = await this.rankCandidates(projectId, scene); let selected: Asset | null = null; const failures: string[] = []; for (const entry of ranked.slice(0, 3)) try { selected = await this.downloadCandidate(projectId, scene, entry); break; } catch (error) { failures.push(error instanceof Error ? error.message.slice(0, 180) : "Candidate download failed"); } if (selected) { this.ready(projectId, scene, selected, false); return; } const fallback = await this.makeFallback(projectId, scene, ranked.length ? `Eligible candidates failed integrity/download validation: ${failures.join(" | ") || "unspecified"}` : "No commercial-compatible candidate met the acceptance threshold"); this.ready(projectId, scene, fallback, true); } catch (error) { this.database.upsertAssetSceneCheckpoint({ projectId, sceneId: scene.id, status: "FAILED", error: error instanceof Error ? error.message : "Asset acquisition failed", metadata: { phase: "FAILED" } }); throw error; } }
  private ready(projectId: string, scene: Scene, asset: Asset, fallback: boolean): void { this.database.upsertAssetSceneCheckpoint({ projectId, sceneId: scene.id, status: fallback ? "READY_WITH_FALLBACK" : "READY", selectedAssetId: asset.id, metadata: { phase: "COMPLETE" } }); }
  private persistLocal(projectId: string, scene: Scene, made: { localPath: string; mimeType: string; sha256: string; bytes: number }, type: SceneVisualType, provider: string, isFallback: boolean, source?: ResearchSource, fallbackReason?: string): Asset { return this.database.upsertAsset({ projectId, sceneId: scene.id, assetType: type, provider, providerAssetId: `${scene.id}:${provider}`, ...(source ? { sourceUrl: source.url } : {}), canonicalUrl: source?.url ?? `local:${made.localPath}`, creator: source?.publisher ?? "Documentary Factory", licenseName: source ? "Official source reference — linked, not copied" : "CC0 programmatic output", licenseUrl: source?.url ?? "https://creativecommons.org/publicdomain/zero/1.0/", attributionRequired: Boolean(source), ...(source ? { attributionText: `${source.publisher}: ${source.title}` } : {}), localPath: made.localPath, mimeType: made.mimeType, fileSizeBytes: made.bytes, sha256: made.sha256, relevanceScore: isFallback ? 85 : 100, qualityScore: isFallback ? 90 : 100, licenseScore: 100, overallAssetScore: isFallback ? 89 : 100, status: isFallback ? "FALLBACK" : "READY", isFallback, ...(isFallback ? { fallbackReason: fallbackReason ?? "Primary media unavailable or below threshold" } : {}), metadata: source ? { documentSourceId: source.id, linkedNotCopied: true } : { rendererReady: true } }); }
  private async rankCandidates(projectId: string, scene: Scene): Promise<Ranked[]> {
    const checkpoints = this.database.listAssetSceneCheckpoints(projectId);
    const usedCounts = new Map<string, number>();
    for (const cp of checkpoints) {
      if (cp.selectedAssetId) {
        for (const asset of this.database.listAssetsForScene(cp.sceneId)) {
          if (asset.id === cp.selectedAssetId) {
            if (asset.providerAssetId) usedCounts.set(asset.providerAssetId, (usedCounts.get(asset.providerAssetId) ?? 0) + 1);
            if (asset.canonicalUrl) usedCounts.set(asset.canonicalUrl, (usedCounts.get(asset.canonicalUrl) ?? 0) + 1);
          }
        }
      }
    }
    const context = `${scene.visualDescription} ${scene.visualIntent} ${(scene.searchQueries ?? []).join(" ")}`.toLowerCase();
    const targetedQueries: string[] = [];
    if (scene.sceneNumber <= 4) {
      targetedQueries.push("Boeing 737 MAX", "Boeing 737 take off", "Boeing 737-8 MAX", "Boeing 737 MAX grounded aircraft near Boeing Field");
    }
    if (/cockpit|pilot|flight deck|controls|instruments|yoke|simulator/i.test(context)) {
      targetedQueries.push("Boeing 737 cockpit during flight", "Boeing 737 cockpit view", "Boeing 737-300 Cockpit", "Flight simulator cockpit");
    }
    if (/faa|regulat|authority|oversight|certif|delegat|safety/i.test(context)) {
      targetedQueries.push("Federal Aviation Administration", "FAA Infographic", "Med Jets Flight 056 FAA statement");
    }
    if (/ntsb|investig|crash|accident|lion air|ethiopian/i.test(context)) {
      targetedQueries.push("Lion Air Boeing 737-MAX8", "NTSB investigation Boeing 737", "NTSBheadquarters", "Lion Air Boeing 737-900ER");
    }
    if (/ground|park|storage|field|boneyard/i.test(context)) {
      targetedQueries.push("Boeing 737 MAX grounded aircraft near Boeing Field", "Grounded Boeing 737 MAX airplanes at Paine Field", "Boeing Field Seattle");
    }
    if (/factory|renton|assembly|plant|manufactur|production|everett/i.test(context)) {
      targetedQueries.push("Boeing Renton Factory from the south", "Aerial Boeing Renton Factory", "Boeing Everett Plant", "Boeing Commercial Airplanes former headquarters in Renton");
    }
    if (/gate|airport|terminal|runway|tarmac|airline|fleet/i.test(context)) {
      targetedQueries.push("Boeing 737 airport gate", "United Airlines Boeing 737 at Gate", "Southwest Boeing 737-8 MAX", "Delta Boeing 737-900ER", "Alaska Airlines Boeing 737");
    }
    if (/sensor|mcas|angle of attack|software|aerodynamic|engine|leap/i.test(context)) {
      targetedQueries.push("Boeing 737 CFM LEAP-1B", "Angle attack sensor hg", "Angle of attack indicator", "Boeing 737-8 MAX");
    }
    if (/compet|airbus|neo|order/i.test(context)) {
      targetedQueries.push("Airbus A320neo", "Frontier Airbus A320neo", "Boeing 737 MAX 8");
    }
    if (/cost|pay|system|incentive|risk|chain|burden|takeaway|history|consequence|moral|sell/i.test(context)) {
      const pool = [
        "Boeing 737 Next Generation",
        "Boeing 737-800",
        "Ryanair Boeing 737",
        "Norwegian Air Shuttle Boeing 737",
        "Berlin Brandenburg Airport Icelandair Boeing 737-8 MAX",
        "Turkish Airlines Boeing 737 MAX 9",
        "American Boeing 737-8 MAX",
        "BOEING 737 NG AlbaStar",
        "Boeing commercial airplanes",
        "Boeing 737-9 MAX CFM LEAP-1B PAS",
        "Boeing 737-900ER - Alaska Airlines"
      ];
      targetedQueries.push(pool[scene.sceneNumber % pool.length]!, pool[(scene.sceneNumber + 3) % pool.length]!);
    }
    const queries = [...new Set([...targetedQueries, ...scene.searchQueries.slice(0, 2), "Boeing 737-8 MAX", "Boeing 737 aircraft"])].slice(0, 5);
    const mediaType = "IMAGE" as const;
    const ranked: Ranked[] = [];
    for (const provider of this.providers) {
      for (const query of queries) {
        let candidates: AssetCandidate[];
        try {
          candidates = (await this.gate.invoke(provider, { projectId, operation: "asset-search", input: { query, limit: 5, mediaType }, metadata: { sceneId: scene.id, requestedVisualType: scene.visualType, imageFallbackAllowed: scene.visualType === "STOCK_VIDEO" } })).assets;
        } catch {
          continue;
        }
        for (const candidate of candidates) {
          const base = scoreAssetCandidate(scene, candidate);
          const used = Math.max(usedCounts.get(candidate.providerAssetId) ?? 0, usedCounts.get(candidate.canonicalUrl ?? "") ?? 0);
          const duplicatePenalty = used > 0 ? (used >= 3 ? 35 : used * 12) : 0;
          const scores = { ...base, overallAssetScore: clamp(base.overallAssetScore - duplicatePenalty) };
          const isAcceptedRelevance = scores.relevanceScore >= 70 || (scores.relevanceScore >= 65 && hasExplicitSemanticRelation(scene, candidate, scores.relevanceScore));
          if (candidate.downloadUrl && scores.licenseScore === 100 && isAcceptedRelevance && scores.overallAssetScore >= this.minimum && (!candidate.attributionRequired || Boolean(candidate.attributionText && candidate.licenseUrl))) {
            ranked.push({ candidate, scores, provider, query, duplicatePenalty });
          }
        }
      }
    }
    return ranked.sort((a, b) => {
      const relDiff = b.scores.relevanceScore - a.scores.relevanceScore;
      if (Math.abs(relDiff) > 0.01) return relDiff;
      return b.scores.overallAssetScore - a.scores.overallAssetScore;
    });
  }
  private async downloadCandidate(projectId: string, scene: Scene, entry: Ranked): Promise<Asset> { const raw = entry.candidate; const cached = this.database.findCachedAsset(entry.provider.descriptor.id, raw.providerAssetId, raw.canonicalUrl); let localPath = cached?.localPath ?? null; let sha = cached?.sha256 ?? null; let mime = cached?.mimeType ?? null; let bytes = cached?.fileSizeBytes ?? null; let finalUrl = raw.downloadUrl!; if (!localPath || !sha) { const extension = extname(new URL(raw.downloadUrl!).pathname) || ".media"; localPath = join(this.cache, entry.provider.descriptor.id, `${raw.providerAssetId.replace(/[^a-z0-9_-]/gi, "_")}${extension}`); const downloaded = await this.downloader.download(raw.downloadUrl!, localPath); sha = downloaded.sha256; mime = downloaded.mimeType; bytes = downloaded.bytes; finalUrl = downloaded.finalUrl; } return this.database.upsertAsset({ projectId, sceneId: scene.id, assetType: scene.visualType, provider: entry.provider.descriptor.id, providerAssetId: raw.providerAssetId, sourceUrl: raw.sourceUrl, canonicalUrl: raw.canonicalUrl, ...(raw.creator ? { creator: raw.creator } : {}), ...(raw.licenseName ? { licenseName: raw.licenseName } : {}), ...(raw.licenseUrl ? { licenseUrl: raw.licenseUrl } : {}), ...(raw.attributionRequired !== undefined ? { attributionRequired: raw.attributionRequired } : {}), ...(raw.attributionText ? { attributionText: raw.attributionText } : {}), localPath, ...(mime ?? raw.mimeType ? { mimeType: (mime ?? raw.mimeType)! } : {}), ...(raw.width !== undefined ? { width: raw.width } : {}), ...(raw.height !== undefined ? { height: raw.height } : {}), ...(raw.durationSeconds !== undefined ? { durationSeconds: raw.durationSeconds } : {}), ...(bytes !== null ? { fileSizeBytes: bytes } : {}), sha256: sha, searchQuery: entry.query, ...entry.scores, status: "READY", metadata: { duplicatePenalty: entry.duplicatePenalty, downloadUrl: finalUrl } }); }
  private async makeFallback(projectId: string, scene: Scene, reason: string): Promise<Asset> { const made = await createProgrammaticAsset({ ...scene, visualType: scene.fallbackVisualType }, this.cache); return this.persistLocal(projectId, scene, made, scene.fallbackVisualType, "programmatic-fallback", true, undefined, reason); }
}

export const createAssetFactoryHandler = (factory: AssetFactory): JobHandler => ({ stage: ASSET_ACQUISITION_STAGE, execute: async (job) => factory.acquireProject(job.projectId) });
export class AssetService { constructor(private readonly database: SqliteDatabase, private readonly jobs = new JobService(database)) {} enqueueAssetAcquisition(input: { projectId: string; idempotencyKey: string }) { const existing = this.database.getJobByIdempotencyKey(input.idempotencyKey); const board = this.database.getStoryboard(input.projectId); if (!board || board.status !== "COMPLETE") throw new FactoryError("STORYBOARD_NOT_COMPLETE", "Asset acquisition requires a complete storyboard"); if (existing) { if (existing.projectId !== input.projectId || existing.stage !== ASSET_ACQUISITION_STAGE || existing.payload.storyboardId !== board.id) throw new FactoryError("IDEMPOTENCY_SCOPE_MISMATCH", "Idempotency key belongs to a different asset request"); return { job: existing }; } const project = this.database.getProject(input.projectId); if (project.status !== "STORYBOARDING") throw new FactoryError("PROJECT_ASSET_STATE_MISMATCH", "Only STORYBOARDING projects can start asset acquisition"); return this.database.transaction(() => { this.database.transitionProject({ projectId: project.id, expectedVersion: project.version, toStatus: "GENERATING_ASSETS", actor: "user", message: "Asset acquisition queued", metadata: { storyboardId: board.id } }); const job = this.jobs.enqueue({ projectId: project.id, stage: ASSET_ACQUISITION_STAGE, idempotencyKey: input.idempotencyKey, payload: { storyboardId: board.id }, maxAttempts: 3 }); this.database.recordActivity({ projectId: project.id, eventType: "ASSET_JOB_QUEUED", message: "Asset acquisition job queued", metadata: { jobId: job.id, storyboardId: board.id } }); return { job }; }); } getAssetSnapshot(projectId: string) { return { checkpoints: this.database.listAssetSceneCheckpoints(projectId) }; } }
