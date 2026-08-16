import { describe, expect, it } from "vitest";
import { SqliteDatabase } from "@factory/database";
import { StructuredLogger } from "@factory/observability";
import { Worker } from "@factory/pipeline";
import { FakeProvider, ProviderPolicyGate, type ResearchProviderRequest, type ResearchProviderResult, type SearchProvider, type SourceFetcher, type SourceParser } from "@factory/providers";
import { DuckDuckGoHtmlSearchProvider, FixtureResearchProvider, HtmlSourceParser, LiveWebResearchProvider, ResearchHandler, ResearchService, SafeHttpSourceFetcher, assertSafePublicHttpUrl, canonicalizeDiscoveredUrl, credibilityForSourceType, planResearchQueries } from "./index.js";

const fixture: ResearchProviderResult = {
  sources: [
    { key: "regulator", title: "Regulator filing", publisher: "Example Regulator", url: "https://research-fixture.test/regulator", sourceType: "REGULATORY", publishedAt: "2024-02-01T00:00:00.000Z", primarySource: true },
    { key: "filing", title: "Annual filing", publisher: "Example Company", url: "https://research-fixture.test/filing", sourceType: "COMPANY_FILING", publishedAt: "2024-03-01T00:00:00.000Z", primarySource: true },
    { key: "report", title: "Industry report", publisher: "Example Research", url: "https://research-fixture.test/report", sourceType: "INDUSTRY_REPORT" }
  ],
  claims: [
    { claimText: "The system processed 30 million units in 2023.", claimType: "NUMERIC", importance: "CRITICAL", links: [{ sourceKey: "regulator", supportType: "SUPPORTS", evidenceExcerpt: "30 million units in 2023", confidence: 90 }, { sourceKey: "filing", supportType: "SUPPORTS", evidenceExcerpt: "30 million units in 2023", confidence: 90 }] },
    { claimText: "The system began in 2010.", claimType: "DATE", importance: "HIGH", links: [{ sourceKey: "regulator", supportType: "SUPPORTS", evidenceExcerpt: "Began in 2010", confidence: 80 }, { sourceKey: "report", supportType: "CONTRADICTS", evidenceExcerpt: "Began in 2012 with 35 million units", confidence: 70 }] },
    { claimText: "An unsupported critical claim requires review.", claimType: "FACT", importance: "CRITICAL", links: [] }
  ],
  businessMechanism: "A fixture-only business mechanism for local development.",
  potentialHooks: ["A counterintuitive fixture hook"],
  potentialVisuals: ["Filing document and system diagram"],
  entities: [{ name: "Example Company", entityType: "COMPANY", sourceKeys: ["filing"] }],
  timeline: [{ date: "2023", event: "Fixture processing milestone", sourceKeys: ["regulator"] }]
};

const setup = () => {
  const database = new SqliteDatabase(); database.migrate(); const channel = database.createChannel({ name: "Research test" }); const project = database.createProject({ channelId: channel.id });
  const topic = database.createTopicCandidate({ channelId: channel.id, projectId: project.id, batchId: "batch", title: "Why a Fixture System Is Counterintuitive", alternateTitles: [], contentPillar: "GLOBAL_SYSTEMS", angle: "hidden system", hook: "hook", whyInteresting: "interesting", targetViewer: "viewer", evergreenScore: 80, viralPotential: 80, curiosityScore: 80, audienceSize: 80, businessValue: 80, visualPotential: 80, competitionRisk: 20, researchDifficulty: 30, overallScore: 80, generationRationale: "test" });
  database.updateTopicCandidateStatus(topic.id, "APPROVED"); database.setProjectTopic(project.id, topic.title, topic.id);
  const service = new ResearchService(database); const worker = new Worker(database, new StructuredLogger("error", {}, () => undefined), { workerId: "research-test-worker", leaseDurationMs: 10_000 }); worker.register(new ResearchHandler(database, new FixtureResearchProvider(fixture), new ProviderPolicyGate(true)));
  return { database, project, topic, service, worker };
};

