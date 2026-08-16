"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

type ProjectSummary = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
};

type TopicCandidate = {
  id: string;
  status: "GENERATED" | "APPROVED" | "REJECTED" | "SUPERSEDED";
  title: string;
  alternateTitles: string[];
  contentPillar: string;
  angle: string;
  hook: string;
  evergreenScore: number;
  viralPotential: number;
  curiosityScore: number;
  visualPotential: number;
  overallScore: number;
  duplicateSimilarity: number;
  duplicatePenalty: number;
  createdAt: string;
};

type JobSummary = { id: string; status: string; stage?: string | null; error?: string | null };
type ApiError = { error?: { message?: string } };
type ResearchWarning = { code?: string; message: string; severity?: string };
type ResearchSource = { id: string; title: string; publisher?: string | null; url: string; sourceType: string; credibilityScore: number; primarySource?: boolean; status?: string };
type ResearchClaim = { id: string; claimText: string; importance?: string | number; confidence: number; verificationStatus: string; supportingSourceIds?: string[]; contradictingSourceIds?: string[] };
type ResearchBrief = {
  timeline?: string[];
  keyFacts?: string[];
  keyNumbers?: Array<string | { value?: string | number; unit?: string; currency?: string; period?: string }>;
  entities?: string[];
  businessMechanism?: string | string[];
  contradictions?: string[];
  potentialHooks?: string[];
  potentialVisuals?: string[];
  researchConfidence?: number;
};
type ResearchProvenance = {
  mode: "LIVE" | "FIXTURE" | "PARTIAL" | "FAILED";
  provider: string | null;
  totalSources: number;
  liveSources: number;
  fixtureSources: number;
  completedAt: string | null;
  diagnostics: string[];
};
type ConfiguredResearchMode = "FIXTURE" | "LIVE";
type ResearchSnapshot = { topic: { id: string; title: string } | null; job?: JobSummary | null; configuredResearchMode?: ConfiguredResearchMode; provenance?: ResearchProvenance | null; brief: ResearchBrief | null; sources: ResearchSource[]; claims: ResearchClaim[]; warnings: ResearchWarning[] };
type ScriptSectionData = { id: string; heading: string; body: string; supportingClaimIds: string[]; warnings: string[] };
type ScriptQuality = { overall: number; hook: number; pacing: number; curiosity: number; clarity: number; factualRisk: number; aiCliche: number };
type ScriptDraft = { id: string; status: "DRAFTING" | "REVIEWING" | "REVISING" | "COMPLETE" | "FAILED"; title: string; durationSeconds: number; wordCount: number; revisionCount: number; quality: ScriptQuality; failureReason?: string | null };
type ScriptSnapshot = { job?: JobSummary | null; script: ScriptDraft | null; sections: ScriptSectionData[]; warnings: string[] };
type StoryboardWarning = { code?: string; message: string; severity?: string };
type StoryboardScene = { id: string; sceneNumber: number; startSeconds: number; endSeconds: number; durationSeconds: number; narration: string; visualIntent: string; visualType: string; visualDescription: string; searchQueries: string[]; onScreenText: string[]; fallbackVisualType: string; warnings: string[] };
type StoryboardDraft = { id: string; status: "DRAFTING" | "REVIEWING" | "COMPLETE" | "FAILED"; totalDurationSeconds: number; averageSceneDurationSeconds: number; sceneCount: number; overallScore: number; visualDistribution: Record<string, number>; failureReason?: string | null };
type StoryboardSnapshot = { job?: JobSummary | null; storyboard: StoryboardDraft | null; scenes: StoryboardScene[]; warnings: StoryboardWarning[] };
type AssetScene = {
  sceneId: string;
  sceneNumber: number;
  visualType: string;
  status: "READY" | "READY_WITH_FALLBACK" | "FAILED" | "PENDING";
  selectedAsset?: { id: string; title: string; provider: string; sourceUrl?: string | null; relevanceScore: number; qualityScore: number; license: string; localPreviewPath?: string | null } | null;
  fallbackUsed: boolean;
};
type AssetSummary = {
  sceneCount: number;
  readyScenes: number;
  fallbackScenes: number;
  failedScenes: number;
  coveragePercent: number;
  averageRelevanceScore?: number | null;
  averageQualityScore?: number | null;
  licensingCoveragePercent?: number | null;
  localFileCount?: number | null;
  diskUsageBytes?: number | null;
  externalCost?: number | null;
};
type AssetFactorySnapshot = { job?: JobSummary | null; status?: string | null; summary: AssetSummary | null; scenes: AssetScene[]; failureReason?: string | null };
type VoiceoverSegment = { id: string; orderIndex: number; status: string; sourceText: string; spokenText: string; audioPath?: string | null; durationMs?: number | null; attempts: number; error?: string | null };
type VoiceoverTiming = { sceneId: string; sceneNumber: number; startMs: number; endMs: number; durationMs: number };
type VoiceoverQc = { passed?: boolean; status?: string; warnings?: string[]; diagnostics?: string[]; errors?: string[]; [key: string]: unknown };
type VoiceoverTrack = { id: string; status: string; providerId: string; voiceName: string; finalAudioPath?: string | null; finalDurationMs?: number | null; segmentCount: number; failedSegmentCount: number; narrationCoveragePercent: number; timelineGapMs: number; timelineOverlapMs: number; audioQc?: VoiceoverQc | null; pronunciationOverrides?: Record<string, string> | string[] | null; externalCost?: number | null };
type VoiceoverSnapshot = { job?: JobSummary | null; voiceover: VoiceoverTrack | null; segments: VoiceoverSegment[]; sceneTimings: VoiceoverTiming[]; pronunciationOverrides?: string[]; failureReason?: string | null };
type RenderCheckpoint = { sceneId: string; sceneNumber?: number; status: string; stage?: string | null; error?: string | null; outputPath?: string | null };
type RenderQc = { status?: string; passed?: boolean; warnings?: string[]; errors?: string[]; [key: string]: unknown };
type RenderSnapshot = { render: { status: string; finalVideoPath?: string | null; durationMs?: number | null; sceneCount: number; completedScenes: number; failedScenes: number; qc?: RenderQc | null; manifestPath?: string | null; reportPath?: string | null } | null; checkpoints: RenderCheckpoint[]; report?: { warnings?: string[]; [key: string]: unknown } | null; job?: JobSummary | null; failureReason?: string | null };

const statusLabel = (status: string) => status.toLowerCase().replaceAll("_", " ");

