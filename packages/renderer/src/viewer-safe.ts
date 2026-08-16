import type { Asset, Scene, SceneVisualType } from "@factory/domain";
import { FactoryError } from "@factory/shared";

export type CompositionFamily = "FULLSCREEN_MEDIA" | "TECHNICAL_SCHEMATIC" | "TIMELINE" | "SYSTEM_FLOW" | "CAUSE_EFFECT" | "TWO_ENTITY_COMPARE" | "MECHANISM_DIAGRAM" | "ENTITY_RELATION" | "DOCUMENT_SOURCE" | "MAP" | "NUMBER_FOCUS" | "LEFT_TEXT_RIGHT_VISUAL" | "CENTER_VISUAL_CAPTION";
export type RenderVisualType = SceneVisualType | "REAL_MEDIA" | "SOURCE_CARD";
export interface ViewerText { text: string; role: "TITLE" | "SUBTITLE" | "LABEL" | "METRIC"; }
export interface ViewerScenePlan { sceneId: string; sceneNumber: number; renderVisualType: RenderVisualType; composition: CompositionFamily; text: ViewerText[]; realMedia: boolean; acceptableFallback: boolean; chartValid: boolean; documentValid: boolean; iconValid: boolean; iconKey: "AIRCRAFT" | "REGULATOR" | "SYSTEM" | "WARNING" | null; }
export type VisualClassification = "REAL_MEDIA" | "MEANINGFUL_PROGRAMMATIC" | "GENERIC_FALLBACK";
export interface ViewerQuality { passed: boolean; hardFailures: string[]; warnings: string[]; score: number; dimensions: Record<string, number>; genericFallback: boolean; classification: VisualClassification; }

const debugPattern = /\b(support\b.*\bwithout adding|highlight only|stock[ _-]?video|stock[ _-]?image|b[ _-]?roll|icon[ _-]?animation|\bdocument\b|infographic|kinetic[ _-]?text|fallback|visual intent|search query|renderer instruction|agent instruction|provider debug|fact\s*[12]|value\s*[12]|item\s*[12])\b/i;
const internalPattern = /\b(visualintent|searchqueries?|imageprompt|videoprompt|fallbackreason|internalnotes?|rendererinstruction|agentinstruction|providerdebugtext|claimids?|job metadata)\b/i;
const placeholderPattern = /^(fact|value|item)\s*\d+$/i;
const allowedViewerText = (value: string): string => value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
const compact = (value: string) => allowedViewerText(value).slice(0, 72);
const isMedia = (asset?: Asset) => Boolean(asset?.localPath && /^(video\/(mp4|webm|ogg)|image\/(jpeg|png|webp))$/.test(asset.mimeType ?? ""));
const iconFor = (scene: Scene) => /aircraft|boeing|737|max|flight|runway/i.test(`${scene.visualDescription} ${scene.searchQueries.join(" ")}`) ? "AIRCRAFT" : /faa|regulator|authority|safety/i.test(`${scene.visualDescription} ${scene.searchQueries.join(" ")}`) ? "REGULATOR" : /software|mcas|system|sensor/i.test(`${scene.visualDescription} ${scene.searchQueries.join(" ")}`) ? "SYSTEM" : "WARNING";

export const isBannedViewerText = (value: string): boolean => debugPattern.test(value) || internalPattern.test(value) || placeholderPattern.test(value.trim());
export const layoutText = (value: string, role: ViewerText["role"]): string[] => {
  const text = compact(value);
  if (!text || isBannedViewerText(text)) return [];
  const maxPerLine = role === "TITLE" ? 30 : role === "METRIC" ? 18 : 42;
  const words = text.split(" "); const lines: string[] = []; let line = "";
  for (const word of words) { if (word.length > maxPerLine) throw new FactoryError("VIEWER_TEXT_OVERFLOW", "Viewer text contains an unbreakable overlong token"); const next = line ? `${line} ${word}` : word; if (next.length > maxPerLine) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line);
  if (lines.length > 2) throw new FactoryError("VIEWER_TEXT_OVERFLOW", "Viewer text exceeds the two-line safe layout limit");
  return lines;
};