describe("research planning and provider policy", () => {
  it("plans distinct official, filing, regulator, industry, and news intents", () => {
    const queries = planResearchQueries({ title: "Why a Hidden System Fails", angle: "counterintuitive failure" }).queries;
    expect(queries).toEqual(expect.arrayContaining([expect.stringContaining("official"), expect.stringContaining("annual report"), expect.stringContaining("regulator"), expect.stringContaining("industry report"), expect.stringContaining("major news") ]));
    expect(credibilityForSourceType("GOVERNMENT")).toBeGreaterThan(credibilityForSourceType("SECONDARY"));
  });
  it("parses keyless search output into canonical, deduplicated real URLs", async () => {
    const fetcher = new FakeProvider<{ url: string }, { url: string; finalUrl: string; contentType: string; body: string; statusCode: number; fetchedAt: string }>("search-html", { url: "https://html.duckduckgo.com", finalUrl: "https://html.duckduckgo.com", contentType: "text/html", statusCode: 200, fetchedAt: "2025-01-01T00:00:00.000Z", body: `<a class="result__a" href="https://example.gov/report?utm_source=x">Gov report</a><a class="result__a" href="https://example.gov/report">Gov report duplicate</a><a class="result__a" href="https://news.example.com/story">News story</a>` });
    const results = await new DuckDuckGoHtmlSearchProvider(fetcher, new ProviderPolicyGate(true)).invoke({ projectId: "project", operation: "search", input: { query: "test" } });
    expect(results.results).toEqual([{ title: "Gov report", url: "https://example.gov/report" }, { title: "News story", url: "https://news.example.com/story" }]);
    expect(canonicalizeDiscoveredUrl("https://example.com/a?utm_campaign=x&b=1#section")).toBe("https://example.com/a?b=1");
  });
  it("creates only source-grounded live claims and exposes LIVE/PARTIAL failure provenance", async () => {
    const search = new FakeProvider<{ query: string }, { results: Array<{ title: string; url: string; snippet?: string }> }>("search", { results: [{ title: "Agency report", url: "https://agency.gov/report" }, { title: "Agency alias", url: "https://agency.gov/alternate" }, { title: "Reuters coverage", url: "https://reuters.com/story" }] }) as SearchProvider;
    const fetcher = new FakeProvider<{ url: string }, { url: string; finalUrl: string; contentType: string; body: string; statusCode: number; fetchedAt: string }>("fetch", (call) => ({ url: call.input.url, finalUrl: call.input.url, contentType: "text/html", body: "<html></html>", statusCode: 200, fetchedAt: "2025-01-01T00:00:00.000Z" })) as SourceFetcher;
    const parser = new FakeProvider<{ url: string; contentType: string; body: string }, { title: string | null; author: string | null; publishedAt: string | null; canonicalUrl: string; text: string; headings: string[] }>("parse", (call) => ({ title: call.input.url.includes("agency") ? "Agency report" : "Reuters coverage", author: null, publishedAt: "2024-01-01T00:00:00.000Z", canonicalUrl: call.input.url.includes("alternate") ? "https://agency.gov/report" : call.input.url, text: call.input.url.includes("agency") ? "In 2023 the Topic agency reported 30 million units through the system.".repeat(4) : "In 2023 Reuters reported that the Topic system handled 30 million units.".repeat(4), headings: [] })) as SourceParser;
    const gate = new ProviderPolicyGate(true); const live = await new LiveWebResearchProvider(search, fetcher, parser, gate).invoke({ projectId: "project", operation: "research", input: { topicTitle: "Topic", topicAngle: "angle", queries: ["query"] } });
    expect(live.provenance).toMatchObject({ researchMode: "LIVE", liveSourceCount: 2, fixtureSourceCount: 0 }); expect(live.sources.every((source) => source.url.startsWith("https://"))).toBe(true); expect(live.claims.length).toBeGreaterThan(0); expect(live.claims.every((claim) => claim.links[0]?.evidenceExcerpt === claim.claimText && claim.links[0]?.sourceKey.startsWith("live-"))).toBe(true);
    const unavailable = new FakeProvider<{ query: string }, { results: Array<{ title: string; url: string; snippet?: string }> }>("empty-search", { results: [] }) as SearchProvider;
    await expect(new LiveWebResearchProvider(unavailable, fetcher, parser, gate).invoke({ projectId: "project", operation: "research", input: { topicTitle: "Topic", topicAngle: "angle", queries: ["query"] } })).rejects.toMatchObject({ code: "LIVE_RESEARCH_UNAVAILABLE" });
    const paidSearch = new FakeProvider<{ query: string }, { results: Array<{ title: string; url: string; snippet?: string }> }>("paid-search", { results: [] }, "PAID") as SearchProvider;
    await expect(new LiveWebResearchProvider(paidSearch, fetcher, parser, gate).invoke({ projectId: "project", operation: "research", input: { topicTitle: "Topic", topicAngle: "angle", queries: ["query"] } })).rejects.toMatchObject({ code: "LIVE_RESEARCH_UNAVAILABLE" }); expect((paidSearch as unknown as { calls: unknown[] }).calls).toHaveLength(0);
  });
  it("does not allow a paid research adapter through FREE_MODE", async () => {
    const paid = new FakeProvider<ResearchProviderRequest, ResearchProviderResult>("paid-research", fixture, "PAID");
    await expect(new ProviderPolicyGate(true).invoke(paid, { projectId: "project", operation: "research", input: { topicTitle: "topic", topicAngle: "angle", queries: [] } })).rejects.toMatchObject({ code: "PAID_PROVIDER_BLOCKED" });
    expect(paid.calls).toHaveLength(0);
  });
  it("rejects non-public fetch targets before network access and parses bounded HTML locally", async () => {
    expect(() => assertSafePublicHttpUrl("http://localhost:3000/private")).toThrow(/non-public/);
    expect(() => assertSafePublicHttpUrl("http://127.0.0.1/private")).toThrow(/non-public/);
    expect(() => assertSafePublicHttpUrl("http://10.0.0.4/private")).toThrow(/non-public/);
    expect(() => assertSafePublicHttpUrl("http://169.254.169.254/latest/meta-data")).toThrow(/non-public/);
    expect(() => assertSafePublicHttpUrl("http://[::1]/private")).toThrow(/non-public/);
    expect(() => assertSafePublicHttpUrl("http://[fc00::1]/private")).toThrow(/non-public/);
    expect(() => assertSafePublicHttpUrl("file:///private")).toThrow(/non-public|HTTP/);
    expect(assertSafePublicHttpUrl("https://example.com/document").hostname).toBe("example.com");
    const parsed = await new HtmlSourceParser().invoke({ projectId: "project", operation: "parse", input: { url: "https://example.com/article", contentType: "text/html", body: "<html><head><title> A title </title><meta name='author' content='Ada'><link rel='canonical' href='/canonical'></head><body><nav>ignore</nav><h1>Heading</h1><p>Readable <b>text</b></p><script>ignore()</script>" } });
    expect(parsed).toMatchObject({ title: "A title", author: "Ada", canonicalUrl: "https://example.com/canonical", headings: ["Heading"] }); expect(parsed.text).toContain("Readable text"); expect(parsed.text).not.toContain("ignore");
    expect(() => new SafeHttpSourceFetcher({ timeoutMs: 0 })).toThrow(/positive/); expect(() => new SafeHttpSourceFetcher({ maxBytes: -1 })).toThrow(/positive/); expect(() => new SafeHttpSourceFetcher({ maxRedirects: 6 })).toThrow(/no greater/);
  });
});

