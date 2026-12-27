import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
// The worker entries — loading them in a worker is pubid-ts#232's
// deliverable; these checks pin the property that makes it possible:
// no node:* module anywhere in their import graphs.
import { build, transform, type Plugin } from "esbuild";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// The compiled-tree closure of a module: relative specifiers resolve
// and recurse; bare specifiers are collected as externals.
function walk(entryUrl: URL): { modules: URL[]; externals: Set<string> } {
  const seen = new Map<string, URL>();
  const externals = new Set<string>();
  const queue = [entryUrl];
  while (queue.length > 0) {
    const url = queue.pop()!;
    const key = url.href;
    if (seen.has(key)) continue;
    let source: string;
    try {
      source = readFileSync(url, "utf8");
    } catch {
      continue;
    }
    seen.set(key, url);
    // Comments first: compiled doc comments quote consumer-facing
    // imports ("from \"@pubid/...\") that are not module edges.
    const code = source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:"'`\w])\/\/[^\n]*/g, "$1");
    // Compiled output is one statement per line: `import … from "…";`,
    // `export … from "…";` and bare `import "…";`.
    const specs = [...code.matchAll(/(?:\bfrom|\bimport)\s*["']([^"']+)["']/g)].map((m) => m[1]!);
    for (const spec of specs) {
      if (!spec.startsWith(".")) {
        externals.add(spec);
        continue;
      }
      queue.push(new URL(spec, url));
    }
  }
  return { modules: [...seen.values()], externals };
}

function distTestSrc(path: string): URL {
  return new URL(`../src/${path}`, import.meta.url);
}

// Every flavor parses through its bundled PARG artifact (the PARG SSOT
// wave deleted the last hand-written grammar); nist and ieee ride
// parg/worker.ts's named registry, the rest their own artifact module.
const ARTIFACT_FLAVORS = [
  "aami", "aia", "amca", "ansi", "api", "asd_stan", "ashrae", "asme", "astm", "bipm", "bsi",
  "calconnect", "ccsds", "cen_cenelec", "cie", "csa", "doi", "easc", "ecma", "etsi", "evs",
  "gb", "gost", "iala", "iana", "idf", "iec", "ietf", "iho", "isbn", "iso", "itu", "jcgm",
  "jis", "nema", "oasis", "ogc", "oiml", "omg", "plateau", "sae", "tgpp", "ul", "un", "w3c",
  "xsf",
];


const WORKER_ENTRIES = [
  "flavors/nist/worker.js",
  "flavors/ieee/worker.js",
  // The composer: a consumer may import the registry alone and resolve
  // every worker-available flavor from it.
  "flavors/worker-registry.js",
  ...ARTIFACT_FLAVORS.map((flavor) => `flavors/${flavor}/worker.js`),
];


test("each artifact worker entry bundles its own artifact and no other", () => {
  for (const flavor of ARTIFACT_FLAVORS) {
    const { modules } = walk(distTestSrc(`flavors/${flavor}/worker.js`));
    const artifacts = modules
      .map((url) => /\/parg\/artifacts\/([a-z0-9_]+)\.js$/.exec(url.pathname)?.[1])
      .filter((name) => name !== undefined);
    assert.deepEqual(artifacts, [flavor], `flavors/${flavor}/worker.js must bundle only ${flavor}'s artifact`);
  }
});

