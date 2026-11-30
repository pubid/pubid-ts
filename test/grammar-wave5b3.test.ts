import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";
import { canonicalKey } from "../src/internal/compare.js";
import * as eascSubstrate from "../src/flavors/easc/generated/substrate.js";
import { eascWorkerRuntime } from "../src/flavors/easc/grammar.worker.js";
import { makeEascGrammarImplementation } from "../src/flavors/easc/implementation.js";
import * as ecmaSubstrate from "../src/flavors/ecma/generated/substrate.js";
import { ecmaWorkerRuntime } from "../src/flavors/ecma/grammar.worker.js";
import { makeEcmaGrammarImplementation } from "../src/flavors/ecma/implementation.js";
import * as gbSubstrate from "../src/flavors/gb/generated/substrate.js";
import { gbWorkerRuntime } from "../src/flavors/gb/grammar.worker.js";
import { makeGbGrammarImplementation } from "../src/flavors/gb/implementation.js";
import * as ianaSubstrate from "../src/flavors/iana/generated/substrate.js";
import { ianaWorkerRuntime } from "../src/flavors/iana/grammar.worker.js";
import { makeIanaGrammarImplementation } from "../src/flavors/iana/implementation.js";
import * as ietfSubstrate from "../src/flavors/ietf/generated/substrate.js";
import { ietfWorkerRuntime } from "../src/flavors/ietf/grammar.worker.js";
import { makeIetfGrammarImplementation } from "../src/flavors/ietf/implementation.js";
import * as ogcSubstrate from "../src/flavors/ogc/generated/substrate.js";
import { ogcWorkerRuntime } from "../src/flavors/ogc/grammar.worker.js";
import { makeOgcGrammarImplementation } from "../src/flavors/ogc/implementation.js";
import type { TreeObject } from "../src/grammar/engine.js";

// Grammar wave 5 batch 3 (pubid/pubid-grammar#158): ansi, ccsds, wmo
// swap the direct artifact-runtime load for the substrate; easc, ecma,
// gb, iana, ietf, ogc retire their hand-combinator grammars (the
// pure-TS ports ride the worker entries). The batch's skips hold their
// lanes: doi/isbn (the too-thin floor), un (4 cases), plateau (the
// volume-face grammar gap).

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

const WORKER_FLAVORS = [
  ["easc", eascSubstrate, eascWorkerRuntime, makeEascGrammarImplementation],
  ["ecma", ecmaSubstrate, ecmaWorkerRuntime, makeEcmaGrammarImplementation],
  ["gb", gbSubstrate, gbWorkerRuntime, makeGbGrammarImplementation],
  ["iana", ianaSubstrate, ianaWorkerRuntime, makeIanaGrammarImplementation],
  ["ietf", ietfSubstrate, ietfWorkerRuntime, makeIetfGrammarImplementation],
  ["ogc", ogcSubstrate, ogcWorkerRuntime, makeOgcGrammarImplementation],
] as const;

for (const [flavor, substrate, workerRuntime, make] of WORKER_FLAVORS) {
  test(`every ${flavor} corpus case passes through the substrate`, () => {
    const corpus = loadCorpus(TESTSUITE_DIR);
    const payloads = corpus.flavors.get(flavor)!;
    const impl = grammarImplementation(flavor)!;
    assert.ok(impl, `${flavor} is grammar-backed`);
    const report = runFlavor(flavor, payloads, impl, new PendingRegistry());
    assert.equal(report.failures.length, 0, report.failures.join("; "));
    assert.equal(report.outcome, "pass");
    assert.equal(report.cases, payloads.cases.length);
    assert.ok(report.cases > 0);
  });

  test(`${flavor} worker engine agrees with the artifact on every corpus row`, () => {
    const corpus = loadCorpus(TESTSUITE_DIR);
    const payloads = corpus.flavors.get(flavor)!;
    substrate.registerRuntime(workerRuntime);
    const worker = make(
      (body) => substrate.boundToWire(substrate.parseBound(body)) as TreeObject,
    );
    const node = grammarImplementation(flavor)!;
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
        assert.fail(`${flavor} ${testCase.id} (${input}) rejected on the node lane: ${err}`);
      }
      assert.equal(workerHash, nodeHash, `hash drift at ${testCase.id} (${input})`);
    }
  });
}

for (const [flavor] of [
  ["ansi"],
  ["ccsds"],
  ["wmo"],
] as const) {
  test(`every ${flavor} corpus case passes through the substrate`, () => {
    const corpus = loadCorpus(TESTSUITE_DIR);
    const payloads = corpus.flavors.get(flavor)!;
    const impl = grammarImplementation(flavor)!;
    assert.ok(impl, `${flavor} is grammar-backed`);
    const report = runFlavor(flavor, payloads, impl, new PendingRegistry());
    assert.equal(report.failures.length, 0, report.failures.join("; "));
    assert.equal(report.outcome, "pass");
    assert.equal(report.cases, payloads.cases.length);
    assert.ok(report.cases > 0);
  });
}

