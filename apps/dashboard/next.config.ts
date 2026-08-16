import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@factory/assets",
    "@factory/config",
    "@factory/database",
    "@factory/domain",
    "@factory/ideation",
    "@factory/observability",
    "@factory/pipeline",
    "@factory/providers",
    "@factory/research",
    "@factory/renderer",
    "@factory/script",
    "@factory/storyboard",
    "@factory/voiceover",
    "@factory/shared"
  ]
};

export default nextConfig;
