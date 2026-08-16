import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Scene } from "@factory/domain";
import type { AssetCandidate } from "@factory/providers";
import { SafeAssetDownloader, WikimediaCommonsProvider, assertPublicAssetUrl, hasExplicitSemanticRelation, isCommercialCompatibleLicense, scoreAssetCandidate } from "./index.js";

const scene = { visualType: "STOCK_VIDEO", visualIntent: "Boeing aircraft documentary footage", visualDescription: "A Boeing 737 aircraft in flight", searchQueries: ["Boeing 737 aircraft"], durationEstimate: 8 } as Scene;
const candidate = (overrides: Partial<AssetCandidate> = {}): AssetCandidate => ({ providerAssetId: "asset-1", sourceUrl: "https://commons.wikimedia.org/wiki/File:Aircraft.jpg", canonicalUrl: "https://commons.wikimedia.org/wiki/File:Aircraft.jpg", downloadUrl: "https://upload.wikimedia.org/aircraft.jpg", title: "Boeing 737 aircraft", description: "Commercial aircraft in flight", licenseName: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", width: 1920, height: 1080, durationSeconds: 12, ...overrides });
const publicDns = async () => ["93.184.216.34"];
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true }))); });

describe("asset policy and scoring", () => {
  it("accepts commercial-compatible licenses and rejects restrictive or missing licenses", () => {
    expect(isCommercialCompatibleLicense("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/")).toBe(true);
    expect(isCommercialCompatibleLicense("Public domain", "https://commons.wikimedia.org/wiki/File:Example.jpg")).toBe(true);
    expect(isCommercialCompatibleLicense("CC BY-NC-ND 4.0", "https://creativecommons.org/licenses/by-nc-nd/4.0/")).toBe(false);
    expect(isCommercialCompatibleLicense("All rights reserved", "https://example.com/license")).toBe(false);
    expect(isCommercialCompatibleLicense()).toBe(false);
  });

  it("scores relevant, high-resolution, sufficiently long, licensed media above weak candidates", () => {
    const strong = scoreAssetCandidate(scene, candidate());
    const weak = scoreAssetCandidate(scene, candidate({ title: "Unrelated thumbnail", description: "A small generic image", licenseName: "All rights reserved", licenseUrl: "https://example.com/license", width: 320, height: 180, durationSeconds: 1 }));
    expect(strong).toMatchObject({ licenseScore: 100 });
    expect(strong.overallAssetScore).toBeGreaterThan(weak.overallAssetScore);
    expect([strong.relevanceScore, strong.qualityScore, strong.licenseScore, strong.overallAssetScore].every((value) => value >= 0 && value <= 100)).toBe(true);
  });

  it("enforces safe downloader bounds and public-host resolution", async () => {
    expect(() => new SafeAssetDownloader({ maxDownloadBytes: 0 })).toThrow(/bounds are invalid/);
    expect(() => new SafeAssetDownloader({ maxRedirects: 6 })).toThrow(/bounds are invalid/);
    await expect(assertPublicAssetUrl("http://localhost/file", async () => ["93.184.216.34"])).rejects.toMatchObject({ code: "SSRF_BLOCKED" });
    await expect(assertPublicAssetUrl("https://public.example/file", async () => ["192.168.1.20"])).rejects.toMatchObject({ code: "SSRF_BLOCKED" });
  });
});