test("easc parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("easc")!;
  // The Latin series spelling and the variant word the frozen corpus
  // rows lack.
  assert.equal(impl.parse("PMG 4-96").toHuman(), "ПМГ 4-96");
  assert.equal(impl.parse("РМГ 29-2013").toUrn(), "urn:easc:rmg:29:2013");
  assert.equal(impl.parse("RMG В 42").toHuman(), "РМГ В 42");
  // The en-dash year separator normalizes to the plain dash.
  assert.equal(impl.parse("PMG 5–94").toHuman(), "ПМГ 5-94");
});

test("ecma keeps the edition aliases over the substrate", () => {
  const impl = grammarImplementation("ecma")!;
  assert.equal(impl.parse("ECMA-262 Edition 5.1").toHuman(), "ECMA-262 ed5.1");
  assert.equal(impl.parse("ECMA-262 ed. 5.1").toHuman(), "ECMA-262 ed5.1");
  assert.equal(impl.parse("ECMA 262 5.1").toHuman(), "ECMA-262 ed5.1");
  assert.equal(impl.parse("ECMA TR/104").toHuman(), "ECMA TR/104");
  assert.equal(impl.parse("ECMA-262").toUrn(), "urn:ecma:262");
});

test("gb keeps the all-parts wrapper over the substrate", () => {
  const impl = grammarImplementation("gb")!;
  const all = impl.parse("GB/T 5606 (all parts)");
  assert.equal(all.toHuman(), "GB/T 5606 (all parts)");
  // The wrapper URNs as the document (gem #433).
  assert.match(all.toUrn() ?? "", /^urn:gb:/);
  assert.equal(impl.parse("GB/T 19001-2016").toHuman(), "GB/T 19001-2016");
  assert.equal(impl.parse("GB 4943").toUrn(), "urn:gb:gb:4943");
});

test("iana keeps the registry rename over the substrate", () => {
  const impl = grammarImplementation("iana")!;
  assert.equal(impl.parse("IANA media-types").toHuman(), "IANA media-types");
  assert.equal(impl.parse("media-types/application").toUrn(), "urn:iana:media-types:application");
});

test("ietf keeps the three families over the substrate", () => {
  const impl = grammarImplementation("ietf")!;
  assert.equal(impl.parse("RFC 2616").toHuman(), "RFC 2616");
  assert.equal(impl.parse("RFC2616").toHuman(), "RFC 2616");
  assert.equal(impl.parse("STD0066").toHuman(), "STD 66");
  assert.equal(impl.parse("draft-ietf-httpbis-messaging-19").toUrn(), "urn:ietf:id:draft-ietf-httpbis-messaging:19");
  assert.throws(() => impl.parse("nonsense"));
});

test("ogc keeps the revision normalization over the substrate", () => {
  const impl = grammarImplementation("ogc")!;
  assert.equal(impl.parse("OGC 06-121r9").toHuman(), "06-121r9");
  assert.equal(impl.parse("OGC 06-121R9").toHuman(), "06-121r9");
  assert.equal(impl.parse("20-024").toUrn(), "urn:ogc:20:024");
});

test("the batch's skips keep their lanes (doi, isbn, un, plateau)", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  for (const flavor of ["doi", "isbn", "un", "plateau"]) {
    const payloads = corpus.flavors.get(flavor)!;
    const impl = grammarImplementation(flavor)!;
    assert.ok(impl, `${flavor} stays grammar-backed`);
    const report = runFlavor(flavor, payloads, impl, new PendingRegistry());
    assert.equal(report.failures.length, 0, report.failures.join("; "));
    assert.equal(report.outcome, "pass");
  }
});

test("plateau keeps the volume face its artifact cannot bind yet", () => {
  const impl = grammarImplementation("plateau")!;
  // The volume-label rows the .parg lags the reference parser on: the
  // hand lane keeps parsing them until the grammar gap is authored.
  assert.equal(impl.parse("PLATEAU Handbook #00 第5.0版 本編").toHuman(), "PLATEAU Handbook #00 第5.0版 本編");
  assert.equal(
    impl.parse("PLATEAU Handbook #00 第5.0版　本編＋付録").toHuman(),
    "PLATEAU Handbook #00 第5.0版 本編＋付録",
  );
});

test("canonicalKey agreement over the migrated flavors (spot hashes)", () => {
  const ietf = grammarImplementation("ietf")!;
  assert.equal(
    canonicalKey(ietf.parse("RFC 2616").toHash()),
    canonicalKey({ _type: "pubid:ietf:rfc", number: "2616" }),
  );
  const ogc = grammarImplementation("ogc")!;
  assert.equal(
    canonicalKey(ogc.parse("OGC 06-121r9").toHash()),
    canonicalKey({ _type: "pubid:ogc:document", year: "06", number: "121", revision: "r9" }),
  );
});
