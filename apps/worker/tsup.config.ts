import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node24",
  clean: true,
  dts: true,
  sourcemap: true,
  external: ["better-sqlite3"],
  noExternal: [/^@factory\//]
});
