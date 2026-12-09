import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadCorpus } from "../src/corpus/loader.js";
import { grammarImplementation } from "../src/flavors/index.js";
import type { FlavorImplementation } from "../src/conformance/implementation.js";
import { apiWorkerGrammarImplementation } from "../src/flavors/api/worker.js";
import { ashraeWorkerGrammarImplementation } from "../src/flavors/ashrae/worker.js";
import { asmeWorkerGrammarImplementation } from "../src/flavors/asme/worker.js";
import { astmWorkerGrammarImplementation } from "../src/flavors/astm/worker.js";
import { calconnectWorkerGrammarImplementation } from "../src/flavors/calconnect/worker.js";
import { cieWorkerGrammarImplementation } from "../src/flavors/cie/worker.js";
import { eascWorkerGrammarImplementation } from "../src/flavors/easc/worker.js";
import { ecmaWorkerGrammarImplementation } from "../src/flavors/ecma/worker.js";
import { etsiWorkerGrammarImplementation } from "../src/flavors/etsi/worker.js";
import { ccsdsWorkerGrammarImplementation } from "../src/flavors/ccsds/worker.js";
import { gbWorkerGrammarImplementation } from "../src/flavors/gb/worker.js";
import { ialaWorkerGrammarImplementation } from "../src/flavors/iala/worker.js";
import { ianaWorkerGrammarImplementation } from "../src/flavors/iana/worker.js";
import { idfWorkerGrammarImplementation } from "../src/flavors/idf/worker.js";
import { ietfWorkerGrammarImplementation } from "../src/flavors/ietf/worker.js";
import { ihoWorkerGrammarImplementation } from "../src/flavors/iho/worker.js";
import { ituWorkerGrammarImplementation } from "../src/flavors/itu/worker.js";
import { jcgmWorkerGrammarImplementation } from "../src/flavors/jcgm/worker.js";
import { oasisWorkerGrammarImplementation } from "../src/flavors/oasis/worker.js";
import { ogcWorkerGrammarImplementation } from "../src/flavors/ogc/worker.js";
import { omgWorkerGrammarImplementation } from "../src/flavors/omg/worker.js";
import { plateauWorkerGrammarImplementation } from "../src/flavors/plateau/worker.js";
import { saeWorkerGrammarImplementation } from "../src/flavors/sae/worker.js";
import { tgppWorkerGrammarImplementation } from "../src/flavors/tgpp/worker.js";
import { w3cWorkerGrammarImplementation } from "../src/flavors/w3c/worker.js";
import { xsfWorkerGrammarImplementation } from "../src/flavors/xsf/worker.js";

// relaton-api-js#188: the artifact worker entries must answer exactly
// what the node entries answer, on every pinned corpus row. The worker
// entry parses through its own browser-engine runtime and never through
// the substrate's cached runtime, so the node entry loaded first in this
// process cannot stand in for it: the comparison is between two engines.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

const WASM = readFileSync(
  new URL("../../node_modules/parsanol/vendor/parsanol-web/parsanol_bg.wasm", import.meta.url),
);

const WORKER_ENTRIES: Record<string, (wasm: Uint8Array) => Promise<FlavorImplementation>> = {
  api: apiWorkerGrammarImplementation,
  ashrae: ashraeWorkerGrammarImplementation,
  asme: asmeWorkerGrammarImplementation,
  astm: astmWorkerGrammarImplementation,
  calconnect: calconnectWorkerGrammarImplementation,
  cie: cieWorkerGrammarImplementation,
  easc: eascWorkerGrammarImplementation,
  ecma: ecmaWorkerGrammarImplementation,
  ccsds: ccsdsWorkerGrammarImplementation,
  etsi: etsiWorkerGrammarImplementation,
  gb: gbWorkerGrammarImplementation,
  iala: ialaWorkerGrammarImplementation,
  iana: ianaWorkerGrammarImplementation,
  idf: idfWorkerGrammarImplementation,
  ietf: ietfWorkerGrammarImplementation,
  iho: ihoWorkerGrammarImplementation,
  itu: ituWorkerGrammarImplementation,
  jcgm: jcgmWorkerGrammarImplementation,
  oasis: oasisWorkerGrammarImplementation,
  ogc: ogcWorkerGrammarImplementation,
  omg: omgWorkerGrammarImplementation,
  plateau: plateauWorkerGrammarImplementation,
  sae: saeWorkerGrammarImplementation,
  tgpp: tgppWorkerGrammarImplementation,
  w3c: w3cWorkerGrammarImplementation,
  xsf: xsfWorkerGrammarImplementation,
};

function outcome(implementation: FlavorImplementation, input: string): string {
  try {
    return JSON.stringify(implementation.parse(input).toHash());
  } catch (error) {
    const rejection = error instanceof Error ? error : new Error(String(error));
    return `rejected ${rejection.name}: ${rejection.message}`;
  }
}

test("the artifact worker entries agree with the node entries on every corpus row", async () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  for (const [flavor, workerGrammarImplementation] of Object.entries(WORKER_ENTRIES)) {
    const payloads = corpus.flavors.get(flavor);
    assert.ok(payloads, `the corpus must carry ${flavor}`);
    const node = grammarImplementation(flavor);
    assert.ok(node, `${flavor} must have a node entry`);
    const worker = await workerGrammarImplementation(WASM);
    let acceptedCount = 0;
    for (const testCase of [...payloads.cases, ...payloads.negatives, ...payloads.debt]) {
      const input = testCase.input ?? testCase.representations?.human;
      if (input === undefined) continue;
      const workerOutcome = outcome(worker, input);
      assert.equal(
        workerOutcome,
        outcome(node, input),
        `${flavor} worker/node drift at ${testCase.id} (${input})`,
      );
      if (!workerOutcome.startsWith("rejected ")) acceptedCount++;
    }
    assert.ok(acceptedCount > 0, `${flavor}: the worker entry must accept at least one corpus row`);
  }
});