describe("research persistence and pipeline", () => {
  it("requires the exact approved project topic, is idempotent, persists a structured brief, and completes the state transition", async () => {
    const { database, project, topic, service, worker } = setup();
    const first = service.enqueueResearch({ projectId: project.id, topicCandidateId: topic.id, idempotencyKey: "research:one" });
    const duplicate = service.enqueueResearch({ projectId: project.id, topicCandidateId: topic.id, idempotencyKey: "research:one" });
    expect(duplicate.job.id).toBe(first.job.id); expect(database.getProject(project.id).status).toBe("RESEARCHING");
    await worker.runOnce();
    const sources = database.listResearchSources(project.id); const claims = database.listClaims(project.id); const links = database.listClaimSourceLinks(project.id); const brief = database.getResearchBrief(project.id);
    expect(database.getProject(project.id).status).toBe("RESEARCH_COMPLETE"); expect(sources).toHaveLength(3); expect(claims).toHaveLength(3); expect(links).toHaveLength(4); expect(brief).toMatchObject({ topicCandidateId: topic.id, sourceIds: expect.arrayContaining([sources[0]!.id]), unverifiedClaimIds: expect.arrayContaining([claims.find((claim) => claim.claimText.includes("unsupported"))!.id]), conflictingClaimIds: expect.arrayContaining([claims.find((claim) => claim.claimText.includes("began"))!.id]), provenance: { researchMode: "FIXTURE", provider: "local-research-fixture", sourceCount: 3, liveSourceCount: 0, fixtureSourceCount: 3, completedAt: expect.any(String), failures: [] } });
    expect(brief?.entities[0]?.sourceIds).toEqual([sources.find((source) => source.title === "Annual filing")!.id]); expect(brief?.timeline[0]?.sourceIds).toEqual([sources.find((source) => source.title === "Regulator filing")!.id]); expect(claims.find((claim) => claim.claimText.includes("30 million"))?.extractedNumbers.every((number) => number.sourceId === sources.find((source) => source.title === "Regulator filing")!.id)).toBe(true);
    expect(claims.find((claim) => claim.claimText.includes("30 million"))?.verificationStatus).toBe("VERIFIED"); expect(claims.find((claim) => claim.claimText.includes("unsupported"))?.verificationStatus).toBe("UNVERIFIED");
    expect(database.listResearchQcWarnings(project.id).map((warning) => warning.kind)).toEqual(expect.arrayContaining(["UNSUPPORTED_CLAIM", "CONTRADICTORY_CLAIM", "NUMERIC_CONFLICT", "DATE_CONFLICT", "MISSING_PUBLICATION_DATE"]));
    expect(database.listActivity(project.id).map((activity) => activity.eventType)).toEqual(expect.arrayContaining(["RESEARCH_JOB_QUEUED", "RESEARCH_STARTED", "RESEARCH_SOURCES_PERSISTED", "RESEARCH_CLAIMS_EXTRACTED", "RESEARCH_BRIEF_COMPLETED"]));
    const sourceCount = sources.length; const claimCount = claims.length; const warningCount = database.listResearchQcWarnings(project.id).length;
    await expect(new ResearchHandler(database, new FixtureResearchProvider(fixture), new ProviderPolicyGate(true)).execute(first.job)).resolves.toMatchObject({ researchBriefId: brief!.id, reused: true });
    expect(database.listResearchSources(project.id)).toHaveLength(sourceCount); expect(database.listClaims(project.id)).toHaveLength(claimCount); expect(database.listResearchQcWarnings(project.id)).toHaveLength(warningCount);
    database.close();
  });
  it("rejects arbitrary or cross-project source linkage", () => {
    const { database, project, topic } = setup(); const source = database.createResearchSource({ projectId: project.id, topicCandidateId: topic.id, title: "source", publisher: "publisher", url: "https://research-fixture.test/one#fragment", sourceType: "OFFICIAL", credibilityScore: 88, retrievalMethod: "FIXTURE" });
    expect(source.url).toBe("https://research-fixture.test/one");
    const otherChannel = database.createChannel({ name: "other" }); const otherProject = database.createProject({ channelId: otherChannel.id }); const otherTopic = database.createTopicCandidate({ channelId: otherChannel.id, projectId: otherProject.id, batchId: "other", title: "Other", alternateTitles: [], contentPillar: "GLOBAL_SYSTEMS", angle: "other", hook: "hook", whyInteresting: "interesting", targetViewer: "viewer", evergreenScore: 1, viralPotential: 1, curiosityScore: 1, audienceSize: 1, businessValue: 1, visualPotential: 1, competitionRisk: 1, researchDifficulty: 1, overallScore: 1, generationRationale: "test" });
    const claim = database.createClaim({ projectId: otherProject.id, topicCandidateId: otherTopic.id, claimText: "Other claim", claimType: "FACT", importance: "LOW", confidence: 0, verificationStatus: "UNVERIFIED" });
    expect(() => database.createClaimSourceLink({ claimId: claim.id, sourceId: source.id, supportType: "SUPPORTS", confidence: 50 })).toThrow(/same project/);
    expect(() => database.createResearchSource({ projectId: project.id, topicCandidateId: topic.id, title: "bad", publisher: "bad", url: "file:///private", sourceType: "OTHER", credibilityScore: 0, retrievalMethod: "FIXTURE" })).toThrow(/http or https/);
    expect(() => database.createResearchSource({ projectId: project.id, topicCandidateId: topic.id, title: "bad score", publisher: "bad", url: "https://research-fixture.test/bad-score", sourceType: "OTHER", credibilityScore: 101, retrievalMethod: "FIXTURE" })).toThrow(/between 0 and 100/);
    database.close();
  });
  it("does not enqueue research without the approved candidate configured on the project", () => {
    const { database, project, topic, service } = setup(); const wrong = database.createTopicCandidate({ channelId: project.channelId, projectId: project.id, batchId: "wrong", title: "Wrong", alternateTitles: [], contentPillar: "GLOBAL_SYSTEMS", angle: "wrong", hook: "hook", whyInteresting: "interesting", targetViewer: "viewer", evergreenScore: 1, viralPotential: 1, curiosityScore: 1, audienceSize: 1, businessValue: 1, visualPotential: 1, competitionRisk: 1, researchDifficulty: 1, overallScore: 1, generationRationale: "test" });
    expect(() => service.enqueueResearch({ projectId: project.id, topicCandidateId: wrong.id, idempotencyKey: "research:wrong" })).toThrow(/metadata/);
    expect(() => service.enqueueResearch({ projectId: project.id, topicCandidateId: topic.id, idempotencyKey: "research:right" })).not.toThrow(); database.close();
  });
  it("does not leak a globally matching idempotency job across project or topic scope", () => {
    const { database, project, topic, service } = setup(); service.enqueueResearch({ projectId: project.id, topicCandidateId: topic.id, idempotencyKey: "research:shared" });
    const otherChannel = database.createChannel({ name: "other scope" }); const otherProject = database.createProject({ channelId: otherChannel.id }); const otherTopic = database.createTopicCandidate({ channelId: otherChannel.id, projectId: otherProject.id, batchId: "other-scope", title: "Other approved topic", alternateTitles: [], contentPillar: "GLOBAL_SYSTEMS", angle: "other", hook: "hook", whyInteresting: "interesting", targetViewer: "viewer", evergreenScore: 1, viralPotential: 1, curiosityScore: 1, audienceSize: 1, businessValue: 1, visualPotential: 1, competitionRisk: 1, researchDifficulty: 1, overallScore: 1, generationRationale: "test" }); database.updateTopicCandidateStatus(otherTopic.id, "APPROVED"); database.setProjectTopic(otherProject.id, otherTopic.title, otherTopic.id);
    expect(() => service.enqueueResearch({ projectId: otherProject.id, topicCandidateId: otherTopic.id, idempotencyKey: "research:shared" })).toThrow(/Idempotency key belongs/);
    database.close();
  });
});
