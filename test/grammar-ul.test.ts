import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// ul — the UL flavor (pubid#930): the bare UL designation, the dash-joined
// parts, the colon and dash dates, the glued product-URL spelling, and the UL
// Canada mark the BSI storefront resells its Canadian standards under. The
// ANSI/UL joint designations stay on the ansi flavor. The corpus landed with
// the pubid v2.0.102 freeze (tests/ul, 12 gated cases), so the observed faces
// below ride beside the corpus gate.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every ul corpus case passes through the grammar", (t) => {
  if (!existsSync(join(TESTSUITE_DIR, "ul"))) {
    // tests/ul lands with the pubid v2.0.102 corpus freeze (75414e6);
    // an older pinned ref carries no ul rows.
    t.skip("tests/ul is not in the pinned pubid-testsuite ref");
    return;
  }
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("ul")!;
  const impl = grammarImplementation("ul")!;
  assert.ok(impl, "ul is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("ul", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases + report.pending, payloads.cases.length - report.errors);
  assert.equal(report.pending, 0);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("ul parses the observed designations", () => {
  const impl = grammarImplementation("ul")!;
  assert.equal(impl.parse("UL 62368-1").toHuman(), "UL 62368-1");
  assert.equal(impl.parse("UL 62368-1:2020").toHuman(), "UL 62368-1:2020");
  assert.equal(impl.parse("UL 94").toHuman(), "UL 94");
  assert.equal(impl.parse("UL 746C").toHuman(), "UL 746C");
  assert.equal(impl.parse("UL 486A-486B").toHuman(), "UL 486A-486B");
  assert.equal(impl.parse("UL 508A-2020").toHuman(), "UL 508A:2020");
  assert.equal(impl.parse("UL8802").toHuman(), "UL 8802");
  assert.equal(impl.parse("ULC 125").toHuman(), "ULC 125");
});

test("ul renders the URN", () => {
  const impl = grammarImplementation("ul")!;
  assert.equal(impl.parse("UL 62368-1:2020").toUrn(), "urn:ul:62368-1:2020:standard");
});

test("ul rejects what the grammar refuses", () => {
  const impl = grammarImplementation("ul")!;
  for (const input of ["UL", "UL 62368-1:", "UL 62368-", "ANSI/UL 4600"]) {
    assert.throws(() => impl.parse(input), input);
  }
});