test("no hand-written grammar remains anywhere in src (PARG SSOT)", () => {
  const flavorsDir = distTestSrc("flavors/");
  const offenders: string[] = [];
  for (const dirent of readdirSync(flavorsDir, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    const dirUrl = new URL(`${dirent.name}/`, flavorsDir);
    for (const file of readdirSync(dirUrl)) {
      if (!file.endsWith(".ts")) continue;
      const source = readFileSync(new URL(file, dirUrl), "utf8");
      if (file.endsWith(".worker.ts")) {
        offenders.push(`flavors/${dirent.name}/${file}: hand worker grammars are deleted`);
      } else if (source.includes(".as(") && source.includes("rule(")) {
        offenders.push(`flavors/${dirent.name}/${file}: grammar rule() calls are hand-written parsing`);
      }
    }
  }
  assert.deepEqual(offenders, [], "every grammar lives in pubid-grammar's .parg; pubid-ts ships only the artifact, the substrate and the semantic delta");
  // Every flavor that has a generated substrate ships a worker entry.
  const missing = readdirSync(flavorsDir, { withFileTypes: true })
    .filter((dirent) => dirent.isDirectory())
    .filter((dirent) => existsSync(new URL(`${dirent.name}/generated/substrate.ts`, flavorsDir)))
    .filter((dirent) => !existsSync(new URL(`${dirent.name}/worker.ts`, flavorsDir)))
    .map((dirent) => dirent.name);
  assert.deepEqual(missing, [], "each substrate needs a worker entry beside it");
});


test("the worker entries' import graphs carry no node module", () => {
  for (const entry of WORKER_ENTRIES) {
    const { externals } = walk(distTestSrc(entry));
    const nodeSpecs = [...externals].filter((spec) => spec.startsWith("node:"));
    assert.deepEqual(
      nodeSpecs,
      [],
      `${entry} must not reach any node:* module`,
    );
    // The only allowed bare specifier is parsanol's browser engine.
    const allowed = ["parsanol/browser"];
    assert.deepEqual(
      [...externals].sort(),
      allowed,
      `${entry} must not drag package dependencies beyond parsanol/browser`,
    );
  }
});

test("the lane-keys module has no imports at all", () => {
  const { modules, externals } = walk(distTestSrc("lane-keys.js"));
  assert.equal(modules.length, 1, "lane-keys.js must import no module");
  assert.deepEqual([...externals], [], "lane-keys.js must import no package");
});

test("the worker entries never reach the fs-backed runtime module", () => {
  for (const entry of WORKER_ENTRIES) {
    const { modules } = walk(distTestSrc(entry));
    const tainted = modules.filter((url) => /\/parg\/runtime\.js$/.test(url.pathname));
    assert.deepEqual(
      tainted.map((url) => url.pathname),
      [],
      `${entry} must not import src/parg/runtime.js (the node:fs loader)`,
    );
  }
});

test("the node entries keep the fs path (the split is additive)", () => {
  for (const entry of ["flavors/nist/index.js", "flavors/ieee/index.js"]) {
    const { externals } = walk(distTestSrc(entry));
    assert.ok(
      externals.has("node:fs"),
      `${entry} must keep loading the artifact from disk for node consumers`,
    );
  }
});

test("the bundled artifact modules match the vendored payloads", () => {
  // One source of truth: the generated src/parg/artifacts/*.ts strings
  // must be byte-identical to vendor/parg/*.json — the same checksummed
  // payloads the node path reads from disk. Stale bundles fail here the
  // same way the api-reference drift gate does; regenerate with
  // `npm run artifact:emit`.
  const bundledGrammars = readdirSync(new URL("../src/parg/artifacts/", import.meta.url))
    .filter((name) => name.endsWith(".js"))
    .map((name) => name.replace(/\.js$/, ""));
  assert.deepEqual(
    [...bundledGrammars].sort(),
    ["ieee", "nist", ...ARTIFACT_FLAVORS].sort(),
    "src/parg/artifacts must bundle exactly the artifacts the worker entries import",
  );
  for (const grammar of bundledGrammars) {
    const bundled = readFileSync(
      new URL(`../src/parg/artifacts/${grammar}.js`, import.meta.url),
      "utf8",
    );
    const vendored = readFileSync(
      new URL(`../../vendor/parg/${grammar}.json`, import.meta.url),
      "utf8",
    );
    // The export line is matched line-wise (not with a `.` regex over
    // the whole file): the artifact JSON carries U+2028/U+2029 line
    // separators, which `.` never matches.
    const line = bundled.split("\n").find((l) => l.startsWith("export default "));
    assert.ok(line, `${grammar}.js must be a single default-exported string`);
    assert.ok(line.endsWith('";'), `${grammar}.js must be a single default-exported string`);
    assert.equal(
      JSON.parse(line.replace(/^export default /, "").replace(/;$/, "")),
      vendored,
      `${grammar}'s bundled artifact drifted from vendor/parg`,
    );
  }
});

test("the worker entries bundle with esbuild --platform=neutral (no node externals)", async () => {
  for (const entry of WORKER_ENTRIES) {
    // platform=neutral has no node built-in resolver: any node:* import
    // in the graph fails the build, so a clean build IS the bundle
    // check (the issue's acceptance bar).
    const result = await build({
      entryPoints: [new URL(`../src/${entry}`, import.meta.url).pathname],
      platform: "neutral",
      format: "esm",
      bundle: true,
      write: false,
      logLevel: "silent",
    });
    const output = result.outputFiles.map((f) => f.text).join("");
    assert.ok(output.length > 0, `${entry} must bundle to output`);
    assert.ok(
      !/["']node:[a-z]+["']/.test(output),
      `${entry}'s neutral bundle must contain no node: specifier`,
    );
  }
});

const COMPILED_SOURCE_ROOT = fileURLToPath(new URL("../src", import.meta.url));
const INSTALLED_PACKAGE_ROOT = "/consumer/node_modules/@pubid/pubid/dist";

const loadAsInstalledPackage: Plugin = {
  name: "load-as-installed-package",
  setup(builder) {
    builder.onResolve({ filter: /.*/ }, (args) => {
      if (args.kind !== "entry-point" && !args.path.startsWith(".")) return { external: true };
      const importerDirectory = args.kind === "entry-point"
        ? COMPILED_SOURCE_ROOT
        : args.resolveDir.replace(INSTALLED_PACKAGE_ROOT, COMPILED_SOURCE_ROOT);
      return {
        path: resolve(importerDirectory, args.path).replace(COMPILED_SOURCE_ROOT, INSTALLED_PACKAGE_ROOT),
      };
    });
    builder.onLoad({ filter: /.*/ }, (args) => ({
      contents: readFileSync(args.path.replace(INSTALLED_PACKAGE_ROOT, COMPILED_SOURCE_ROOT), "utf8"),
      resolveDir: dirname(args.path),
      loader: "js",
    }));
  },
};

test("a consumer bundle of the package with legalComments eof (the wrangler default) parses", async () => {
  for (const entry of ["index.js", ...WORKER_ENTRIES]) {
    const result = await build({
      entryPoints: [entry],
      platform: "node",
      format: "esm",
      bundle: true,
      legalComments: "eof",
      write: false,
      logLevel: "silent",
      plugins: [loadAsInstalledPackage],
    });
    const output = result.outputFiles.map((f) => f.text).join("");
    assert.match(output, /Bundled license information/, `${entry} must bundle as a node_modules package`);
    await assert.doesNotReject(
      transform(output, { format: "esm", logLevel: "silent" }),
      `${entry}'s consumer bundle must parse`,
    );
  }
});