export function ProjectDashboard() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [candidateCount, setCandidateCount] = useState(20);
  const [candidates, setCandidates] = useState<TopicCandidate[]>([]);
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [candidateAction, setCandidateAction] = useState<string | null>(null);
  const [job, setJob] = useState<JobSummary | null>(null);
  const [research, setResearch] = useState<ResearchSnapshot | null>(null);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchJob, setResearchJob] = useState<JobSummary | null>(null);
  const [script, setScript] = useState<ScriptSnapshot | null>(null);
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptJob, setScriptJob] = useState<JobSummary | null>(null);
  const [storyboard, setStoryboard] = useState<StoryboardSnapshot | null>(null);
  const [storyboardLoading, setStoryboardLoading] = useState(false);
  const [storyboardJob, setStoryboardJob] = useState<JobSummary | null>(null);
  const [assets, setAssets] = useState<AssetFactorySnapshot | null>(null);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [assetsJob, setAssetsJob] = useState<JobSummary | null>(null);
  const [voiceover, setVoiceover] = useState<VoiceoverSnapshot | null>(null);
  const [voiceoverLoading, setVoiceoverLoading] = useState(false);
  const [voiceoverJob, setVoiceoverJob] = useState<JobSummary | null>(null);
  const [render, setRender] = useState<RenderSnapshot | null>(null);
  const [renderLoading, setRenderLoading] = useState(false);
  const [renderJob, setRenderJob] = useState<JobSummary | null>(null);

  const loadProjects = useCallback(async () => {
    try {
      const response = await fetch("/api/projects", { cache: "no-store" });
      if (!response.ok) throw new Error("Projects could not be loaded.");
      const loaded = (await response.json()) as ProjectSummary[];
      setProjects(loaded);
      setSelectedProjectId((current) => current && loaded.some((project) => project.id === current) ? current : (loaded[0]?.id ?? ""));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const loadCandidates = useCallback(async (projectId = selectedProjectId) => {
    if (!projectId) {
      setCandidates([]);
      return;
    }
    const response = await fetch(`/api/projects/${projectId}/topics`, { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(payload.error?.message ?? "Ideas could not be loaded.");
    }
    setCandidates((await response.json()) as TopicCandidate[]);
  }, [selectedProjectId]);

  useEffect(() => {
    void loadCandidates().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Ideas could not be loaded."));
  }, [loadCandidates]);

  const loadResearch = useCallback(async (projectId = selectedProjectId) => {
    if (!projectId) {
      setResearch(null);
      setResearchJob(null);
      return;
    }
    const response = await fetch(`/api/projects/${projectId}/research`, { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(payload.error?.message ?? "Research could not be loaded.");
    }
    const snapshot = (await response.json()) as ResearchSnapshot;
    setResearch(snapshot);
    setResearchJob(snapshot.job ?? null);
  }, [selectedProjectId]);

  useEffect(() => {
    void loadResearch().catch(() => setResearch(null));
  }, [loadResearch]);

  const loadScript = useCallback(async (projectId = selectedProjectId) => {
    if (!projectId) {
      setScript(null);
      setScriptJob(null);
      return;
    }
    const response = await fetch(`/api/projects/${projectId}/script`, { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(payload.error?.message ?? "Script could not be loaded.");
    }
    const snapshot = (await response.json()) as ScriptSnapshot;
    setScript(snapshot);
    setScriptJob(snapshot.job ?? null);
  }, [selectedProjectId]);

  useEffect(() => {
    void loadScript().catch(() => setScript(null));
  }, [loadScript]);

  const loadStoryboard = useCallback(async (projectId = selectedProjectId) => {
    if (!projectId) {
      setStoryboard(null);
      setStoryboardJob(null);
      return;
    }
    const response = await fetch(`/api/projects/${projectId}/storyboard`, { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(payload.error?.message ?? "Storyboard could not be loaded.");
    }
    const snapshot = (await response.json()) as StoryboardSnapshot;
    setStoryboard(snapshot);
    setStoryboardJob(snapshot.job ?? null);
  }, [selectedProjectId]);

  useEffect(() => {
    void loadStoryboard().catch(() => setStoryboard(null));
  }, [loadStoryboard]);

  const loadAssets = useCallback(async (projectId = selectedProjectId) => {
    if (!projectId) {
      setAssets(null);
      setAssetsJob(null);
      return;
    }
    const response = await fetch(`/api/projects/${projectId}/assets`, { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(payload.error?.message ?? "Assets could not be loaded.");
    }
    const snapshot = (await response.json()) as AssetFactorySnapshot;
    setAssets(snapshot);
    setAssetsJob(snapshot.job ?? null);
  }, [selectedProjectId]);

  useEffect(() => {
    void loadAssets().catch(() => setAssets(null));
  }, [loadAssets]);

  const loadVoiceover = useCallback(async (projectId = selectedProjectId) => {
    if (!projectId) {
      setVoiceover(null);
      setVoiceoverJob(null);
      return;
    }
    const response = await fetch(`/api/projects/${projectId}/voiceover`, { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(payload.error?.message ?? "Voiceover could not be loaded.");
    }
    const snapshot = (await response.json()) as VoiceoverSnapshot;
    setVoiceover(snapshot);
    setVoiceoverJob(snapshot.job ?? null);
  }, [selectedProjectId]);

  useEffect(() => {
    void loadVoiceover().catch(() => setVoiceover(null));
  }, [loadVoiceover]);

  const loadRender = useCallback(async (projectId = selectedProjectId) => {
    if (!projectId) { setRender(null); setRenderJob(null); return; }
    const response = await fetch(`/api/projects/${projectId}/render`, { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(payload.error?.message ?? "Render status could not be loaded.");
    }
    const snapshot = (await response.json()) as RenderSnapshot;
    setRender(snapshot);
    setRenderJob(snapshot.job ?? null);
  }, [selectedProjectId]);

  useEffect(() => { void loadRender().catch(() => setRender(null)); }, [loadRender]);

  useEffect(() => {
    if (!job || (job.status !== "QUEUED" && job.status !== "RUNNING")) return;
    const timeout = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/jobs/${job.id}`, { cache: "no-store" });
          if (!response.ok) throw new Error("Idea-generation job could not be checked.");
          const updated = (await response.json()) as JobSummary;
          setJob(updated);
          if (updated.status === "SUCCEEDED") await loadCandidates();
          if (updated.status === "FAILED") setError(updated.error ?? "Idea generation failed after its retry limit.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Idea-generation job could not be checked.");
        }
      })();
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [job, loadCandidates]);

  useEffect(() => {
    if (!researchJob || (researchJob.status !== "QUEUED" && researchJob.status !== "RUNNING")) return;
    const timeout = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/jobs/${researchJob.id}`, { cache: "no-store" });
          if (!response.ok) throw new Error("Research job could not be checked.");
          const updated = (await response.json()) as JobSummary;
          setResearchJob(updated);
          if (updated.status === "SUCCEEDED") await Promise.all([loadResearch(), loadProjects()]);
          if (updated.status === "FAILED") setError(updated.error ?? "Research could not be completed.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Research job could not be checked.");
        }
      })();
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [loadProjects, loadResearch, researchJob]);

  useEffect(() => {
    if (!scriptJob || (scriptJob.status !== "QUEUED" && scriptJob.status !== "RUNNING")) return;
    const timeout = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/jobs/${scriptJob.id}`, { cache: "no-store" });
          if (!response.ok) throw new Error("Script job could not be checked.");
          const updated = (await response.json()) as JobSummary;
          setScriptJob(updated);
          if (updated.status === "SUCCEEDED") await Promise.all([loadScript(), loadProjects()]);
          if (updated.status === "FAILED") setError(updated.error ?? "Script generation could not be completed.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Script job could not be checked.");
        }
      })();
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [loadProjects, loadScript, scriptJob]);

  useEffect(() => {
    if (!storyboardJob || (storyboardJob.status !== "QUEUED" && storyboardJob.status !== "RUNNING")) return;
    const timeout = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/jobs/${storyboardJob.id}`, { cache: "no-store" });
          if (!response.ok) throw new Error("Storyboard job could not be checked.");
          const updated = (await response.json()) as JobSummary;
          setStoryboardJob(updated);
          if (updated.status === "SUCCEEDED") await Promise.all([loadStoryboard(), loadProjects()]);
          if (updated.status === "FAILED") setError(updated.error ?? "Storyboard generation could not be completed.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Storyboard job could not be checked.");
        }
      })();
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [loadProjects, loadStoryboard, storyboardJob]);

  useEffect(() => {
    if (!assetsJob || (assetsJob.status !== "QUEUED" && assetsJob.status !== "RUNNING")) return;
    const timeout = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/jobs/${assetsJob.id}`, { cache: "no-store" });
          if (!response.ok) throw new Error("Asset acquisition job could not be checked.");
          const updated = (await response.json()) as JobSummary;
          setAssetsJob(updated);
          if (updated.status === "SUCCEEDED") await Promise.all([loadAssets(), loadProjects()]);
          if (updated.status === "FAILED") setError(updated.error ?? "Asset acquisition could not be completed.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Asset acquisition job could not be checked.");
        }
      })();
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [assetsJob, loadAssets, loadProjects]);

  useEffect(() => {
    if (!voiceoverJob || (voiceoverJob.status !== "QUEUED" && voiceoverJob.status !== "RUNNING")) return;
    const timeout = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/jobs/${voiceoverJob.id}`, { cache: "no-store" });
          if (!response.ok) throw new Error("Voiceover job could not be checked.");
          const updated = (await response.json()) as JobSummary;
          setVoiceoverJob(updated);
          if (updated.status === "SUCCEEDED") await Promise.all([loadVoiceover(), loadProjects()]);
          if (updated.status === "FAILED") setError(updated.error ?? "Voiceover could not be completed.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Voiceover job could not be checked.");
        }
      })();
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [loadProjects, loadVoiceover, voiceoverJob]);

  useEffect(() => {
    if (!renderJob || (renderJob.status !== "QUEUED" && renderJob.status !== "RUNNING")) return;
    const timeout = window.setTimeout(() => { void (async () => { try {
      const response = await fetch(`/api/jobs/${renderJob.id}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Render job could not be checked.");
      const updated = (await response.json()) as JobSummary;
      setRenderJob(updated);
      if (updated.status === "SUCCEEDED") await Promise.all([loadRender(), loadProjects()]);
      if (updated.status === "FAILED") setError(updated.error ?? "Video rendering could not be completed.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Render job could not be checked."); } })(); }, 900);
    return () => window.clearTimeout(timeout);
  }, [loadProjects, loadRender, renderJob]);

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: title.trim() || undefined })
      });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Project could not be created.");
      }
      setTitle("");
      await loadProjects();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setSubmitting(false);
    }
  }

  async function generateIdeas() {
    if (!selectedProjectId) return;
    setIdeasLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${selectedProjectId}/topics`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ count: candidateCount })
      });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Ideas could not be queued.");
      }
      const payload = (await response.json()) as { job: JobSummary };
      setJob(payload.job);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setIdeasLoading(false);
    }
  }

  async function actOnCandidate(candidateId: string, action: "approve" | "reject" | "regenerate") {
    setCandidateAction(candidateId);
    setError(null);
    try {
      const response = await fetch(`/api/topics/${candidateId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action })
      });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Idea could not be updated.");
      }
      const payload = (await response.json()) as { job?: JobSummary };
      if (payload.job) setJob(payload.job);
      await Promise.all([loadCandidates(), loadProjects()]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setCandidateAction(null);
    }
  }

  async function startResearch() {
    if (!selectedProjectId) return;
    setResearchLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${selectedProjectId}/research`, { method: "POST" });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Research could not be started.");
      }
      const payload = (await response.json()) as { job: JobSummary; configuredResearchMode?: ConfiguredResearchMode };
      setResearchJob(payload.job);
      const mode = payload.configuredResearchMode;
      if (mode) setResearch((current) => current ? { ...current, configuredResearchMode: mode } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setResearchLoading(false);
    }
  }

  async function generateScript() {
    if (!selectedProjectId) return;
    setScriptLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${selectedProjectId}/script`, { method: "POST" });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Script generation could not be started.");
      }
      const payload = (await response.json()) as { job: JobSummary };
      setScriptJob(payload.job);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setScriptLoading(false);
    }
  }

  async function generateStoryboard() {
    if (!selectedProjectId) return;
    setStoryboardLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${selectedProjectId}/storyboard`, { method: "POST" });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Storyboard generation could not be started.");
      }
      const payload = (await response.json()) as { job: JobSummary };
      setStoryboardJob(payload.job);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setStoryboardLoading(false);
    }
  }

  async function acquireAssets() {
    if (!selectedProjectId) return;
    setAssetsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${selectedProjectId}/assets`, { method: "POST" });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Asset acquisition could not be started.");
      }
      const payload = (await response.json()) as { job: JobSummary };
      setAssetsJob(payload.job);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setAssetsLoading(false);
    }
  }

  async function generateVoiceover() {
    if (!selectedProjectId) return;
    setVoiceoverLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${selectedProjectId}/voiceover`, { method: "POST" });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error?.message ?? "Voiceover could not be started.");
      }
      const payload = (await response.json()) as { job: JobSummary };
      setVoiceoverJob(payload.job);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unexpected error.");
    } finally {
      setVoiceoverLoading(false);
    }
  }

  async function renderVideo() {
    if (!selectedProjectId) return;
    setRenderLoading(true); setError(null);
    try {
      const response = await fetch(`/api/projects/${selectedProjectId}/render`, { method: "POST" });
      if (!response.ok) { const payload = (await response.json()) as ApiError; throw new Error(payload.error?.message ?? "Video rendering could not be started."); }
      const payload = (await response.json()) as { job: JobSummary };
      setRenderJob(payload.job);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unexpected error."); }
    finally { setRenderLoading(false); }
  }

  const recommendedId = candidates.filter((candidate) => candidate.status === "GENERATED").sort((left, right) => right.overallScore - left.overallScore)[0]?.id;
  const approvedTopic = candidates.find((candidate) => candidate.status === "APPROVED");
  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const researchCanStart = Boolean(approvedTopic && selectedProject?.status === "IDEA");
  const brief = research?.brief;
  const provenance = research?.provenance;
  const configuredResearchMode = research?.configuredResearchMode;
  const scriptCanGenerate = selectedProject?.status === "RESEARCH_COMPLETE";
  const storyboardCanGenerate = Boolean(script?.script && selectedProject?.status === "SCRIPT_REVIEW");
  const assetAcquisitionCanStart = storyboard?.storyboard?.status === "COMPLETE";
  const assetSummary = assets?.summary;
  const voiceoverCanStart = Boolean(assetSummary && assetSummary.sceneCount > 0 && assetSummary.failedScenes === 0);
  const renderCanStart = voiceover?.voiceover?.status === "READY" && voiceover.voiceover.finalAudioPath != null;
  const flaggedClaims = research?.claims.filter((claim) => claim.verificationStatus === "UNVERIFIED" || claim.verificationStatus === "PARTIALLY_SUPPORTED" || claim.verificationStatus === "CONFLICTING") ?? [];
  const formatNumber = (item: NonNullable<ResearchBrief["keyNumbers"]>[number]) => typeof item === "string" ? item : [item.currency, item.value, item.unit, item.period].filter((part) => part !== undefined && part !== null && part !== "").join(" ");

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Documentary Factory home">
          <span className="brand-mark">DF</span>
          <span>Documentary Factory</span>
        </a>
        <div className="mode-badge"><span /> FREE MODE</div>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">Production control room</p>
          <h1>Stories begin here.</h1>
          <p className="hero-copy">Create an empty production project and track every durable pipeline state from one place.</p>
        </div>
        <form className="create-card" onSubmit={createProject}>
          <label htmlFor="project-title">Working title <span>optional</span></label>
          <div className="form-row">
            <input
              id="project-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Untitled documentary"
              maxLength={160}
            />
            <button disabled={submitting} type="submit">
              {submitting ? "Creating…" : "New project"}
            </button>
          </div>
        </form>
      </section>

      <section className="projects-section" aria-live="polite">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Workspace</p>
            <h2>Video projects</h2>
          </div>
          <span className="project-count">{projects.length} total</span>
        </div>

        {error ? <p className="error-banner">{error}</p> : null}
        {loading ? <p className="empty-state">Loading local projects…</p> : null}
        {!loading && projects.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">01</span>
            <h3>No projects yet</h3>
            <p>Your first project will start in the IDEA state. No provider calls are made.</p>
          </div>
        ) : null}
        {projects.length > 0 ? (
          <div className="project-grid">
            {projects.map((project) => (
              <article className="project-card" key={project.id}>
                <div className="card-topline">
                  <span className="status"><i />{statusLabel(project.status)}</span>
                  <time dateTime={project.createdAt}>{new Date(project.createdAt).toLocaleDateString("en-GB")}</time>
                </div>
                <h3>{project.title}</h3>
                <p className="project-id">{project.id}</p>
                <div className="cost"><span>Production cost</span><strong>$0.00</strong></div>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      <section className="ideas-section" aria-live="polite">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Topic discovery</p>
            <h2>Idea engine</h2>
          </div>
          <span className="project-count">Local deterministic generator</span>
        </div>

        {projects.length > 0 ? (
          <div className="idea-controls">
            <label>
              Project
              <select value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)}>
                {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
              </select>
            </label>
            <label>
              Candidates
              <select value={candidateCount} onChange={(event) => setCandidateCount(Number(event.target.value))}>
                {[5, 10, 20, 30, 50].map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
            </label>
            <button type="button" disabled={ideasLoading || job?.status === "QUEUED" || job?.status === "RUNNING"} onClick={() => void generateIdeas()}>
              {ideasLoading ? "Queueing…" : job?.status === "QUEUED" || job?.status === "RUNNING" ? "Generating…" : "Generate ideas"}
            </button>
          </div>
        ) : <p className="empty-inline">Create a project before generating ideas.</p>}

        {job ? <p className={`job-status job-${job.status.toLowerCase()}`}>Idea job: {job.status.toLowerCase()}{job.error ? ` — ${job.error}` : ""}</p> : null}
        {selectedProjectId && candidates.length === 0 && !job ? <p className="empty-inline">No ideas for this project yet.</p> : null}
        {candidates.length > 0 ? (
          <div className="idea-grid">
            {candidates.map((candidate) => (
              <article className={`idea-card ${candidate.status.toLowerCase()}`} key={candidate.id}>
                <div className="candidate-topline">
                  <span className="pillar">{candidate.contentPillar.replaceAll("_", " ")}</span>
                  <span className="score">{candidate.overallScore}<small>/100</small></span>
                </div>
                {candidate.id === recommendedId ? <span className="recommended">Recommended</span> : null}
                <h3>{candidate.title}</h3>
                <p className="angle"><strong>Angle:</strong> {candidate.angle}</p>
                <p className="hook">{candidate.hook}</p>
                <div className="metrics">
                  <span>Viral <b>{candidate.viralPotential}</b></span>
                  <span>Curiosity <b>{candidate.curiosityScore}</b></span>
                  <span>Evergreen <b>{candidate.evergreenScore}</b></span>
                  <span>Visual <b>{candidate.visualPotential}</b></span>
                </div>
                {candidate.duplicatePenalty > 0 ? <p className="duplicate-warning">Similar to an earlier idea ({candidate.duplicateSimilarity}%); score reduced by {candidate.duplicatePenalty}.</p> : null}
                <div className="candidate-actions">
                  {candidate.status === "GENERATED" ? <>
                    <button type="button" disabled={candidateAction === candidate.id} onClick={() => void actOnCandidate(candidate.id, "approve")}>Approve</button>
                    <button className="secondary" type="button" disabled={candidateAction === candidate.id} onClick={() => void actOnCandidate(candidate.id, "reject")}>Reject</button>
                  </> : <span className="candidate-status">{statusLabel(candidate.status)}</span>}
                  <button className="secondary" type="button" disabled={candidateAction === candidate.id} onClick={() => void actOnCandidate(candidate.id, "regenerate")}>Regenerate</button>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      <section className="research-section" aria-live="polite">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Research engine</p>
            <h2>Evidence, not guesswork.</h2>
          </div>
          <span className="project-count">Free-first local research</span>
        </div>

        {!approvedTopic ? <p className="empty-inline">Approve one idea for this project to unlock research.</p> : null}
        {approvedTopic ? <div className="research-start">
          <div><span className="pillar">Approved topic</span><strong>{approvedTopic.title}</strong>{provenance ? <small>Completed mode: {statusLabel(provenance.mode)}{provenance.provider ? ` · ${provenance.provider}` : ""}</small> : configuredResearchMode ? <small>Configured mode: {statusLabel(configuredResearchMode)}</small> : !researchCanStart ? <small>Research is already in this project’s pipeline.</small> : null}</div>
          {researchCanStart ? <button type="button" disabled={researchLoading || researchJob?.status === "QUEUED" || researchJob?.status === "RUNNING"} onClick={() => void startResearch()}>
            {researchLoading ? "Starting…" : researchJob?.status === "QUEUED" || researchJob?.status === "RUNNING" ? "Researching…" : configuredResearchMode === "FIXTURE" ? "Start fixture research" : configuredResearchMode === "LIVE" ? "Start live research" : "Start research"}
          </button> : null}
        </div> : null}
        {researchJob ? <p className={`job-status job-${researchJob.status.toLowerCase()}`}>Research job: {researchJob.status.toLowerCase()}{researchJob.error ? ` — ${researchJob.error}` : ""}</p> : null}

        {provenance ? <div className={`research-provenance mode-${provenance.mode.toLowerCase()}`}>
          <div><span className="pillar">Research mode</span><span className="research-mode-badge">{provenance.mode}</span>{provenance.provider ? <small>Provider: {provenance.provider}</small> : null}</div>
          <div className="provenance-counts"><span><b>{provenance.totalSources}</b> total sources</span><span><b>{provenance.liveSources}</b> live</span><span><b>{provenance.fixtureSources}</b> fixture</span></div>
          <div><span className="pillar">Completed</span><small>{provenance.completedAt ? new Date(provenance.completedAt).toLocaleString("en-GB") : provenance.mode === "FAILED" ? "Not completed" : "In progress"}</small></div>
          {provenance.diagnostics.length ? <div className="provenance-diagnostics">{provenance.diagnostics.map((diagnostic, index) => <p key={`${diagnostic}-${index}`}>{diagnostic}</p>)}</div> : null}
        </div> : null}

        {brief ? <div className="research-brief">
          <div className="brief-lead"><div><span className="pillar">Research confidence</span><strong>{brief.researchConfidence ?? 0}<small>/100</small></strong></div><p>{research?.topic?.title}</p></div>
          <BriefSection title="Timeline" items={brief.timeline ?? []} />
          <BriefSection title="Key facts" items={brief.keyFacts ?? []} />
          <BriefSection title="Key numbers" items={brief.keyNumbers?.map(formatNumber) ?? []} />
          <BriefSection title="Main entities" items={brief.entities ?? []} />
          <BriefSection title="Business mechanism" items={typeof brief.businessMechanism === "string" ? [brief.businessMechanism] : brief.businessMechanism ?? []} />
          <BriefSection title="Interesting contradictions" items={brief.contradictions ?? []} />
          <BriefSection title="Potential hooks" items={brief.potentialHooks ?? []} />
          <BriefSection title="Potential visuals" items={brief.potentialVisuals ?? []} />
        </div> : approvedTopic && !researchJob ? <p className="empty-inline">No research brief has been produced for this topic yet.</p> : null}

        {research && (research.sources.length > 0 || research.claims.length > 0 || research.warnings.length > 0) ? <div className="research-evidence">
          <div className="evidence-column"><h3>Sources</h3>{research.sources.length ? research.sources.map((source) => <article className="source-item" key={source.id}><div><span className="pillar">{source.sourceType.replaceAll("_", " ")}</span><strong>{source.title}</strong><small>{source.publisher ?? "Publisher unavailable"}</small></div><span className="credibility">{source.credibilityScore}/100</span><a href={source.url} target="_blank" rel="noreferrer">Open source</a></article>) : <p className="empty-inline">No sources saved yet.</p>}</div>
          <div className="evidence-column"><h3>Claims</h3>{research.claims.length ? research.claims.map((claim) => <article className="claim-item" key={claim.id}><span className={`verification ${claim.verificationStatus.toLowerCase()}`}>{statusLabel(claim.verificationStatus)}</span><p>{claim.claimText}</p><small>Confidence {claim.confidence}/100 · {claim.supportingSourceIds?.length ?? 0} supporting source(s)</small>{(claim.contradictingSourceIds?.length ?? 0) > 0 ? <small className="conflict">Has contradicting evidence</small> : null}</article>) : <p className="empty-inline">No claims extracted yet.</p>}</div>
        </div> : null}
        {flaggedClaims.length ? <div className="research-warnings"><h3>Unverified or conflicting claims</h3>{flaggedClaims.map((claim) => <p key={claim.id}>{claim.claimText} <span>({statusLabel(claim.verificationStatus)})</span></p>)}</div> : null}
        {research?.warnings.length ? <div className="research-warnings"><h3>Verification warnings</h3>{research.warnings.map((warning, index) => <p key={`${warning.code ?? "warning"}-${index}`}>{warning.message}</p>)}</div> : null}
      </section>

      <section className="script-section" aria-live="polite">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Script engine</p>
            <h2>Turn evidence into a story.</h2>
          </div>
          <span className="project-count">Structured local draft</span>
        </div>

        {!scriptCanGenerate && !script?.script ? <p className="empty-inline">Complete research for this project before generating a script.</p> : null}
        {scriptCanGenerate ? <div className="script-start">
          <div><span className="pillar">Research ready</span><strong>{research?.topic?.title ?? selectedProject?.title}</strong><small>Claims and research warnings remain linked to the draft.</small></div>
          <button type="button" disabled={scriptLoading || scriptJob?.status === "QUEUED" || scriptJob?.status === "RUNNING"} onClick={() => void generateScript()}>
            {scriptLoading ? "Starting…" : scriptJob?.status === "QUEUED" || scriptJob?.status === "RUNNING" ? "Drafting…" : "Generate script"}
          </button>
        </div> : null}
        {scriptJob ? <p className={`job-status job-${scriptJob.status.toLowerCase()}`}>Script job: {scriptJob.status.toLowerCase()}{scriptJob.error ? ` — ${scriptJob.error}` : ""}</p> : null}

        {script?.script ? <>
          <div className={`script-summary script-${script.script.status.toLowerCase()}`}>
            <div><span className="pillar">Draft status</span><span className="script-status-badge">{statusLabel(script.script.status)}</span><strong>{script.script.title}</strong></div>
            <div className="script-output"><span><b>{script.script.wordCount}</b> words</span><span><b>{Math.round(script.script.durationSeconds / 60)}</b> min</span><span><b>{script.script.revisionCount}</b> revision{script.script.revisionCount === 1 ? "" : "s"}</span></div>
            {script.script.failureReason ? <p className="script-failure">{script.script.failureReason}</p> : null}
          </div>
          <div className="script-quality">
            <QualityMetric label="Overall" value={script.script.quality.overall} />
            <QualityMetric label="Hook" value={script.script.quality.hook} />
            <QualityMetric label="Pacing" value={script.script.quality.pacing} />
            <QualityMetric label="Curiosity" value={script.script.quality.curiosity} />
            <QualityMetric label="Clarity" value={script.script.quality.clarity} />
            <QualityMetric label="Factual risk" value={script.script.quality.factualRisk} inverse />
            <QualityMetric label="AI cliché" value={script.script.quality.aiCliche} inverse />
          </div>
          <div className="script-sections">{script.sections.map((section) => <article className="script-card" key={section.id}><div><span className="pillar">{section.supportingClaimIds.length} supporting claim{section.supportingClaimIds.length === 1 ? "" : "s"}</span><h3>{section.heading}</h3></div><p>{section.body}</p><details className="supporting-claims"><summary>Supporting claims</summary>{section.supportingClaimIds.length ? <ul>{section.supportingClaimIds.map((claimId) => <li key={claimId}>{claimId}</li>)}</ul> : <p>No source-supported claim is attached to this section.</p>}</details>{section.warnings.length ? <div className="script-card-warnings">{section.warnings.map((warning, index) => <span key={`${warning}-${index}`}>{warning}</span>)}</div> : null}</article>)}</div>
          {script.warnings.length ? <div className="research-warnings"><h3>Script warnings</h3>{script.warnings.map((warning, index) => <p key={`${warning}-${index}`}>{warning}</p>)}</div> : null}
        </> : null}
      </section>

      <section className="storyboard-section" aria-live="polite">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Storyboard engine</p>
            <h2>Plan every visual beat.</h2>
          </div>
          <span className="project-count">Scene plan only · no assets yet</span>
        </div>

        {!storyboardCanGenerate && !storyboard?.storyboard ? <p className="empty-inline">Finish the script review before generating a storyboard.</p> : null}
        {storyboardCanGenerate ? <div className="storyboard-start">
          <div><span className="pillar">Script review ready</span><strong>{script?.script?.title}</strong><small>Creates a durable scene timeline. Previews and asset generation come later.</small></div>
          <button type="button" disabled={storyboardLoading || storyboardJob?.status === "QUEUED" || storyboardJob?.status === "RUNNING"} onClick={() => void generateStoryboard()}>
            {storyboardLoading ? "Starting…" : storyboardJob?.status === "QUEUED" || storyboardJob?.status === "RUNNING" ? "Storyboarding…" : "Generate storyboard"}
          </button>
        </div> : null}
        {storyboardJob ? <p className={`job-status job-${storyboardJob.status.toLowerCase()}`}>Storyboard job: {storyboardJob.status.toLowerCase()}{storyboardJob.error ? ` — ${storyboardJob.error}` : ""}</p> : null}

        {storyboard?.storyboard ? <>
          <div className={`storyboard-summary storyboard-${storyboard.storyboard.status.toLowerCase()}`}>
            <div><span className="pillar">Storyboard status</span><span className="script-status-badge">{statusLabel(storyboard.storyboard.status)}</span><strong>{storyboard.storyboard.sceneCount} planned scene{storyboard.storyboard.sceneCount === 1 ? "" : "s"}</strong></div>
            <div className="script-output"><span><b>{Math.round(storyboard.storyboard.totalDurationSeconds)}</b> sec total</span><span><b>{Math.round(storyboard.storyboard.averageSceneDurationSeconds)}</b> sec avg</span><span><b>{storyboard.storyboard.overallScore}</b> overall</span></div>
            {storyboard.storyboard.failureReason ? <p className="script-failure">{storyboard.storyboard.failureReason}</p> : null}
          </div>
          {Object.keys(storyboard.storyboard.visualDistribution).length ? <div className="storyboard-distribution">{Object.entries(storyboard.storyboard.visualDistribution).map(([visualType, count]) => <span key={visualType}><b>{count}</b> {statusLabel(visualType)}</span>)}</div> : null}
          <div className="storyboard-timeline">{storyboard.scenes.map((scene) => <article className="scene-card" key={scene.id}>
            <div className="scene-topline"><span className="pillar">Scene {scene.sceneNumber} · {Math.round(scene.startSeconds)}–{Math.round(scene.endSeconds)} sec</span><span className="score">{Math.round(scene.durationSeconds)}<small>s</small></span></div>
            <h3>{statusLabel(scene.visualType)}</h3>
            <p><strong>Narration:</strong> {scene.narration}</p>
            <p><strong>Visual intent:</strong> {scene.visualIntent}</p>
            <p className="scene-description">{scene.visualDescription}</p>
            {scene.searchQueries.length ? <div className="scene-queries">{scene.searchQueries.map((query) => <span key={query}>{query}</span>)}</div> : null}
            {scene.onScreenText.length ? <p className="scene-onscreen"><strong>On screen:</strong> {scene.onScreenText.join(" · ")}</p> : null}
            <p className="scene-fallback"><strong>Fallback:</strong> {statusLabel(scene.fallbackVisualType)}</p>
            {scene.warnings.length ? <div className="script-card-warnings">{scene.warnings.map((warning, index) => <span key={`${warning}-${index}`}>{warning}</span>)}</div> : null}
          </article>)}</div>
          {storyboard.warnings.length ? <div className="research-warnings"><h3>Storyboard warnings</h3>{storyboard.warnings.map((warning, index) => <p key={`${warning.code ?? "warning"}-${index}`}>{warning.message}</p>)}</div> : null}
        </> : null}
      </section>

      <section className="asset-section" aria-live="polite">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Asset factory</p>
            <h2>Turn every planned beat into usable media.</h2>
          </div>
          <span className="project-count">FREE MODE · durable local handoff</span>
        </div>

        {!assetAcquisitionCanStart && !assets?.summary ? <p className="empty-inline">Complete the storyboard before acquiring assets.</p> : null}
        {assetAcquisitionCanStart ? <div className="asset-start">
          <div><span className="pillar">Storyboard ready</span><strong>{storyboard?.storyboard?.sceneCount ?? 0} scenes queued for acquisition</strong><small>Searches, downloads and prepares scene assets while preserving the storyboard.</small></div>
          <button type="button" disabled={assetsLoading || assetsJob?.status === "QUEUED" || assetsJob?.status === "RUNNING"} onClick={() => void acquireAssets()}>
            {assetsLoading ? "Starting…" : assetsJob?.status === "QUEUED" || assetsJob?.status === "RUNNING" ? "Acquiring…" : "Acquire assets"}
          </button>
        </div> : null}
        {assetsJob ? <p className={`job-status job-${assetsJob.status.toLowerCase()}`}>Asset Factory: {assetProgressLabel(assetsJob.stage ?? undefined, assetsJob.status)}{assetsJob.error ? ` — ${assetsJob.error}` : ""}</p> : null}

        {assets?.summary ? <>
          <div className={`asset-summary asset-${(assets.status ?? "pending").toLowerCase()}`}>
            <div><span className="pillar">Asset Factory status</span><span className="script-status-badge">{statusLabel(assets.status ?? "PENDING")}</span><strong>{assets.summary.coveragePercent.toFixed(1)}% scene coverage</strong></div>
            <div className="script-output"><span><b>{assets.summary.readyScenes}</b> primary ready</span><span><b>{assets.summary.fallbackScenes}</b> fallback</span><span><b>{assets.summary.failedScenes}</b> failed</span></div>
            {assets.failureReason ? <p className="script-failure">{assets.failureReason}</p> : null}
          </div>
          <div className="asset-metrics">
            <AssetMetric label="Coverage" value={`${assets.summary.coveragePercent.toFixed(1)}%`} />
            <AssetMetric label="Relevance" value={assets.summary.averageRelevanceScore == null ? "—" : `${assets.summary.averageRelevanceScore.toFixed(1)}/100`} />
            <AssetMetric label="Quality" value={assets.summary.averageQualityScore == null ? "—" : `${assets.summary.averageQualityScore.toFixed(1)}/100`} />
            <AssetMetric label="Licensed" value={assets.summary.licensingCoveragePercent == null ? "—" : `${assets.summary.licensingCoveragePercent.toFixed(1)}%`} />
            <AssetMetric label="Local files" value={assets.summary.localFileCount?.toString() ?? "—"} />
            <AssetMetric label="Disk usage" value={formatBytes(assets.summary.diskUsageBytes)} />
            <AssetMetric label="External cost" value={assets.summary.externalCost == null ? "—" : `$${assets.summary.externalCost.toFixed(2)}`} />
          </div>
          <div className="asset-scene-grid">{assets.scenes.map((assetScene) => <article className={`asset-scene-card asset-${assetScene.status.toLowerCase()}`} key={assetScene.sceneId}>
            <div className="scene-topline"><span className="pillar">Scene {assetScene.sceneNumber}</span><span className="asset-readiness">{statusLabel(assetScene.status)}</span></div>
            <p className="asset-visual-type"><strong>Visual type:</strong> {statusLabel(assetScene.visualType)}</p>
            {assetScene.selectedAsset ? <>
              <h3>{assetScene.selectedAsset.title}</h3>
              <p><strong>Provider:</strong> {assetScene.selectedAsset.provider}</p>
              {assetScene.selectedAsset.sourceUrl ? <a href={assetScene.selectedAsset.sourceUrl} target="_blank" rel="noreferrer">Open source</a> : null}
              <div className="asset-score-row"><span>Relevance <b>{assetScene.selectedAsset.relevanceScore}</b></span><span>Quality <b>{assetScene.selectedAsset.qualityScore}</b></span></div>
              <p><strong>License:</strong> {assetScene.selectedAsset.license}</p>
              {assetScene.selectedAsset.localPreviewPath ? <p className="asset-preview-path"><strong>Local preview:</strong> {assetScene.selectedAsset.localPreviewPath}</p> : null}
            </> : <p className="empty-inline">No selected asset has been persisted yet.</p>}
            {assetScene.fallbackUsed ? <span className="asset-fallback">Fallback selected</span> : null}
          </article>)}</div>
        </> : null}
      </section>

      <section className="voiceover-section" aria-live="polite">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Automated voiceover</p>
            <h2>Give the film its voice.</h2>
          </div>
          <span className="project-count">Local TTS · $0 external cost</span>
        </div>

        {!voiceoverCanStart && !voiceover?.voiceover ? <p className="empty-inline">Acquire a complete set of scene assets before producing the final narration track.</p> : null}
        {voiceoverCanStart && !voiceover?.voiceover ? <div className="voiceover-start">
          <div><span className="pillar">Assets ready</span><strong>{assets?.summary?.sceneCount ?? 0} scenes ready for narration timing</strong><small>Generates local audio, measures its real duration and synchronizes the existing scene order.</small></div>
          <button type="button" disabled={voiceoverLoading || voiceoverJob?.status === "QUEUED" || voiceoverJob?.status === "RUNNING"} onClick={() => void generateVoiceover()}>
            {voiceoverLoading ? "Starting…" : voiceoverJob?.status === "QUEUED" || voiceoverJob?.status === "RUNNING" ? "Narrating…" : "Generate voiceover"}
          </button>
        </div> : null}
        {voiceoverJob ? <p className={`job-status job-${voiceoverJob.status.toLowerCase()}`}>Voiceover job: {voiceoverJob.status.toLowerCase()}{voiceoverJob.error ? ` — ${voiceoverJob.error}` : ""}</p> : null}

        {voiceover?.voiceover ? <>
          <div className={`voiceover-summary voiceover-${voiceover.voiceover.status.toLowerCase()}`}>
            <div><span className="pillar">Narration status</span><span className="script-status-badge">{statusLabel(voiceover.voiceover.status)}</span><strong>{formatDuration(voiceover.voiceover.finalDurationMs)} final audio</strong><small>{voiceover.voiceover.providerId} · {voiceover.voiceover.voiceName}</small></div>
            <div className="script-output"><span><b>{voiceover.voiceover.segmentCount}</b> segments</span><span><b>{voiceover.voiceover.failedSegmentCount}</b> failed</span><span><b>${(voiceover.voiceover.externalCost ?? 0).toFixed(2)}</b> external cost</span></div>
            {voiceover.failureReason ? <p className="script-failure">{voiceover.failureReason}</p> : null}
          </div>
          {voiceover.voiceover.finalAudioPath ? <div className="voiceover-player"><div><span className="pillar">Final narration track</span><small>Range-enabled local playback</small></div><audio controls preload="metadata" src={`/api/projects/${selectedProjectId}/voiceover/audio`}>Your browser does not support audio playback.</audio></div> : null}
          <div className="voiceover-metrics">
            <AssetMetric label="Coverage" value={`${voiceover.voiceover.narrationCoveragePercent.toFixed(1)}%`} />
            <AssetMetric label="Timeline gaps" value={`${voiceover.voiceover.timelineGapMs} ms`} />
            <AssetMetric label="Timeline overlaps" value={`${voiceover.voiceover.timelineOverlapMs} ms`} />
            <AssetMetric label="Scene timings" value={voiceover.sceneTimings.length.toString()} />
            <AssetMetric label="Audio QC" value={voiceover.voiceover.audioQc?.passed === true ? "Pass" : voiceover.voiceover.audioQc?.status ?? "Pending"} />
          </div>
          {voiceover.pronunciationOverrides?.length ? <div className="voiceover-overrides"><span className="pillar">Pronunciation overrides</span><p>{voiceover.pronunciationOverrides.join(" · ")}</p></div> : null}
          {(voiceover.voiceover.audioQc?.warnings?.length || voiceover.voiceover.audioQc?.diagnostics?.length || voiceover.voiceover.audioQc?.errors?.length) ? <div className="research-warnings"><h3>Audio QC notes</h3>{[...(voiceover.voiceover.audioQc?.errors ?? []), ...(voiceover.voiceover.audioQc?.warnings ?? []), ...(voiceover.voiceover.audioQc?.diagnostics ?? [])].map((note, index) => <p key={`${note}-${index}`}>{note}</p>)}</div> : null}
          <details className="voiceover-segments"><summary>Segment cache and recovery <span>{voiceover.segments.length} persisted segments</span></summary><div>{voiceover.segments.map((segment) => <article key={segment.id}><div><span className="pillar">Segment {segment.orderIndex + 1}</span><span className="asset-readiness">{statusLabel(segment.status)}</span></div><p>{segment.sourceText}</p><small><strong>Spoken:</strong> {segment.spokenText}</small><small>{formatDuration(segment.durationMs)} · {segment.attempts} attempt{segment.attempts === 1 ? "" : "s"}{segment.error ? ` · ${segment.error}` : ""}</small></article>)}</div></details>
        </> : null}
      </section>

      <section className="render-section" aria-live="polite">
        <div className="section-heading"><div><p className="eyebrow">Automated video renderer</p><h2>Make the final cut.</h2></div><span className="project-count">1920×1080 · H.264 · AAC</span></div>
        {!renderCanStart && !render?.render ? <p className="empty-inline">Finish the final narration track before rendering the video.</p> : null}
        {renderCanStart && !render?.render ? <div className="render-start"><div><span className="pillar">Voiceover ready</span><strong>{voiceover?.sceneTimings.length ?? 0} synchronized scenes ready to render</strong><small>Builds the final video from the existing narration, timing and selected assets.</small></div><button type="button" disabled={renderLoading || renderJob?.status === "QUEUED" || renderJob?.status === "RUNNING"} onClick={() => void renderVideo()}>{renderLoading ? "Starting…" : renderJob?.status === "QUEUED" || renderJob?.status === "RUNNING" ? "Rendering…" : "Render video"}</button></div> : null}
        {renderJob ? <p className={`job-status job-${renderJob.status.toLowerCase()}`}>Render job: {renderJob.status.toLowerCase()}{renderJob.stage ? ` · ${statusLabel(renderJob.stage)}` : ""}{renderJob.error ? ` — ${renderJob.error}` : ""}</p> : null}
        {render?.render ? <>
          <div className={`render-summary render-${render.render.status.toLowerCase()}`}><div><span className="pillar">Render status</span><span className="script-status-badge">{statusLabel(render.render.status)}</span><strong>{formatDuration(render.render.durationMs)} final video</strong><small>{render.render.completedScenes}/{render.render.sceneCount} scenes completed · {render.render.failedScenes} failed</small></div><div className="script-output"><span><b>{render.checkpoints.length}</b> checkpoints</span><span><b>{render.render.qc?.passed === true ? "Pass" : render.render.qc?.status ?? "Pending"}</b> render QC</span></div>{render.failureReason ? <p className="script-failure">{render.failureReason}</p> : null}</div>
          {render.render.finalVideoPath ? <div className="render-player"><div><span className="pillar">Final output</span><small>Range-enabled local preview</small></div><video controls preload="metadata" src={`/api/projects/${selectedProjectId}/render/video`}>Your browser does not support video playback.</video></div> : null}
          <div className="render-metrics"><AssetMetric label="Scene progress" value={`${render.render.completedScenes}/${render.render.sceneCount}`} /><AssetMetric label="Failed scenes" value={render.render.failedScenes.toString()} /><AssetMetric label="Duration" value={formatDuration(render.render.durationMs)} /><AssetMetric label="QC" value={render.render.qc?.passed === true ? "Pass" : render.render.qc?.status ?? "Pending"} /></div>
          {(render.render.qc?.warnings?.length || render.render.qc?.errors?.length || render.report?.warnings?.length) ? <div className="research-warnings"><h3>Render QC notes</h3>{[...(render.render.qc?.errors ?? []), ...(render.render.qc?.warnings ?? []), ...(render.report?.warnings ?? [])].map((note, index) => <p key={`${note}-${index}`}>{note}</p>)}</div> : null}
          <details className="render-progress"><summary>Persistent render progress <span>{render.checkpoints.length} scene checkpoints</span></summary><div>{render.checkpoints.map((checkpoint, index) => <article key={checkpoint.sceneId}><div><span className="pillar">Scene {checkpoint.sceneNumber ?? index + 1}</span><span className="asset-readiness">{statusLabel(checkpoint.status)}</span></div><small>{checkpoint.stage ? `${statusLabel(checkpoint.stage)} · ` : ""}{checkpoint.error ?? checkpoint.outputPath ?? "Awaiting output"}</small></article>)}</div></details>
          <div className="render-artifacts"><span className="pillar">Persistent artifacts</span><p>Manifest: {render.render.manifestPath ?? "Pending"}<br />Report: {render.render.reportPath ?? "Pending"}</p></div>
        </> : null}
      </section>
    </main>
  );
}

function BriefSection({ title, items }: { title: string; items?: readonly string[] }) {
  if (!items?.length) return null;
  return <section className="brief-section"><h3>{title}</h3><ul>{items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul></section>;
}

function QualityMetric({ label, value, inverse = false }: { label: string; value: number; inverse?: boolean }) {
  return <div className={inverse ? "quality-risk" : ""}><span>{label}</span><strong>{value}<small>/100</small></strong></div>;
}

function AssetMetric({ label, value }: { label: string; value: string }) {
  return <div><span>{label}</span><strong>{value}</strong></div>;
}

function assetProgressLabel(stage: string | undefined, status: string) {
  const stageLabels: Record<string, string> = { SEARCHING: "Searching", DOWNLOADING: "Downloading", PREPARING: "Preparing", COMPLETE: "Complete", FAILED: "Failed" };
  if (stage && stageLabels[stage]) return stageLabels[stage];
  return status === "SUCCEEDED" ? "Complete" : status === "FAILED" ? "Failed" : "Searching";
}

function formatBytes(bytes: number | null | undefined) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(milliseconds: number | null | undefined) {
  if (milliseconds == null || milliseconds <= 0) return "—";
  const seconds = milliseconds / 1000;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}
