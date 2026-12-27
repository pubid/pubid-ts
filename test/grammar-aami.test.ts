import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// aami — the AAMI flavor (pubid#921): the AAMI store's designations as the
// BSI storefront resells them, the ANSI accreditation chain, and the store's
// tails (the amendment chain, the printing variant, the MOD adoption note, a
// named corrigendum, the prose amendment annotation, the [HISTORICAL] tag).
// The corpus landed with the pubid v2.0.102 freeze (tests/aami, 69 gated
// cases), so the observed faces below ride beside the corpus gate.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every aami corpus case passes through the grammar", (t) => {
  if (!existsSync(join(TESTSUITE_DIR, "aami"))) {
    // tests/aami lands with the pubid v2.0.102 corpus freeze (75414e6);
    // an older pinned ref carries no aami rows.
    t.skip("tests/aami is not in the pinned pubid-testsuite ref");
    return;
  }
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("aami")!;
  const impl = grammarImplementation("aami")!;
  assert.ok(impl, "aami is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("aami", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases + report.pending, payloads.cases.length - report.errors);
  assert.equal(report.pending, 0);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("aami parses the observed designations", () => {
  const impl = grammarImplementation("aami")!;
  assert.equal(impl.parse("AAMI TIR30:2011").toHuman(), "AAMI TIR30:2011");
  assert.equal(impl.parse("AAMI/IEC TIR80001-2-7:2014").toHuman(), "AAMI/IEC TIR80001-2-7:2014");
  assert.equal(impl.parse("AAMI/ISO/IEC Guide 63:2019").toHuman(), "AAMI/ISO/IEC Guide63:2019");
  assert.equal(impl.parse("AAMI HIT1000-4(PS):2020").toHuman(), "AAMI HIT1000-4(PS):2020");
  assert.equal(impl.parse("ANSI/AAMI/UL 2800-1-3:2022").toHuman(), "ANSI/AAMI/UL 2800-1-3:2022");
  assert.equal(impl.parse("ANSI/AAMI EC57:2012/(R)2020").toHuman(), "ANSI/AAMI EC57:2012 (2020)");
  assert.equal(
    impl.parse("ANSI/AAMI/IEC 60601-1-8:2006 & A1:2013 & A2:2021").toHuman(),
    "ANSI/AAMI/IEC 60601-1-8:2006 & A1:2013 & A2:2021",
  );
  assert.equal(
    impl.parse("ANSI/AAMI/ISO 80369-3:2016/A1:2019").toHuman(),
    "ANSI/AAMI/ISO 80369-3:2016/A1:2019",
  );
  assert.equal(impl.parse("ANSI/AAMI ST91:2021 (PRINT)").toHuman(), "ANSI/AAMI ST91:2021 (PRINT)");
  assert.equal(
    impl.parse("ANSI/AAMI EQ110:2024 Corrigendum 1").toHuman(),
    "ANSI/AAMI EQ110:2024 Corrigendum 1",
  );
  assert.equal(
    impl.parse("AAMI TIR30:2011/(R)2016 [HISTORICAL]").toHuman(),
    "AAMI TIR30:2011 (2016) [HISTORICAL]",
  );
});

test("aami renders the URN of an amended designation", () => {
  const impl = grammarImplementation("aami")!;
  assert.equal(
    impl.parse("ANSI/AAMI/ISO 80369-3:2016/A1:2019").toUrn(),
    "urn:aami:80369-3:2016:copub.iso:amd.A1:amdyear.2019:standard",
  );
});

test("aami rejects what the grammar refuses", () => {
  const impl = grammarImplementation("aami")!;
  for (const input of ["AAMI", "AAMI TIR", "AAMI TIR30:", "ANSI/AAMI"]) {
    assert.throws(() => impl.parse(input), input);
  }
});
