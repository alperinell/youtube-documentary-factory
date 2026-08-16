import { FactoryError, type CostClass, type Metadata } from "@factory/shared";

export interface ProviderDescriptor { id: string; displayName: string; costClass: CostClass; enabled: boolean; }
export interface ProviderCall<TInput> { projectId: string; operation: string; input: TInput; estimatedCostUsd?: number; metadata?: Metadata; }
export interface ProviderUsage { projectId: string; providerId: string; operation: string; costClass: CostClass; estimatedCostUsd: number; actualCostUsd: number; units: number; metadata: Metadata; }
export interface UsageRecorder { record(usage: ProviderUsage): Promise<void> | void; }
export interface BaseProvider<TInput, TOutput> { readonly descriptor: ProviderDescriptor; invoke(call: ProviderCall<TInput>): Promise<TOutput>; }
export type LLMProvider = BaseProvider<{ prompt: string; system?: string }, { text: string }>;
/** Local/free and future LLM-backed topic idea generators share this narrow contract. */
export interface TopicGenerationRequest { count: number; contentPillars: string[]; seed?: string; }
export interface TopicGenerationProposal { title: string; alternateTitles: string[]; contentPillar: string; angle: string; hook: string; whyInteresting: string; targetViewer: string; evergreenScore: number; viralPotential: number; curiosityScore: number; audienceSize: number; businessValue: number; visualPotential: number; competitionRisk: number; researchDifficulty: number; generationRationale: string; }
export type TopicGenerationProvider = BaseProvider<TopicGenerationRequest, { candidates: TopicGenerationProposal[] }>;
export type SearchProvider = BaseProvider<{ query: string }, { results: Array<{ title: string; url: string; snippet?: string }> }>;
export interface SourceFetchResult { url: string; finalUrl: string; contentType: string; body: string; statusCode: number; fetchedAt: string; }
export type SourceFetcher = BaseProvider<{ url: string }, SourceFetchResult>;
export interface ParsedSourceContent { title: string | null; author: string | null; publishedAt: string | null; canonicalUrl: string; text: string; headings: string[]; }
export type SourceParser = BaseProvider<{ url: string; contentType: string; body: string }, ParsedSourceContent>;
export interface ResearchFixtureSource {
  key: string; title: string; publisher: string; url: string; sourceType: "OFFICIAL" | "REGULATORY" | "COMPANY_FILING" | "GOVERNMENT" | "ACADEMIC" | "REPUTABLE_NEWS" | "INDUSTRY_REPORT" | "SECONDARY" | "OTHER";
  publishedAt?: string; author?: string; language?: string; primarySource?: boolean; status?: "RETRIEVED" | "FAILED" | "SKIPPED"; notes?: string;
}
export interface ResearchFixtureClaimLink { sourceKey: string; supportType: "SUPPORTS" | "CONTRADICTS" | "MENTIONS" | "BACKGROUND"; evidenceExcerpt?: string; confidence?: number; }
export interface ResearchFixtureClaim { claimText: string; claimType: "FACT" | "NUMERIC" | "DATE" | "MECHANISM" | "ENTITY"; importance: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"; notes?: string; links: ResearchFixtureClaimLink[]; }
export interface ResearchProviderRequest { topicTitle: string; topicAngle: string; queries: string[]; }
export interface ResearchProviderProvenance { researchMode: "LIVE" | "FIXTURE" | "PARTIAL" | "FAILED"; provider: string; sourceCount: number; liveSourceCount: number; fixtureSourceCount: number; completedAt: string; failures: string[]; }
export interface ResearchProviderResult { sources: ResearchFixtureSource[]; claims: ResearchFixtureClaim[]; provenance?: ResearchProviderProvenance; businessMechanism?: string; potentialHooks?: string[]; potentialVisuals?: string[]; entities?: Array<{ name: string; entityType: "COMPANY" | "PERSON" | "ORGANIZATION" | "PLACE" | "OTHER"; sourceKeys: string[] }>; timeline?: Array<{ date?: string; event: string; sourceKeys: string[] }>; }
/** Coordinates local fixtures today and future search/fetch/parser or research adapters without leaking them into domain logic. */
export type ResearchProvider = BaseProvider<ResearchProviderRequest, ResearchProviderResult>;
export type ScriptProviderSectionType = "COLD_OPEN" | "SETUP" | "CONTEXT" | "ESCALATION" | "CORE_EXPLANATION" | "TWIST_REVEAL" | "CONSEQUENCES" | "RESOLUTION" | "FINAL_TAKEAWAY";
export interface ScriptProviderClaim { id: string; text: string; importance: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"; confidence: number; verificationStatus: "VERIFIED" | "SUPPORTED" | "PARTIALLY_SUPPORTED" | "CONFLICTING" | "UNVERIFIED" | "REJECTED"; }
export interface ScriptWritingRequest { topicTitle: string; topicAngle: string; businessMechanism: string; potentialHooks: string[]; claims: ScriptProviderClaim[]; targetWordCount: number; revision: number; targetedRevision?: string[]; }
export interface ScriptProviderSection { sectionType: ScriptProviderSectionType; heading: string; purpose?: string; content: string; claimIds: string[]; transitionIntent?: string; }
export interface ScriptWritingResult { title: string; sections: ScriptProviderSection[]; }
export interface ScriptReviewRequest { topicTitle: string; fullText: string; sections: ScriptProviderSection[]; claims: ScriptProviderClaim[]; revision: number; }
export interface ScriptReviewFinding { kind: "WEAK_HOOK" | "SLOW_SECTION" | "FILLER" | "REPEATED_FACT" | "UNSUPPORTED_CLAIM" | "OVERSTATEMENT" | "AI_CLICHE" | "CONFUSING_EXPLANATION" | "WEAK_TRANSITION" | "MISSING_PAYOFF" | "ABRUPT_ENDING"; severity: "INFO" | "WARNING" | "ERROR"; sectionType: ScriptProviderSectionType | null; claimId?: string; message: string; }
export interface ScriptReviewResult { decision: "APPROVED" | "REVISION_REQUIRED"; summary: string; findings: ScriptReviewFinding[]; targetedRevision: string[]; }
export type ScriptWriterProvider = BaseProvider<ScriptWritingRequest, ScriptWritingResult>;
export type ScriptReviewerProvider = BaseProvider<ScriptReviewRequest, ScriptReviewResult>;
export type StoryboardVisualType = "STOCK_VIDEO" | "STOCK_IMAGE" | "AI_IMAGE" | "AI_VIDEO" | "MAP" | "CHART" | "INFOGRAPHIC" | "DOCUMENT" | "SCREENSHOT" | "KINETIC_TEXT" | "ICON_ANIMATION" | "B_ROLL";
export interface StoryboardProviderSection { id: string; heading: string; content: string; claimIds: string[]; transitionIntent: string; }
export interface StoryboardProviderClaim { id: string; text: string; claimType: "FACT" | "NUMERIC" | "DATE" | "MECHANISM" | "ENTITY"; confidence: number; verificationStatus: "VERIFIED" | "SUPPORTED" | "PARTIALLY_SUPPORTED" | "CONFLICTING" | "UNVERIFIED" | "REJECTED"; numbers: Array<{ value: number; unit: string | null; currency: string | null; period: string | null }>; sourceIds: string[]; }
export interface StoryboardGenerationRequest { scriptId: string; topicTitle: string; wordsPerMinute: number; sections: StoryboardProviderSection[]; claims: StoryboardProviderClaim[]; sourceDocuments: Array<{ id: string; title: string; primarySource: boolean }>; }
export interface StoryboardSceneProposal { scriptSectionId: string; narrationText: string; supportingClaimIds: string[]; visualIntent: string; visualType: StoryboardVisualType; visualDescription: string; searchQueries: string[]; imagePrompt?: string; videoPrompt?: string; onScreenText: string[]; motionStyle: string; transitionIntent: string; chartSpec?: { chartType: "BAR" | "LINE" | "TIMELINE" | "CALLOUT"; title: string; values: number[]; labels: string[]; unit: string | null; sourceClaimIds: string[]; animationIntent: string }; mapSpec?: { type: "LOCATION" | "ROUTE" | "GLOBAL_GROUNDING"; locations: string[]; route: string[]; labels: string[]; animationIntent: string }; documentSpec?: { sourceId: string; documentTitle: string; highlightIntent: string }; assetPriority: number; fallbackVisualType: StoryboardVisualType; }
export type StoryboardProvider = BaseProvider<StoryboardGenerationRequest, { scenes: StoryboardSceneProposal[] }>;
export interface AssetCandidate { providerAssetId: string; sourceUrl: string; canonicalUrl: string; downloadUrl?: string; title: string; description?: string; creator?: string; licenseName?: string; licenseUrl?: string; attributionText?: string; attributionRequired?: boolean; mimeType?: string; width?: number; height?: number; durationSeconds?: number; fileSizeBytes?: number; }
export interface AssetSearchRequest { query: string; limit?: number; mediaType?: "VIDEO" | "IMAGE" | "DOCUMENT"; }
export type StockVideoProvider = BaseProvider<AssetSearchRequest, { assets: AssetCandidate[] }>;
export type StockImageProvider = BaseProvider<AssetSearchRequest, { assets: AssetCandidate[] }>;
export type DocumentAssetProvider = BaseProvider<AssetSearchRequest, { assets: AssetCandidate[] }>;
export type ImageGenerationProvider = BaseProvider<{ prompt: string }, { imagePath: string }>;
export type VideoGenerationProvider = BaseProvider<{ prompt: string }, { videoPath: string }>;
export interface TTSRequest { text: string; voice?: string; outputPath: string; rate?: number; }
export interface TTSResult { audioPath: string; durationMs?: number; }
/** Text-to-speech adapters must write only to the caller-provided local output path. */
export type TTSProvider = BaseProvider<TTSRequest, TTSResult>;
export type MusicProvider = BaseProvider<{ mood: string; durationMs: number }, { audioPath: string; license: string }>;
export type YouTubeProvider = BaseProvider<{ title: string; description: string; filePath: string }, { uploadId: string }>;
export type AnalyticsProvider = BaseProvider<{ channelExternalId: string }, { metrics: Metadata }>;

export class ProviderPolicyGate {
  constructor(private readonly freeMode: boolean, private readonly recorder?: UsageRecorder) {}
  async invoke<TInput, TOutput>(provider: BaseProvider<TInput, TOutput>, call: ProviderCall<TInput>): Promise<TOutput> {
    const { descriptor } = provider;
    if (!descriptor.enabled) throw new FactoryError("PROVIDER_DISABLED", `Provider ${descriptor.id} is disabled`, { providerId: descriptor.id });
    if (this.freeMode && descriptor.costClass === "PAID") throw new FactoryError("PAID_PROVIDER_BLOCKED", `Paid provider ${descriptor.id} is blocked by FREE_MODE`, { providerId: descriptor.id, freeMode: true });
    const estimatedCostUsd = call.estimatedCostUsd ?? 0;
    const output = await provider.invoke(call);
    await this.recorder?.record({ projectId: call.projectId, providerId: descriptor.id, operation: call.operation, costClass: descriptor.costClass, estimatedCostUsd, actualCostUsd: estimatedCostUsd, units: 1, metadata: call.metadata ?? {} });
    return output;
  }
}

export class DisabledProvider<TInput, TOutput> implements BaseProvider<TInput, TOutput> {
  readonly descriptor: ProviderDescriptor;
  constructor(id: string, costClass: CostClass = "LOCAL") { this.descriptor = { id, displayName: id, costClass, enabled: false }; }
  async invoke(_call: ProviderCall<TInput>): Promise<TOutput> { throw new FactoryError("PROVIDER_DISABLED", `Provider ${this.descriptor.id} is disabled`, { providerId: this.descriptor.id }); }
}

export class FakeProvider<TInput, TOutput> implements BaseProvider<TInput, TOutput> {
  readonly descriptor: ProviderDescriptor;
  readonly calls: ProviderCall<TInput>[] = [];
  constructor(id: string, private readonly response: TOutput | ((call: ProviderCall<TInput>) => TOutput | Promise<TOutput>), costClass: CostClass = "FREE") { this.descriptor = { id, displayName: id, costClass, enabled: true }; }
  async invoke(call: ProviderCall<TInput>): Promise<TOutput> { this.calls.push(call); return typeof this.response === "function" ? (this.response as (value: ProviderCall<TInput>) => TOutput | Promise<TOutput>)(call) : this.response; }
}

export class ProviderRegistry {
  private readonly providers = new Map<string, BaseProvider<unknown, unknown>>();
  register<TInput, TOutput>(provider: BaseProvider<TInput, TOutput>): void { if (this.providers.has(provider.descriptor.id)) throw new FactoryError("DUPLICATE_PROVIDER", `Provider ${provider.descriptor.id} already registered`); this.providers.set(provider.descriptor.id, provider as BaseProvider<unknown, unknown>); }
  get<TInput, TOutput>(id: string): BaseProvider<TInput, TOutput> { const provider = this.providers.get(id); if (!provider) throw new FactoryError("PROVIDER_NOT_FOUND", `Provider ${id} is not registered`, { providerId: id }); return provider as BaseProvider<TInput, TOutput>; }
  list(): ProviderDescriptor[] { return [...this.providers.values()].map((provider) => provider.descriptor); }
}