const chooseComposition = (scene: Scene, realMedia: boolean): CompositionFamily => {
  if (realMedia) return "FULLSCREEN_MEDIA";
  if (scene.mapSpec || scene.visualType === "MAP") return "MAP";
  if (scene.chartSpec?.chartType === "TIMELINE" || /timeline|chronolog|date|history|year/i.test(`${scene.visualDescription} ${scene.visualIntent}`)) return "TIMELINE";
  if (scene.visualType === "DOCUMENT" || scene.documentSpec) return "DOCUMENT_SOURCE";
  if (/sensor|software|mcas|system|comput|autopilot|override|input|schematic|architecture/i.test(`${scene.visualDescription} ${scene.visualIntent}`)) return "TECHNICAL_SCHEMATIC";
  if (/cause|effect|consequence|result|cost|grounding|grounded|fail|incentive/i.test(`${scene.visualDescription} ${scene.visualIntent}`)) return "CAUSE_EFFECT";
  if (/mechanism|how it|process|step|flow|loop/i.test(`${scene.visualDescription} ${scene.visualIntent}`)) return "MECHANISM_DIAGRAM";
  if (/versus|vs|compar|airline|compet|boeing vs|airbus/i.test(`${scene.visualDescription} ${scene.visualIntent}`)) return "TWO_ENTITY_COMPARE";
  if (/relation|regulator|faa|delegat|oversight|authority|pressure/i.test(`${scene.visualDescription} ${scene.visualIntent}`)) return "ENTITY_RELATION";
  if (["ICON_ANIMATION", "INFOGRAPHIC"].includes(scene.visualType)) return "SYSTEM_FLOW";
  if (scene.visualType === "KINETIC_TEXT") return "NUMBER_FOCUS";
  const families: CompositionFamily[] = ["TECHNICAL_SCHEMATIC", "SYSTEM_FLOW", "CAUSE_EFFECT", "TWO_ENTITY_COMPARE", "TIMELINE", "NUMBER_FOCUS"];
  return families[(scene.sceneNumber - 1) % families.length]!;
};

export const buildViewerScenePlan = (scene: Scene, asset?: Asset): ViewerScenePlan => {
  const realMedia = isMedia(asset);
  const chart = scene.chartSpec;
  const chartValid = Boolean(chart && chart.title && !isBannedViewerText(chart.title) && chart.values.length > 0 && chart.labels.length === chart.values.length && chart.labels.every((label) => label.trim() && !isBannedViewerText(label)) && chart.sourceClaimIds.length > 0);
  const documentValid = Boolean(scene.documentSpec && asset?.sourceUrl && /^(https?):/i.test(asset.sourceUrl) && isMedia(asset));
  const iconValid = scene.visualType !== "ICON_ANIMATION" || Boolean(iconFor(scene));
  let renderVisualType: RenderVisualType;
  if (realMedia && (scene.visualType === "STOCK_VIDEO" || scene.visualType === "B_ROLL" || scene.visualType === "STOCK_IMAGE")) renderVisualType = "REAL_MEDIA";
  else if (scene.visualType === "DOCUMENT" && !documentValid) renderVisualType = "INFOGRAPHIC";
  else if ((scene.visualType === "STOCK_VIDEO" || scene.visualType === "B_ROLL" || scene.visualType === "STOCK_IMAGE") && !realMedia) renderVisualType = "INFOGRAPHIC";
  else if (scene.visualType === "CHART" && !chartValid) renderVisualType = "INFOGRAPHIC";
  else renderVisualType = scene.visualType;
  const text: ViewerText[] = [];
  for (const candidate of scene.onScreenText) { const cleaned = compact(candidate); if (cleaned && !isBannedViewerText(cleaned)) text.push({ text: cleaned, role: text.length ? "SUBTITLE" : "TITLE" }); }
  if (renderVisualType === "CHART" && chartValid) { text.length = 0; text.push({ text: compact(chart!.title), role: "TITLE" }); for (let index = 0; index < Math.min(3, chart!.labels.length); index += 1) text.push({ text: compact(`${chart!.labels[index]} ${chart!.values[index]}${chart!.unit ? ` ${chart!.unit}` : ""}`), role: "METRIC" }); }
  for (const item of text) layoutText(item.text, item.role);
  const iconKey = !realMedia && (renderVisualType === "INFOGRAPHIC" || scene.visualType === "ICON_ANIMATION" || scene.visualType === "DOCUMENT") ? iconFor(scene) : null;
  return { sceneId: scene.id, sceneNumber: scene.sceneNumber, renderVisualType, composition: chooseComposition(scene, realMedia), text: text.slice(0, 3), realMedia, acceptableFallback: !realMedia && renderVisualType !== "STOCK_VIDEO" && renderVisualType !== "B_ROLL" && renderVisualType !== "STOCK_IMAGE", chartValid, documentValid, iconValid, iconKey };
};

