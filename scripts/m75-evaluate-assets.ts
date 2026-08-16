import { resolve } from "node:path";
import { SqliteDatabase } from "../packages/database/src/index.ts";
import { buildViewerScenePlan, evaluateViewerPlan } from "../packages/renderer/src/viewer-safe.ts";

const dbPath = resolve(process.argv[2] ?? "data/milestone-7.5-boeing.db");
const db = new SqliteDatabase({ filename: dbPath });

try {
  const project = db.listProjects().find((item) => item.title?.includes("Boeing 737 MAX"));
  if (!project) throw new Error("Boeing project not found");
  const board = db.getStoryboard(project.id);
  if (!board) throw new Error("Storyboard not found");
  const scenes = db.listScenes(board.id);
  const checkpoints = db.listAssetSceneCheckpoints(project.id);

  const results = scenes.map((scene) => {
    const cp = checkpoints.find((c) => c.sceneId === scene.id);
    const asset = cp?.selectedAssetId ? db.listAssetsForScene(scene.id).find((a) => a.id === cp.selectedAssetId) : undefined;
    const plan = buildViewerScenePlan(scene, asset);
    const quality = evaluateViewerPlan(plan);
    return {
      sceneNumber: scene.sceneNumber,
      visualType: scene.visualType,
      visualIntent: scene.visualIntent,
      searchQueries: scene.searchQueries,
      status: cp?.status,
      assetId: asset?.id,
      assetTitle: asset?.title || (asset ? asset.providerAssetId : "NONE"),
      assetPath: asset?.localPath,
      assetMime: asset?.mimeType,
      isRealMedia: plan.realMedia,
      isFallback: asset?.isFallback ?? false,
      relevanceScore: asset?.relevanceScore ?? 0,
      qualityScore: asset?.qualityScore ?? 0,
      overallScore: asset?.overallAssetScore ?? 0,
      renderVisualType: plan.renderVisualType,
      composition: plan.composition,
      classification: quality.classification,
      viewerScore: quality.score,
      hardFailures: quality.hardFailures,
      warnings: quality.warnings
    };
  });

  const realMedia = results.filter((r) => r.isRealMedia);
  const realMediaGte70 = realMedia.filter((r) => r.relevanceScore >= 70);
  const realMedia65To70 = realMedia.filter((r) => r.relevanceScore >= 65 && r.relevanceScore < 70);
  const realMediaLt65 = realMedia.filter((r) => r.relevanceScore < 65);
  const avgRealMediaRelevance = realMedia.length ? Math.round((realMedia.reduce((s, r) => s + r.relevanceScore, 0) / realMedia.length) * 10) / 10 : 0;
  const lowestRealMediaRelevance = realMedia.length ? Math.min(...realMedia.map((r) => r.relevanceScore)) : 0;
  const meaningfulProg = results.filter((r) => r.classification === "MEANINGFUL_PROGRAMMATIC");
  const genericFallback = results.filter((r) => r.classification === "GENERIC_FALLBACK");
  const firstThirty = results.filter((r) => r.sceneNumber <= 4);
  const avgViewerScore = Math.round(results.reduce((s, r) => s + r.viewerScore, 0) / results.length);
  const firstThirtyAvg = Math.round(firstThirty.reduce((s, r) => s + r.viewerScore, 0) / firstThirty.length);

  const summary = {
    totalScenes: results.length,
    selectedRealMediaCount: realMedia.length,
    realMediaPercent: (realMedia.length / results.length * 100).toFixed(1) + "%",
    realMediaRelevanceGte70Count: realMediaGte70.length,
    realMediaRelevance65To70Count: realMedia65To70.length,
    realMediaRelevanceLt65Count: realMediaLt65.length,
    averageSelectedRealMediaRelevance: avgRealMediaRelevance,
    lowestSelectedRealMediaRelevance: lowestRealMediaRelevance,
    meaningfulProgrammaticCount: meaningfulProg.length,
    meaningfulProgrammaticPercent: (meaningfulProg.length / results.length * 100).toFixed(1) + "%",
    genericFallbackCount: genericFallback.length,
    genericFallbackPercent: (genericFallback.length / results.length * 100).toFixed(1) + "%",
    realPlusMeaningfulPercent: ((realMedia.length + meaningfulProg.length) / results.length * 100).toFixed(1) + "%",
    viewerVisualScore: avgViewerScore,
    first30SecScore: firstThirtyAvg,
    targetCriteria: {
      "selected real media <65 = 0": realMediaLt65.length === 0,
      "generic fallback <= 20%": genericFallback.length / results.length <= 0.20,
      "real + meaningful >= 90%": (realMedia.length + meaningfulProg.length) / results.length >= 0.90,
      "viewer visual score >= 80": avgViewerScore >= 80,
      "first 30 sec score >= 80": firstThirtyAvg >= 80,
      "hard failures = 0": results.every((r) => r.hardFailures.length === 0)
    }
  };

  console.log("=== EVALUATION SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));

  console.log("\n=== FIRST 4 SCENES ===");
  for (const s of firstThirty) {
    console.log(`Scene ${s.sceneNumber} (${s.visualType}): realMedia=${s.isRealMedia}, class=${s.classification}, score=${s.viewerScore}, title=${s.assetTitle}, relevance=${s.relevanceScore}`);
  }

  console.log("\n=== REAL MEDIA WITH RELEVANCE < 70 ===");
  const low = realMedia.filter((r) => r.relevanceScore < 70);
  console.log(`Total real media with relevance < 70: ${low.length}`);
  for (const s of low.slice(0, 10)) {
    console.log(`Scene ${s.sceneNumber}: rel=${s.relevanceScore}, overall=${s.overallScore}, title=${s.assetTitle}, intent=${s.visualIntent}`);
  }
} finally {
  db.close();
}
