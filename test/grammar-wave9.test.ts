import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// Grammar wave 9: gb — clean flavors ported onto the unified model,
// gated through the same conformance checks as every wave.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

const WAVE = ["gb", "jcgm"] as const;

for (const flavor of WAVE) {
  test(`every ${flavor} corpus case passes through the grammar`, () => {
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

test("gb parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("gb")!;
  // Em-dash year separator (Chinese typography) renders as a hyphen.
  assert.equal(impl.parse("GB/T 5606.2—2004").toHuman(), "GB/T 5606.2-2004");
  // Social-group form with the inline mandate.
  assert.deepEqual(impl.parse("T/ABC 12-2020").toHash(), {
    _type: "pubid:gb:standard",
    publisher: "T/ABC",
    number: "12",
    year: "2020",
  });
  // Confidential national series keeps its lowercase "n".
  assert.equal(impl.parse("GBn/T 5-1988").toUrn(), "urn:gb:gbn:5:1988");
  // Partial reference: no year.
  assert.deepEqual(impl.parse("GB/T 9999").toHash(), {
    _type: "pubid:gb:standard",
    publisher: "GB",
    mandate: "T",
    number: "9999",
  });
  // Cryptography industry code GM/T.
  const gmt = impl.parse("GM/T 0062—2018");
  assert.equal(gmt.toHuman(), "GM/T 0062-2018");
  assert.deepEqual(gmt.toHash(), {
    _type: "pubid:gb:standard",
    publisher: "GM",
    mandate: "T",
    number: "0062",
    year: "2018",
  });
});

test("gb all parts is a wrapper class, not a flag (gem #433)", () => {
  const impl = grammarImplementation("gb")!;
  // The all-parts reference wraps the document it parsed; the document
  // loses its part and its edition in the render, and the URN is the
  // document's.
  const all = impl.parse("GB/T 5606.1-2006 (all parts)");
  assert.deepEqual(all.toHash(), {
    _type: "pubid:gb:all-parts",
    identifiers: [
      {
        _type: "pubid:gb:standard",
        publisher: "GB",
        mandate: "T",
        number: "5606",
        part: "1",
        year: "2006",
      },
    ],
  });
  assert.equal(all.toHuman(), "GB/T 5606 (all parts)");
  assert.equal(all.toUrn(), "urn:gb:gb:5606");
  // The member round-trips through the wrapper's deserialize.
  const rt = all.fromHash(all.toHash());
  assert.deepEqual(rt.toHash(), all.toHash());
  assert.equal(rt.toHuman(), "GB/T 5606 (all parts)");
  // A plain reference is untouched.
  assert.equal(impl.parse("GB/T 5606-2006").toHuman(), "GB/T 5606-2006");
});

test("gb rejects non-identifiers", () => {
  const impl = grammarImplementation("gb")!;
  assert.throws(() => impl.parse("GB"));
  assert.throws(() => impl.parse("GB 12-20"));
  assert.throws(() => impl.parse("gb/T 12-2010"));
});

test("jcgm parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("jcgm")!;
  // Numbered corrigendum with a partial date.
  assert.equal(impl.parse("JCGM 101:2008/Cor 1").toHuman(),
    "JCGM 101:2008/Cor 1");
  assert.equal(impl.parse("JCGM 101:2008/Cor 1:2009").toUrn(),
    "urn:jcgm:101:2008:corrigendum:1:2009");
  // A dated guide with the multi-language portion.
  assert.deepEqual(impl.parse("JCGM 200:2012(E/F)").toHash(), {
    _type: "pubid:jcgm:guide",
    number: "200",
    year: "2012",
    languages: [
      { code: "en", original_code: "E" },
      { code: "fr", original_code: "F" },
    ],
  });
  // GUM-guide full date stays flat in the hash.
  assert.equal(impl.parse("JCGM GUM-2:2023").toUrn(), "urn:jcgm:gum.2:2023");
});

test("jcgm rejects non-identifiers", () => {
  const impl = grammarImplementation("jcgm")!;
  assert.throws(() => impl.parse("JCGM"));
  assert.throws(() => impl.parse("JCGM 100:20"));
  assert.throws(() => impl.parse("JCGM 100/Amd X"));
  assert.throws(() => impl.parse("JCGM 100/Amd"));
});
