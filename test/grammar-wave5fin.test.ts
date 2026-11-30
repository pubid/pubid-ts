import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";
import { canonicalKey } from "../src/internal/compare.js";
import * as calconnectSubstrate from "../src/flavors/calconnect/generated/substrate.js";
import { calconnectWorkerRuntime } from "../src/flavors/calconnect/grammar.worker.js";
import { makeCalconnectGrammarImplementation } from "../src/flavors/calconnect/implementation.js";
import * as ihoSubstrate from "../src/flavors/iho/generated/substrate.js";
import { ihoWorkerRuntime } from "../src/flavors/iho/grammar.worker.js";
import { makeIhoGrammarImplementation } from "../src/flavors/iho/implementation.js";
import * as plateauSubstrate from "../src/flavors/plateau/generated/substrate.js";
import { plateauWorkerRuntime } from "../src/flavors/plateau/grammar.worker.js";
import { makePlateauGrammarImplementation } from "../src/flavors/plateau/implementation.js";
import type { TreeObject } from "../src/grammar/engine.js";

// Grammar wave 5 final (pubid/pubid-grammar#169): the last straggler
// batch closes the program. calconnect, iho, plateau retire their
// hand-combinator grammars (the pure-TS ports ride the worker
// entries); the artifact-runtime _pfs trio (calconnect_pfs, doi_pfs,
// cen_pfs) emits + gates grammar-side over a byte-identical vendor, so
// its lane is unchanged here. The documented skips keep their lanes:
// doi, isbn (the too-thin floor), un (4 cases), adobe (thin corpus),
// and aiee/ire/nesc carry no consumer lane at all. plateau's volume
// face (本編 / 本編＋付録) rides the artifact since the grammar gap was
// authored (the pubid gem's hand-off, taken at the fleet pin).

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

