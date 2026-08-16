import { FactoryError, type ISODateTime, type Metadata } from "@factory/shared";

export const videoProjectStatuses = [
  "IDEA", "RESEARCHING", "RESEARCH_COMPLETE", "SCRIPTING", "SCRIPT_REVIEW", "STORYBOARDING",
  "GENERATING_ASSETS", "GENERATING_VOICE", "RENDERING", "QUALITY_CHECK", "READY_FOR_REVIEW",
  "APPROVED", "UPLOAD_READY", "UPLOADED", "PUBLISHED", "FAILED"
] as const;
export type VideoProjectStatus = (typeof videoProjectStatuses)[number];

export const jobStatuses = ["QUEUED", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED"] as const;
export type JobStatus = (typeof jobStatuses)[number];
export type JobKind = "PIPELINE_STAGE" | "MAINTENANCE";

export const topicCandidateStatuses = ["GENERATED", "APPROVED", "REJECTED", "SUPERSEDED"] as const;
export type TopicCandidateStatus = (typeof topicCandidateStatuses)[number];
export const contentPillars = ["HIDDEN_BUSINESS_MODELS", "GLOBAL_SYSTEMS", "CORPORATE_MYSTERY", "WEIRD_ECONOMICS"] as const;
export type ContentPillar = (typeof contentPillars)[number];
export const researchSourceTypes = ["OFFICIAL", "REGULATORY", "COMPANY_FILING", "GOVERNMENT", "ACADEMIC", "REPUTABLE_NEWS", "INDUSTRY_REPORT", "SECONDARY", "OTHER"] as const;
export type ResearchSourceType = (typeof researchSourceTypes)[number];
export const researchSourceStatuses = ["RETRIEVED", "FAILED", "SKIPPED"] as const;
export type ResearchSourceStatus = (typeof researchSourceStatuses)[number];
export const claimTypes = ["FACT", "NUMERIC", "DATE", "MECHANISM", "ENTITY"] as const;
export type ClaimType = (typeof claimTypes)[number];
export const claimImportances = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type ClaimImportance = (typeof claimImportances)[number];
export const claimVerificationStatuses = ["VERIFIED", "SUPPORTED", "PARTIALLY_SUPPORTED", "CONFLICTING", "UNVERIFIED", "REJECTED"] as const;
export type ClaimVerificationStatus = (typeof claimVerificationStatuses)[number];
export const claimSupportTypes = ["SUPPORTS", "CONTRADICTS", "MENTIONS", "BACKGROUND"] as const;
export type ClaimSupportType = (typeof claimSupportTypes)[number];
export const researchWarningKinds = ["SINGLE_SOURCE_IMPORTANT_CLAIM", "LOW_CREDIBILITY_CRITICAL_CLAIM", "NUMERIC_CONFLICT", "DATE_CONFLICT", "MISSING_PUBLICATION_DATE", "SOURCE_RETRIEVAL_FAILED", "UNSUPPORTED_CLAIM", "CONTRADICTORY_CLAIM"] as const;
export type ResearchWarningKind = (typeof researchWarningKinds)[number];
export const researchModes = ["LIVE", "FIXTURE", "PARTIAL", "FAILED"] as const;
export type ResearchMode = (typeof researchModes)[number];
export const scriptStatuses = ["DRAFT", "REVIEWING", "APPROVED", "NEEDS_REVISION"] as const;
export type ScriptStatus = (typeof scriptStatuses)[number];
export const scriptSectionTypes = ["COLD_OPEN", "SETUP", "CONTEXT", "ESCALATION", "CORE_EXPLANATION", "TWIST_REVEAL", "CONSEQUENCES", "RESOLUTION", "FINAL_TAKEAWAY"] as const;
export type ScriptSectionType = (typeof scriptSectionTypes)[number];
export const scriptReviewDecisions = ["APPROVED", "REVISION_REQUIRED"] as const;
export type ScriptReviewDecision = (typeof scriptReviewDecisions)[number];
export const scriptCoverageStatuses = ["GROUNDED", "UNSUPPORTED", "CONFLICTING", "OMITTED"] as const;
export type ScriptCoverageStatus = (typeof scriptCoverageStatuses)[number];
export const scriptReviewIssueKinds = ["WEAK_HOOK", "SLOW_SECTION", "FILLER", "REPEATED_FACT", "UNSUPPORTED_CLAIM", "OVERSTATEMENT", "AI_CLICHE", "CONFUSING_EXPLANATION", "WEAK_TRANSITION", "MISSING_PAYOFF", "ABRUPT_ENDING"] as const;
export type ScriptReviewIssueKind = (typeof scriptReviewIssueKinds)[number];
export const storyboardStatuses = ["DRAFT", "COMPLETE", "NEEDS_REVIEW"] as const;
export type StoryboardStatus = (typeof storyboardStatuses)[number];
export const sceneVisualTypes = ["STOCK_VIDEO", "STOCK_IMAGE", "AI_IMAGE", "AI_VIDEO", "MAP", "CHART", "INFOGRAPHIC", "DOCUMENT", "SCREENSHOT", "KINETIC_TEXT", "ICON_ANIMATION", "B_ROLL"] as const;
export type SceneVisualType = (typeof sceneVisualTypes)[number];
export const storyboardWarningKinds = ["SCENE_TOO_LONG", "SCENE_TOO_SHORT", "MISSING_VISUAL_INTENT", "MISSING_FALLBACK", "REPEATED_VISUAL", "UNSUPPORTED_ON_SCREEN_FACT", "TIMELINE_GAP", "TIMELINE_OVERLAP", "NARRATION_COVERAGE_GAP", "MISSING_SCENE_NUMBER", "INVALID_VISUAL_TYPE"] as const;
export type StoryboardWarningKind = (typeof storyboardWarningKinds)[number];
export const assetStatuses = ["DISCOVERED", "DOWNLOADING", "READY", "REJECTED", "FAILED", "FALLBACK"] as const;
export type AssetStatus = (typeof assetStatuses)[number];
export const assetSceneStatuses = ["PENDING", "PROCESSING", "READY", "READY_WITH_FALLBACK", "FAILED"] as const;
export type AssetSceneStatus = (typeof assetSceneStatuses)[number];
export const voiceoverStatuses = ["PENDING", "PROCESSING", "READY", "FAILED"] as const;
export type VoiceoverStatus = (typeof voiceoverStatuses)[number];
export const voiceSegmentStatuses = ["PENDING", "PROCESSING", "READY", "FAILED"] as const;
export type VoiceSegmentStatus = (typeof voiceSegmentStatuses)[number];

export interface TopicScoreBreakdown {
  viralPotential: number;
  curiosityScore: number;
  audienceSize: number;
  evergreenScore: number;
  visualPotential: number;
  businessValue: number;
  competitionRisk: number;
}

export interface AuditFields { id: string; createdAt: ISODateTime; updatedAt: ISODateTime; version: number; metadata: Metadata; }
export interface Channel extends AuditFields { name: string; language: string; strategy: string | null; active: boolean; }
export interface VideoProject extends AuditFields { channelId: string; title: string | null; status: VideoProjectStatus; failureReason: string | null; }
export interface ActivityLog extends AuditFields { projectId: string; eventType: string; message: string; actor: string; fromStatus: VideoProjectStatus | null; toStatus: VideoProjectStatus | null; }
export interface PipelineJob extends AuditFields {
  projectId: string; kind: JobKind; stage: string; status: JobStatus; idempotencyKey: string;
  attempt: number; maxAttempts: number; availableAt: ISODateTime; leaseOwner: string | null; leaseExpiresAt: ISODateTime | null;
  error: string | null; payload: Metadata; result: Metadata | null; cancelledAt: ISODateTime | null;
}
export interface UsageRecord extends AuditFields { projectId: string; providerId: string; operation: string; costClass: "FREE" | "LOCAL" | "PAID"; estimatedCostUsd: number; actualCostUsd: number; units: number; }
export interface TopicCandidate extends AuditFields {
  channelId: string;
  projectId: string | null;
  batchId: string;
  status: TopicCandidateStatus;
  title: string;
  alternateTitles: string[];
  contentPillar: ContentPillar;
  angle: string;
  hook: string;
  whyInteresting: string;
  targetViewer: string;
  evergreenScore: number;
  viralPotential: number;
  curiosityScore: number;
  audienceSize: number;
  businessValue: number;
  visualPotential: number;
  competitionRisk: number;
  researchDifficulty: number;
  overallScore: number;
  generationRationale: string;
  duplicateOfCandidateId: string | null;
  duplicateOfProjectId: string | null;
  duplicateSimilarity: number;
  duplicatePenalty: number;
}
export interface ResearchSource extends AuditFields {
  projectId: string; topicCandidateId: string; title: string; publisher: string; url: string; sourceType: ResearchSourceType;
  publishedAt: ISODateTime | null; accessedAt: ISODateTime; author: string | null; language: string; credibilityScore: number;
  primarySource: boolean; retrievalMethod: string; status: ResearchSourceStatus; notes: string | null;
}
export interface ExtractedNumber { value: number; unit: string | null; currency: string | null; period: string | null; sourceId: string | null; }
export interface ResearchEntity { name: string; entityType: "COMPANY" | "PERSON" | "ORGANIZATION" | "PLACE" | "OTHER"; sourceIds: string[]; }
export interface ResearchTimelineEvent { date: string | null; event: string; sourceIds: string[]; }
export interface Claim extends AuditFields {
  projectId: string; topicCandidateId: string; claimText: string; claimType: ClaimType; importance: ClaimImportance; confidence: number;
  verificationStatus: ClaimVerificationStatus; extractedNumbers: ExtractedNumber[]; notes: string | null;
}
export interface ClaimSourceLink extends AuditFields { claimId: string; sourceId: string; supportType: ClaimSupportType; evidenceExcerpt: string | null; confidence: number; }
export interface ResearchQcWarning extends AuditFields { projectId: string; claimId: string | null; sourceId: string | null; kind: ResearchWarningKind; severity: "INFO" | "WARNING" | "ERROR"; message: string; }
export interface ResearchProvenance { researchMode: ResearchMode; provider: string; sourceCount: number; liveSourceCount: number; fixtureSourceCount: number; completedAt: ISODateTime; failures: string[]; }
export interface ResearchBrief extends AuditFields {
  projectId: string; topicCandidateId: string; timeline: ResearchTimelineEvent[]; keyFactClaimIds: string[]; keyNumbers: ExtractedNumber[];
  entities: ResearchEntity[]; businessMechanism: string; interestingContradictions: string[]; potentialHooks: string[]; potentialVisuals: string[];
  sourceIds: string[]; claimIds: string[]; unverifiedClaimIds: string[]; conflictingClaimIds: string[]; researchConfidence: number; provenance: ResearchProvenance;
}
export interface ScriptQualityScores { hookScore: number; pacingScore: number; curiosityScore: number; clarityScore: number; repetitionScore: number; aiClicheScore: number; factualRiskScore: number; overallScore: number; }
export interface ScriptClaimCoverage { claimId: string; importance: ClaimImportance; status: ScriptCoverageStatus; sectionIds: string[]; reason: string | null; factualRisk: "NONE" | "LOW_CONFIDENCE" | "CONFLICTING" | "UNSUPPORTED"; }
export interface Script extends AuditFields {
  projectId: string; topicCandidateId: string; researchBriefId: string; status: ScriptStatus; revision: number; revisionCount: number; currentVersion: number;
  title: string; titleWorkingCopy: string; narrativeAngle: string; outline: string[]; fullText: string; wordCount: number; estimatedWordCount: number; estimatedDurationSeconds: number; coverage: ScriptClaimCoverage[]; quality: ScriptQualityScores;
}
export interface ScriptSection extends AuditFields { scriptId: string; revision: number; sectionType: ScriptSectionType; orderIndex: number; heading: string; purpose: string; content: string; wordCount: number; estimatedDurationSeconds: number; claimIds: string[]; primaryClaimIds: string[]; transitionIntent: string; }
export interface ScriptReviewFinding { kind: ScriptReviewIssueKind; severity: "INFO" | "WARNING" | "ERROR"; sectionType: ScriptSectionType | null; claimId: string | null; message: string; }
export interface ScriptReview extends AuditFields { scriptId: string; revision: number; decision: ScriptReviewDecision; summary: string; scores: ScriptQualityScores; findings: ScriptReviewFinding[]; targetedRevision: string[]; }
export interface MapSpec { type: "LOCATION" | "ROUTE" | "GLOBAL_GROUNDING"; locations: string[]; route: string[]; labels: string[]; animationIntent: string; }
export interface ChartSpec { chartType: "BAR" | "LINE" | "TIMELINE" | "CALLOUT"; title: string; values: number[]; labels: string[]; unit: string | null; sourceClaimIds: string[]; animationIntent: string; }
export interface DocumentSpec { sourceId: string; documentTitle: string; highlightIntent: string; }
export interface Scene extends AuditFields { projectId: string; storyboardId: string; scriptId: string; scriptSectionId: string; sceneNumber: number; narrationText: string; startTimeEstimate: number; endTimeEstimate: number; durationEstimate: number; visualIntent: string; visualType: SceneVisualType; visualDescription: string; searchQueries: string[]; imagePrompt: string | null; videoPrompt: string | null; onScreenText: string[]; motionStyle: string; transitionIntent: string; chartSpec: ChartSpec | null; mapSpec: MapSpec | null; documentSpec: DocumentSpec | null; supportingClaimIds: string[]; assetPriority: number; fallbackVisualType: SceneVisualType; }
export interface StoryboardQualityScores { visualDiversity: number; visualRelevance: number; pacing: number; claimGrounding: number; assetFeasibility: number; narrativeCoverage: number; overallScore: number; }
export interface Storyboard extends AuditFields { projectId: string; scriptId: string; status: StoryboardStatus; totalDurationEstimate: number; sceneCount: number; averageSceneDuration: number; visualTypeDistribution: Partial<Record<SceneVisualType, number>>; quality: StoryboardQualityScores; }
export interface StoryboardQcWarning extends AuditFields { storyboardId: string; sceneId: string | null; kind: StoryboardWarningKind; severity: "INFO" | "WARNING" | "ERROR"; message: string; }
export interface Asset extends AuditFields { projectId: string; sceneId: string | null; assetType: SceneVisualType; provider: string; providerAssetId: string | null; sourceUrl: string | null; canonicalUrl: string | null; creator: string | null; licenseName: string | null; licenseUrl: string | null; attributionRequired: boolean; attributionText: string | null; retrievedAt: ISODateTime; localPath: string | null; mimeType: string | null; width: number | null; height: number | null; durationSeconds: number | null; fileSizeBytes: number | null; sha256: string | null; searchQuery: string | null; relevanceScore: number; qualityScore: number; licenseScore: number; overallAssetScore: number; status: AssetStatus; isFallback: boolean; fallbackReason: string | null; }
export interface AssetSceneCheckpoint extends AuditFields { projectId: string; sceneId: string; status: AssetSceneStatus; selectedAssetId: string | null; attempts: number; error: string | null; }
export interface VoiceoverTrack extends AuditFields {
  projectId: string; scriptId: string; status: VoiceoverStatus; providerId: string; voiceName: string;
  finalAudioPath: string | null; finalDurationMs: number | null; segmentCount: number; failedSegmentCount: number;
  narrationCoveragePercent: number; timelineGapMs: number; timelineOverlapMs: number; audioQc: Metadata | null;
}
export interface VoiceSegment extends AuditFields {
  projectId: string; voiceoverTrackId: string; orderIndex: number; status: VoiceSegmentStatus;
  sourceText: string; spokenText: string; audioPath: string | null; durationMs: number | null; attempts: number; error: string | null;
}
export interface SceneVoiceTiming extends AuditFields { projectId: string; voiceoverTrackId: string; sceneId: string; startMs: number; endMs: number; durationMs: number; }
export type RenderStatus = "PENDING" | "PROCESSING" | "READY" | "FAILED";
export interface RenderRun extends AuditFields { projectId: string; voiceoverTrackId: string; status: RenderStatus; finalVideoPath: string | null; durationMs: number | null; sceneCount: number; completedScenes: number; failedScenes: number; qc: Metadata | null; manifestPath: string | null; reportPath: string | null; }
export interface RenderSceneCheckpoint extends AuditFields { projectId: string; renderRunId: string; sceneId: string; status: RenderStatus; outputPath: string | null; durationMs: number | null; startFrame: number; endFrame: number; cacheKey: string; usedFallback: boolean; attempts: number; error: string | null; }

export const projectTransitionGraph: Readonly<Record<VideoProjectStatus, readonly VideoProjectStatus[]>> = {
  IDEA: ["RESEARCHING", "FAILED"], RESEARCHING: ["RESEARCH_COMPLETE", "FAILED"],
  RESEARCH_COMPLETE: ["SCRIPTING", "FAILED"], SCRIPTING: ["SCRIPT_REVIEW", "FAILED"],
  SCRIPT_REVIEW: ["STORYBOARDING", "SCRIPTING", "FAILED"], STORYBOARDING: ["GENERATING_ASSETS", "FAILED"],
  GENERATING_ASSETS: ["GENERATING_VOICE", "FAILED"], GENERATING_VOICE: ["RENDERING", "FAILED"],
  RENDERING: ["QUALITY_CHECK", "FAILED"], QUALITY_CHECK: ["READY_FOR_REVIEW", "RENDERING", "FAILED"],
  READY_FOR_REVIEW: ["APPROVED", "FAILED"], APPROVED: ["UPLOAD_READY", "FAILED"],
  UPLOAD_READY: ["UPLOADED", "FAILED"], UPLOADED: ["PUBLISHED", "FAILED"], PUBLISHED: [], FAILED: ["IDEA", "RESEARCHING", "SCRIPTING", "STORYBOARDING", "GENERATING_ASSETS", "GENERATING_VOICE", "RENDERING", "QUALITY_CHECK"]
};

export const canTransitionProject = (from: VideoProjectStatus, to: VideoProjectStatus): boolean => projectTransitionGraph[from].includes(to);
export const assertProjectTransition = (from: VideoProjectStatus, to: VideoProjectStatus): void => {
  if (!canTransitionProject(from, to)) throw new FactoryError("INVALID_PROJECT_TRANSITION", `Cannot transition project from ${from} to ${to}`, { from, to });
};
