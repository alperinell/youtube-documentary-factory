import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Scene } from "@factory/domain";
import { concatenatePcmWav, defaultPronunciationDictionary, inspectPcmWav, normalizeForSpeech, segmentScenes } from "./index.js";

const temporaryDirectories: string[] = [];
afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

const scene = (id: string, narrationText: string): Scene => ({ id, narrationText } as Scene);

describe("spoken normalization", () => {
  it("normalizes money, aircraft variants, dates, and documentary acronyms without changing source text", () => {
    const source = "The FAA and SSRN reviewed Boeing 737-9 MAX on 07.20.2024. It cost $1.9 billion.";
    const result = normalizeForSpeech(source);

    expect(result.text).toContain("F A A");
    expect(result.text).toContain("S S R N");
    expect(result.text).toContain("boh-ing");
    expect(result.text).toContain("seven thirty-seven dash nine");
    expect(result.text).toContain("July twentieth, two thousand twenty-four");
    expect(result.text).toContain("one point nine billion dollars");
    expect(result.appliedOverrides).toEqual(expect.arrayContaining(["FAA", "SSRN", "Boeing", "MAX"]));
    expect(source).toBe("The FAA and SSRN reviewed Boeing 737-9 MAX on 07.20.2024. It cost $1.9 billion.");
  });

  it("supports caller pronunciation overrides and normalizes standalone aircraft references", () => {
    const result = normalizeForSpeech("Boeing 737 and Lion Air reported in 2019.", { ...defaultPronunciationDictionary, Boeing: "BOH-ing", "Lion Air": "lee-on air" });

    expect(result.text).toContain("BOH-ing seven thirty-seven");
    expect(result.text).toContain("lee-on air");
    expect(result.text).toContain("two thousand nineteen");
    expect(result.appliedOverrides).toEqual(expect.arrayContaining(["Boeing", "Lion Air"]));
  });
});

describe("lossless scene segmentation", () => {
  it("groups complete scenes at natural sentence boundaries and reconstructs narration exactly", () => {
    const scenes = [
      scene("scene-1", "Every airline sells seats it does not have. "),
      scene("scene-2", "That sounds impossible, but it is calculated. "),
      scene("scene-3", "The system depends on passengers who never arrive."),
    ];

    const segments = segmentScenes(scenes, 10);

    expect(segments).toHaveLength(2);
    expect(segments.flatMap((segment) => segment.sceneIds)).toEqual(["scene-1", "scene-2", "scene-3"]);
    expect(segments.map((segment) => segment.sourceText).join("")).toBe(scenes.map((item) => item.narrationText).join(""));
    expect(segments[0]!.sceneIds).toEqual(["scene-1", "scene-2"]);
    expect(segments.every((segment) => segment.sceneWordWeights.length === segment.sceneIds.length)).toBe(true);
    expect(segments.every((segment) => segment.sceneWordWeights.every((weight) => weight > 0))).toBe(true);
  });

  it("rejects unsafe target sizes instead of creating unrecoverable tiny segments", () => {
    expect(() => segmentScenes([scene("scene-1", "A sentence.")], 9)).toThrow(/at least 10/);
  });
});

const pcmWav = (samples: number[], sampleRate = 8_000): Buffer => {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((sample, index) => data.writeInt16LE(sample, index * 2));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
};

describe("PCM WAV inspection and assembly", () => {
  it("measures real duration and reports audio QC signals from PCM data", async () => {
    const directory = await mkdtemp(join(tmpdir(), "voiceover-test-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "segment.wav");
    await writeFile(path, pcmWav([0, 0, 1_000, -1_000, 0, 0, 0, 0]));

    const info = await inspectPcmWav(path);

    expect(info.sampleRate).toBe(8_000);
    expect(info.channels).toBe(1);
    expect(info.bitsPerSample).toBe(16);
    expect(info.durationMs).toBe(1);
    expect(info.peak).toBeCloseTo(1_000 / 32_767, 5);
    expect(info.silenceRatio).toBeGreaterThan(0.5);
  });

  it("concatenates compatible segments into one measured track without adding a gap", async () => {
    const directory = await mkdtemp(join(tmpdir(), "voiceover-test-"));
    temporaryDirectories.push(directory);
    const first = join(directory, "segment-001.wav");
    const second = join(directory, "segment-002.wav");
    const output = join(directory, "narration.wav");
    await writeFile(first, pcmWav([1_000, 1_000, 1_000, 1_000]));
    await writeFile(second, pcmWav([-1_000, -1_000, -1_000, -1_000]));

    const result = await concatenatePcmWav([first, second], output);
    const finalBytes = await readFile(output);

    expect(result.durationMs).toBe(1);
    expect(result.dataLength).toBe(16);
    expect(finalBytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(finalBytes.toString("ascii", 8, 12)).toBe("WAVE");
    expect(finalBytes.readUInt32LE(40)).toBe(16);
  });

  it("rejects mixed PCM formats before producing a final track", async () => {
    const directory = await mkdtemp(join(tmpdir(), "voiceover-test-"));
    temporaryDirectories.push(directory);
    const first = join(directory, "segment-001.wav");
    const second = join(directory, "segment-002.wav");
    await writeFile(first, pcmWav([1_000, 1_000], 8_000));
    await writeFile(second, pcmWav([1_000, 1_000], 16_000));

    await expect(concatenatePcmWav([first, second], join(directory, "narration.wav"))).rejects.toThrow(/same PCM format/);
  });
});
