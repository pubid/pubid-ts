import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { grammarImplementation } from "../src/flavors/index.js";
import { ituWorkerGrammarImplementation } from "../src/flavors/itu/worker.js";
import { isoWorkerGrammarImplementation } from "../src/flavors/iso/worker.js";
import { iecWorkerGrammarImplementation } from "../src/flavors/iec/worker.js";
import { workerForeignResolver } from "../src/flavors/worker-registry.js";

// relaton-api-js#188: the node entry and the worker entries of one
// flavor share generated/substrate.js. A worker entry that registers its
// engine there replaces the node entry's engine in the same process, so
// each entry must parse through its own runtime.

const WASM = readFileSync(
  new URL("../../node_modules/parsanol/vendor/parsanol-web/parsanol_bg.wasm", import.meta.url),
);

test("the worker entries leave the node entries' runtimes alone", async () => {
  await ituWorkerGrammarImplementation(WASM);
  (await isoWorkerGrammarImplementation(WASM)).parse("ISO 8601-1:2019");
  (await iecWorkerGrammarImplementation(WASM)).parse("IEC 60601-1:2005");
  const resolve = await workerForeignResolver(WASM);
  resolve("iso")?.parse("ISO 9001:2015");
  resolve("itu")?.parse("ITU-T OB.101 (2016)");

  const rows: [string, string][] = [
    ["itu", "ITU-T X.509"],
    ["itu", "ITU-R BO.1073-1"],
    ["iso", "ISO 8601-1:2019"],
    ["iec", "IEC 60601-1:2005"],
  ];
  for (const [flavor, input] of rows) {
    const node = grammarImplementation(flavor);
    assert.ok(node, `${flavor} must have a node entry`);
    assert.equal(node.parse(input).toHuman(), input, `the ${flavor} node entry must parse ${input}`);
  }
});