describe("safe download behavior", () => {
  it.each(["http://127.0.0.1/a.png", "http://10.0.0.1/a.png", "http://169.254.169.254/latest", "http://[::1]/a.png", "http://[fc00::1]/a.png"])("blocks %s", async (url) => { await expect(assertPublicAssetUrl(url, publicDns)).rejects.toMatchObject({ code: "SSRF_BLOCKED" }); });

  it("revalidates redirect targets", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 302, headers: { location: "http://127.0.0.1/secret" } })) as unknown as typeof fetch;
    const downloader = new SafeAssetDownloader({ fetchImpl, resolveHost: publicDns });
    await expect(downloader.download("https://example.com/a.png", join(tmpdir(), "never.png"))).rejects.toMatchObject({ code: "SSRF_BLOCKED" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("enforces declared and streamed byte limits", async () => {
    const declared = new SafeAssetDownloader({ maxDownloadBytes: 8, fetchImpl: vi.fn(async () => new Response(png, { headers: { "content-type": "image/png", "content-length": "12" } })) as unknown as typeof fetch, resolveHost: publicDns });
    await expect(declared.download("https://example.com/a.png", join(tmpdir(), "large.png"))).rejects.toMatchObject({ code: "ASSET_TOO_LARGE" });
    const streamed = new SafeAssetDownloader({ maxDownloadBytes: 8, fetchImpl: vi.fn(async () => new Response(png, { headers: { "content-type": "image/png" } })) as unknown as typeof fetch, resolveHost: publicDns });
    await expect(streamed.download("https://example.com/a.png", join(tmpdir(), "stream-large.png"))).rejects.toMatchObject({ code: "ASSET_TOO_LARGE" });
  });

  it("rejects MIME/signature mismatches and leaves no partial file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "asset-test-")); directories.push(directory);
    const downloader = new SafeAssetDownloader({ fetchImpl: vi.fn(async () => new Response("not png", { headers: { "content-type": "image/png" } })) as unknown as typeof fetch, resolveHost: publicDns });
    await expect(downloader.download("https://example.com/a.png", join(directory, "a.png"))).rejects.toMatchObject({ code: "INVALID_ASSET_FILE" });
    expect(await readdir(directory)).toEqual([]);
  });

  it("writes atomically and returns checksum", async () => {
    const directory = await mkdtemp(join(tmpdir(), "asset-test-")); directories.push(directory); const output = join(directory, "a.png");
    const downloader = new SafeAssetDownloader({ fetchImpl: vi.fn(async () => new Response(png, { headers: { "content-type": "image/png" } })) as unknown as typeof fetch, resolveHost: publicDns });
    const result = await downloader.download("https://example.com/a.png", output);
    expect(result.sha256).toHaveLength(64); expect(new Uint8Array(await readFile(output))).toEqual(png); expect((await readdir(directory)).some((name) => name.endsWith(".part"))).toBe(false);
  });
});

describe("Wikimedia adapter", () => {
  it("maps license and attribution metadata", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ query: { pages: [{ pageid: 42, title: "File:Boeing 737 MAX.jpg", imageinfo: [{ url: "https://upload.wikimedia.org/file.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Boeing_737_MAX.jpg", mime: "image/jpeg", width: 2400, height: 1350, size: 1234, extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" }, Artist: { value: "<b>Jane Doe</b>" }, ImageDescription: { value: "Boeing 737 MAX on runway" } } }] }] } })) as unknown as typeof fetch;
    const result = await new WikimediaCommonsProvider(fetchImpl).invoke({ projectId: "p", operation: "asset-search", input: { query: "Boeing 737 MAX", mediaType: "IMAGE" } });
    expect(result.assets[0]).toMatchObject({ providerAssetId: "42", creator: "Jane Doe", licenseName: "CC BY-SA 4.0", attributionRequired: true, width: 2400 });
  });
});

describe("selection quality rules", () => {
  it("evaluates explicit semantic relationship for relevance scores", () => {
    const s = { visualIntent: "Boeing 737 cockpit controls during flight", visualDescription: "Cockpit instruments", searchQueries: ["flight simulator cockpit"] } as Scene;
    const c1 = candidate({ title: "Boeing 737 cockpit during flight", description: "Pilots operating flight deck controls" });
    const c2 = candidate({ title: "Random generic airport building", description: "Terminal building from far" });

    expect(hasExplicitSemanticRelation(s, c1, 75)).toBe(true);
    expect(hasExplicitSemanticRelation(s, c2, 60)).toBe(false);
    expect(hasExplicitSemanticRelation(s, c1, 68)).toBe(true);
    expect(hasExplicitSemanticRelation(s, c2, 68)).toBe(false);
  });

  it("calculates high relevance scores for strong topic-specific intent matches", () => {
    const cockpitScene = { visualType: "STOCK_VIDEO", visualIntent: "Boeing 737 cockpit view", visualDescription: "Flight deck controls and instruments", searchQueries: ["Boeing 737 cockpit"] } as Scene;
    const cockpitCandidate = candidate({ title: "Boeing 737 cockpit during flight", description: "Flight deck of a 737 aircraft" });
    const score = scoreAssetCandidate(cockpitScene, cockpitCandidate);
    expect(score.relevanceScore).toBeGreaterThanOrEqual(70);
  });
});