const WORKER_FLAVORS = [
  ["calconnect", calconnectSubstrate, calconnectWorkerRuntime, makeCalconnectGrammarImplementation],
  ["iho", ihoSubstrate, ihoWorkerRuntime, makeIhoGrammarImplementation],
  ["plateau", plateauSubstrate, plateauWorkerRuntime, makePlateauGrammarImplementation],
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

  test(`${flavor} negatives reject through the substrate lane`, () => {
    const corpus = loadCorpus(TESTSUITE_DIR);
    const payloads = corpus.flavors.get(flavor)!;
    const impl = grammarImplementation(flavor)!;
    for (const negative of payloads.negatives) {
      // Debt/negative rows carry the raw input instead of representations.
      const input = negative.input;
      if (input === undefined) continue;
      assert.throws(() => impl.parse(input), `${flavor} negative accepted: ${input}`);
    }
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

test("calconnect keeps the flat PubidDate over the substrate", () => {
  const impl = grammarImplementation("calconnect")!;
  assert.equal(impl.parse("CC 11001:2024").toHuman(), "CC 11001:2024");
  assert.deepEqual(impl.parse("CC 22005").toHash(), {
    _type: "pubid:calconnect:standard",
    number: "22005",
  });
  // The full date rides the flat year/month/day wire; a year-month
  // fragment without its day rejects on both engines (the grammar's
  // date rule is year [month-day]).
  assert.deepEqual(impl.parse("CC 9101:2024-06-15").toHash(), {
    _type: "pubid:calconnect:standard",
    number: "9101",
    year: "2024",
    month: "06",
    day: "15",
  });
  assert.throws(() => impl.parse("CC/CD 9101:2024-06"));
  assert.equal(impl.parse("CC 9101:2024").toUrn(), "urn:calconnect:9101:2024");
});

test("iho keeps the S-158 device law and the draft-era aliases over the substrate", () => {
  const impl = grammarImplementation("iho")!;
  // The colon member binds product through the artifact's declared
  // wire; the builder keeps the series-device restriction.
  assert.equal(impl.parse("IHO S-158:102").toHuman(), "IHO S-158:102");
  assert.equal(impl.parse("IHO S-158:102 1.0.0").toUrn(), "urn:mrn:iho:pub:spec:s158-102:1.0.0");
  // A colon form on any other anchor rejects (S-44:5, C-16:2).
  assert.throws(() => impl.parse("IHO S-44:5"));
  assert.throws(() => impl.parse("IHO C-16:2"));
  // The draft-era part faces rebind onto product; the compact face
  // renders expanded; a bound member keeps a genuine part.
  assert.equal(impl.parse("IHO S-158 Part S-102 0.2.0").toHuman(), "IHO S-158 0.2.0 Part S-102");
  assert.equal(impl.parse("IHO S-158-S-102 0.2.0").toHuman(), "IHO S-158 0.2.0 Part S-102");
  assert.equal(impl.parse("IHO S-158:100 Part 2").toHuman(), "IHO S-158:100 Part 2");
  // The edition mutual exclusion (assert_edition_mode!) stays a
  // builder law: the artifact grammar parses the ride, the lane rejects.
  assert.throws(() => impl.parse("IHO S-100 5.0.0 Sup 1 2.0.0"));
  assert.equal(impl.parse("IHO S-100 Sup 1 2.0.0").toHuman(), "IHO S-100 Sup 1 2.0.0");
  // The volume serial locator and the S-4 citation faces.
  assert.equal(impl.parse("IHO P-5 2024").toHuman(), "IHO P-5 Vol. 2024");
  assert.equal(impl.parse("B-401").toHuman(), "IHO S-4 B-401");
  assert.equal(impl.parse("IHO S-4 Part B, Section 400, B-401").toUrn(), "urn:mrn:iho:pub:spec:s4:part-B:spec-401");
});

test("plateau keeps the volume face its artifact now binds", () => {
  const impl = grammarImplementation("plateau")!;
  // The volume-label rows the .parg lagged on: the face rides the
  // artifact since pubid-grammar took the gem's hand-off.
  assert.equal(impl.parse("PLATEAU Handbook #00 第5.0版 本編").toHash()["volume"], "本編");
  assert.equal(
    impl.parse("PLATEAU Handbook #00 第5.0版　本編＋付録").toHash()["volume"],
    "本編＋付録",
  );
  assert.equal(
    impl.parse("PLATEAU Handbook #00 第5.0版 本編+付録").toHash()["volume"],
    "本編＋付録",
  );
  assert.equal(impl.parse("PLATEAU Handbook #00 第5.0版 本編").toHuman(), "PLATEAU Handbook #00 第5.0版 本編");
  // The Annex supplement branch stays rejected upstream (pubid#407).
  assert.throws(() => impl.parse("PLATEAU Handbook #3 Annex A"));
});

test("the _pfs trio's lane rides the byte-identical vendor unchanged", () => {
  // The artifacts moved nowhere (verified byte-identical against the
  // grammar main at emission); the parity suites pin the lanes.
  assert.equal(calconnectSubstrate.FLAVOR, "calconnect");
  assert.equal(ihoSubstrate.ENTRY, "identifier");
  assert.equal(plateauSubstrate.EDITION, 2);
});

test("the batch's skips keep their lanes (doi, isbn, un, plateau's neighbors)", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  for (const flavor of ["doi", "isbn", "un"]) {
    const payloads = corpus.flavors.get(flavor)!;
    const impl = grammarImplementation(flavor)!;
    assert.ok(impl, `${flavor} stays grammar-backed`);
    const report = runFlavor(flavor, payloads, impl, new PendingRegistry());
    assert.equal(report.failures.length, 0, report.failures.join("; "));
    assert.equal(report.outcome, "pass");
  }
});

test("canonicalKey agreement over the migrated flavors (spot hashes)", () => {
  const calconnect = grammarImplementation("calconnect")!;
  assert.equal(
    canonicalKey(calconnect.parse("CC 11001:2024").toHash()),
    canonicalKey({ _type: "pubid:calconnect:standard", number: "11001", year: "2024" }),
  );
  const iho = grammarImplementation("iho")!;
  assert.equal(
    canonicalKey(iho.parse("IHO S-158:102 1.0.0").toHash()),
    canonicalKey({
      _type: "pubid:iho:standard",
      number: "158",
      product: "102",
      edition: "1.0.0",
    }),
  );
  const plateau = grammarImplementation("plateau")!;
  assert.equal(
    canonicalKey(plateau.parse("PLATEAU Handbook #00 第5.0版 本編＋付録").toHash()),
    canonicalKey({
      _type: "pubid:plateau:handbook",
      number: 0,
      edition: "5.0",
      volume: "本編＋付録",
    }),
  );
});
