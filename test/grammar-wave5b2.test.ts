import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";
import { canonicalKey } from "../src/internal/compare.js";
import * as saeSubstrate from "../src/flavors/sae/generated/substrate.js";
import { saeWorkerRuntime } from "../src/flavors/sae/grammar.worker.js";
import { makeSaeGrammarImplementation } from "../src/flavors/sae/implementation.js";
import * as jcgmSubstrate from "../src/flavors/jcgm/generated/substrate.js";
import { jcgmWorkerRuntime } from "../src/flavors/jcgm/grammar.worker.js";
import { makeJcgmGrammarImplementation } from "../src/flavors/jcgm/implementation.js";
import * as oasisSubstrate from "../src/flavors/oasis/generated/substrate.js";
import { oasisWorkerRuntime } from "../src/flavors/oasis/grammar.worker.js";
import { makeOasisGrammarImplementation } from "../src/flavors/oasis/implementation.js";
import * as xsfSubstrate from "../src/flavors/xsf/generated/substrate.js";
import { xsfWorkerRuntime } from "../src/flavors/xsf/grammar.worker.js";
import { makeXsfGrammarImplementation } from "../src/flavors/xsf/implementation.js";
import type { TreeObject } from "../src/grammar/engine.js";

// Grammar wave 5 batch 2 (pubid/pubid-grammar#158): sae, eu, jcgm,
// oasis, xsf move to the generated substrate. sae retires the lookup
// tier (the corpus-mode parse lane was its only one); eu rides the
// artifact-runtime lane; jcgm/oasis/xsf retire their hand-combinator
// grammars.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every sae corpus case passes through the substrate", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("sae")!;
  const impl = grammarImplementation("sae")!;
  assert.ok(impl, "sae is grammar-backed");
  const report = runFlavor("sae", payloads, impl, new PendingRegistry());
  assert.equal(report.failures.length, 0, report.failures.join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases, payloads.cases.length);
  assert.ok(report.cases > 0);
});

test("sae parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("sae")!;
  // The USCAR dash revision and the metric M the 15-row corpus lacks.
  assert.equal(impl.parse("SAE USCAR-2-6").toHuman(), "SAE USCAR-2-6");
  assert.equal(impl.parse("SAE USCAR-2-6").toUrn(), "urn:sae:uscar:2-6");
  // The hyphen-free DOI spelling canonicalizes to the printed family.
  assert.equal(impl.parse("SAE AMSQQA250/4B").toHuman(), "SAE AMS-QQ-A-250/4B");
  // The spaced separator alias normalizes (corpus _normalization.yaml).
  assert.equal(impl.parse("SAE J 3016").toHuman(), "SAE J3016");
  // A dash number joins the number outside the USCAR family.
  assert.equal(canonicalKey(impl.parse("SAE J1939-71:2020").toHash()), canonicalKey({
    _type: "pubid:sae:identifier",
    number: "1939-71",
    year: "2020",
    type: { abbr: "J" },
  }));
});

test("sae rejects non-identifiers", () => {
  const impl = grammarImplementation("sae")!;
  assert.throws(() => impl.parse("nonsense"));
  // The bare-year underscore spelling: a dash number is at most three
  // digits and a _date needs six, so _2021 is neither.
  assert.throws(() => impl.parse("SAE J3016_2021"));
  assert.throws(() => impl.parse("SAE XYZ1"));
});

test("sae worker engine agrees with the artifact on every corpus row", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("sae")!;
  saeSubstrate.registerRuntime(saeWorkerRuntime);
  const worker = makeSaeGrammarImplementation(
    (body) => saeSubstrate.boundToWire(saeSubstrate.parseBound(body)) as TreeObject,
  );
  const node = grammarImplementation("sae")!;
  for (const testCase of payloads.cases) {
    const input = testCase.representations.human;
    let workerHash: unknown;
    let workerOk = true;
    try {
      workerHash = JSON.stringify(worker.parse(input).toHash());
    } catch {
      workerOk = false;
    }
    let nodeOk = true;
    let nodeHash: unknown;
    try {
      nodeHash = JSON.stringify(node.parse(input).toHash());
    } catch {
      nodeOk = false;
    }
    assert.equal(
      workerOk,
      nodeOk,
      `accept/reject drift at ${testCase.id} (${input}): worker ${workerOk}, node ${nodeOk}`,
    );
    if (workerOk) assert.equal(workerHash, nodeHash, `hash drift at ${testCase.id} (${input})`);
  }
});

test("sae worker engine keeps the open-ended spellings", () => {
  saeSubstrate.registerRuntime(saeWorkerRuntime);
  const worker = makeSaeGrammarImplementation(
    (body) => saeSubstrate.boundToWire(saeSubstrate.parseBound(body)) as TreeObject,
  );
  assert.equal(worker.parse("SAE USCAR-2-6").toUrn(), "urn:sae:uscar:2-6");
  assert.equal(worker.parse("SAE AMS4121J").toHuman(), "SAE AMS4121J");
  assert.equal(worker.parse("SAE AS5259/7A_A1").toHuman(), "SAE AS5259/7A_A1");
});

test("jcgm worker engine agrees with the artifact on every corpus row", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("jcgm")!;
  jcgmSubstrate.registerRuntime(jcgmWorkerRuntime);
  const worker = makeJcgmGrammarImplementation(
    (body) => jcgmSubstrate.boundToWire(jcgmSubstrate.parseBound(body)) as TreeObject,
  );
  const node = grammarImplementation("jcgm")!;
  for (const testCase of payloads.cases) {
    const input = testCase.representations.human;
    let workerHash: string | undefined;
    try {
      workerHash = JSON.stringify(worker.parse(input).toHash());
    } catch {
      // compared below
    }
    let nodeHash: string | undefined;
    try {
      nodeHash = JSON.stringify(node.parse(input).toHash());
    } catch (err) {
      assert.fail(`jcgm ${testCase.id} (${input}) rejected on the node lane: ${err}`);
    }
    assert.equal(workerHash, nodeHash, `hash drift at ${testCase.id} (${input})`);
  }
});

test("oasis worker engine agrees with the artifact on every corpus row", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("oasis")!;
  oasisSubstrate.registerRuntime(oasisWorkerRuntime);
  const worker = makeOasisGrammarImplementation(
    (body) => oasisSubstrate.boundToWire(oasisSubstrate.parseBound(body)) as TreeObject,
  );
  const node = grammarImplementation("oasis")!;
  for (const testCase of payloads.cases) {
    const input = testCase.representations.human;
    assert.equal(
      canonicalKey(worker.parse(input).toHash()),
      canonicalKey(node.parse(input).toHash()),
      `hash drift at ${testCase.id} (${input})`,
    );
  }
});

test("xsf worker engine agrees with the artifact on every corpus row", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("xsf")!;
  xsfSubstrate.registerRuntime(xsfWorkerRuntime);
  const worker = makeXsfGrammarImplementation(
    (body) => xsfSubstrate.boundToWire(xsfSubstrate.parseBound(body)) as TreeObject,
  );
  const node = grammarImplementation("xsf")!;
  for (const testCase of payloads.cases) {
    const input = testCase.representations.human;
    assert.equal(
      canonicalKey(worker.parse(input).toHash()),
      canonicalKey(node.parse(input).toHash()),
      `hash drift at ${testCase.id} (${input})`,
    );
  }
});