export const evaluateViewerPlan = (plan: ViewerScenePlan): ViewerQuality => {
  const hardFailures = plan.text.filter((item) => isBannedViewerText(item.text)).map((item) => `Banned viewer text: ${item.text}`);
  if (!plan.iconValid) hardFailures.push("Empty icon placeholder");
  if (plan.renderVisualType === "CHART" && !plan.chartValid) hardFailures.push("Invalid chart rendered");
  if (plan.renderVisualType === "DOCUMENT" && !plan.documentValid) hardFailures.push("Fake document rendered");
  if ((plan.renderVisualType === "STOCK_VIDEO" || plan.renderVisualType === "B_ROLL") && !plan.realMedia) hardFailures.push("Programmatic fallback masquerades as stock media");
  const isMeaningfulFamily = ["TECHNICAL_SCHEMATIC", "SYSTEM_FLOW", "CAUSE_EFFECT", "MECHANISM_DIAGRAM", "TWO_ENTITY_COMPARE", "ENTITY_RELATION", "TIMELINE", "DOCUMENT_SOURCE", "MAP", "NUMBER_FOCUS"].includes(plan.composition);
  const meaningfulProgrammatic = !plan.realMedia && (plan.renderVisualType === "MAP" || (plan.renderVisualType === "CHART" && plan.chartValid) || plan.renderVisualType === "ICON_ANIMATION" || plan.renderVisualType === "KINETIC_TEXT" || (plan.renderVisualType === "INFOGRAPHIC" && isMeaningfulFamily));
  const classification: VisualClassification = plan.realMedia ? "REAL_MEDIA" : meaningfulProgrammatic ? "MEANINGFUL_PROGRAMMATIC" : "GENERIC_FALLBACK", genericFallback = classification === "GENERIC_FALLBACK";
  const dimensions = { realMediaQuality: plan.realMedia ? 100 : 35, semanticRelevance: plan.realMedia ? 90 : meaningfulProgrammatic ? 86 : 45, layoutQuality: 92, textSafety: hardFailures.length ? 0 : 100, visualVariety: 86, documentQuality: plan.documentValid ? 100 : plan.renderVisualType === "INFOGRAPHIC" ? 85 : 90, chartQuality: plan.renderVisualType !== "CHART" || plan.chartValid ? 90 : 0, fallbackQuality: meaningfulProgrammatic ? 88 : 30, firstThirtySecondsQuality: plan.sceneNumber <= 4 ? (plan.realMedia ? 100 : meaningfulProgrammatic ? 84 : 35) : 88 };
  const score = Math.round(Object.values(dimensions).reduce((sum, value) => sum + value, 0) / Object.values(dimensions).length);
  return { passed: hardFailures.length === 0, hardFailures, warnings: plan.realMedia ? [] : [classification === "MEANINGFUL_PROGRAMMATIC" ? "Uses a claim-specific programmatic visual" : "Generic fallback requires visual enrichment"], score, dimensions, genericFallback, classification };
};
