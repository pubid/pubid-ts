import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build, type Message } from "esbuild";
import { PubidUrn } from "../src/register-types.js";
import { resolveType, type BaseIdentifier } from "../src/model/identifier.js";
import { loadBundledCorpus } from "../src/corpus/artifact.js";

const PACKAGE_JSON_PATH = fileURLToPath(new URL("../../package.json", import.meta.url));
const COMPILED_SOURCE_ROOT = fileURLToPath(new URL("../src", import.meta.url));
const MINIMUM_FLAVOR_COVERAGE = 38;

const CONSUMER_ENTRY = [
  'import "@pubid/pubid/dist/flavors/register-types.js";',
  'export { fromSlug, generate } from "@pubid/pubid/dist/pubid-urn/index.js";',
].join("\n");

interface ConsumerBundle {
  fromSlug(slug: string): BaseIdentifier;
  generate(identifier: Record<string, unknown>): string;
}

function declaredSideEffects(): string[] {
  const manifest = JSON.parse(readFileSync(PACKAGE_JSON_PATH, "utf8")) as { sideEffects?: unknown };
  return Array.isArray(manifest.sideEffects) ? (manifest.sideEffects as string[]) : [];
}

function sideEffectPatternMatches(pattern: string, packagePath: string): boolean {
  const source = pattern
    .replace(/^\.\//, "")
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join("[^/]*");
  return new RegExp(`^${source}$`).test(packagePath);
}

function compiledModules(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return compiledModules(path);
    return entry.name.endsWith(".js") ? [path] : [];
  });
}

async function bundleAsConsumer(): Promise<{ bundle: ConsumerBundle; warnings: Message[] }> {
  const consumerRoot = mkdtempSync(join(tmpdir(), "pubid-consumer-"));
  try {
    const packageRoot = join(consumerRoot, "node_modules", "@pubid", "pubid");
    mkdirSync(packageRoot, { recursive: true });
    writeFileSync(join(packageRoot, "package.json"), readFileSync(PACKAGE_JSON_PATH));
    symlinkSync(COMPILED_SOURCE_ROOT, join(packageRoot, "dist"), "dir");
    const result = await build({
      stdin: { contents: CONSUMER_ENTRY, resolveDir: consumerRoot, loader: "js" },
      absWorkingDir: consumerRoot,
      preserveSymlinks: true,
      platform: "browser",
      format: "esm",
      bundle: true,
      write: false,
      logLevel: "silent",
    });
    const bundlePath = join(consumerRoot, "bundle.mjs");
    writeFileSync(bundlePath, result.outputFiles.map((file) => file.text).join(""));
    const bundle = (await import(pathToFileURL(bundlePath).href)) as ConsumerBundle;
    return { bundle, warnings: result.warnings };
  } finally {
    rmSync(consumerRoot, { recursive: true, force: true });
  }
}

function corpusUrnOfEachFlavor(): Map<string, string> {
  const urns = new Map<string, string>();
  for (const [flavor, payloads] of loadBundledCorpus().flavors) {
    for (const row of payloads.cases) {
      const identifier = row.identifier as Record<string, unknown> | null | undefined;
      const type = identifier?.["_type"];
      if (typeof type !== "string" || resolveType(type) === undefined) continue;
      try {
        urns.set(flavor, PubidUrn.generate(identifier!));
        break;
      } catch {
        continue;
      }
    }
  }
  return urns;
}

test("every module that registers an identifier type is a declared side effect", () => {
  const patterns = declaredSideEffects();
  const undeclared = compiledModules(COMPILED_SOURCE_ROOT)
    .filter((path) => /\bregisterType\(/.test(readFileSync(path, "utf8")))
    .map((path) => `dist/${relative(COMPILED_SOURCE_ROOT, path)}`)
    .filter((path) => path !== "dist/model/identifier.js")
    .filter((path) => !patterns.some((pattern) => sideEffectPatternMatches(pattern, path)));
  assert.deepEqual(undeclared, [], "package.json sideEffects must list every registration module");
});

test("a browser bundle of the bare register-types import decodes a slug of every flavor", async () => {
  const { bundle, warnings } = await bundleAsConsumer();
  assert.deepEqual(
    warnings.filter((warning) => warning.id === "ignored-bare-import").map((warning) => warning.text),
    [],
    "the bundler must keep the bare register-types import",
  );
  const urns = corpusUrnOfEachFlavor();
  const failures: string[] = [];
  for (const [flavor, urn] of urns) {
    try {
      const rebuilt = bundle.fromSlug(PubidUrn.toSlug(urn));
      if (bundle.generate(rebuilt.toHash()) !== urn) failures.push(`${flavor}: rebuilt a different URN`);
    } catch (error) {
      failures.push(`${flavor}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  assert.deepEqual(failures.slice(0, 5), [], `${failures.length} flavors failed to decode in the consumer bundle`);
  assert.ok(urns.size >= MINIMUM_FLAVOR_COVERAGE, `covered ${urns.size} flavors, floor ${MINIMUM_FLAVOR_COVERAGE}`);
});
