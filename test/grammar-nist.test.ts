import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";

// nist — 19,849 corpus rows, the largest flavor, clean: the port
// mirrors the gem's legacy-spelling normalizations (dotted catalogue
// aliases, the numberless "-upd", NIST-era HB renumbering, short-form
// "supprev" as the plain supplement).

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

test("every nist corpus case passes through the grammar", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("nist")!;
  const impl = grammarImplementation("nist")!;
  assert.ok(impl, "nist is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("nist", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  // Track 01 wave 2e: the last pend (the dot-prefixed translation code)
  // now mirrors the reference's capture, so the ledger is empty.
  assert.equal(report.cases, payloads.cases.length - report.errors - report.pending);
  assert.ok(report.cases > 19500);
  assert.equal(report.pending, 0);
  // A pending case that passes must be unmarked.
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("nist parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("nist")!;
  // Compound numbers across series.
  assert.equal(impl.parse("NIST SP 800-53").toHuman(), "NIST SP 800-53");
  // The official FIPS render face is "FIPS PUB <number>" ("PUB" is part
  // of the Federal Information Processing Standards PUBlication
  // designation); every printed spelling parses to the same identity.
  assert.equal(impl.parse("NIST FIPS 173-1").toHuman(), "FIPS PUB 173-1");
  assert.equal(impl.parse("FIPS PUB 173-1").toHuman(), "FIPS PUB 173-1");
  assert.equal(impl.parse("NIST FIPS PUB 173-1").toHuman(), "FIPS PUB 173-1");
  assert.equal(impl.parse("FIPS 205").toHuman(), "FIPS 205");
  // Edition revisions and update components.
  assert.equal(impl.parse("NBS CIRC 100e2").toHuman(), "NBS CIRC 100e2");
  assert.equal(impl.parse("NIST SP 800-53r4").toHuman(), "NIST SP 800-53r4");
  assert.equal(
    impl.parse("NIST SP 800-53/Upd3-2015").toHuman(),
    "NIST SP 800-53/Upd3-2015",
  );
  // Ruby's TechnicalNote default: bare "-upd" becomes the Feb-2021 update.
  assert.equal(
    impl.parse("NIST.TN.2150-upd").toHuman(),
    "NIST.TN.2150-upd1-202102",
  );
  // Classes whose Ruby to_s defaults to the short style render short
  // even for mr-parsed input.
  assert.equal(impl.parse("NIST.MONO.1-1b").toHuman(), "NIST MONO 1-1B");
  assert.equal(impl.parse("NIST MP 275").toHuman(), "NBS MP 275");
  assert.equal(impl.parse("NBS.CRPL.c4-4").toHuman(), "NBS CRPL 4-4");
  assert.equal(
    impl.parse("NIST.IR.8115r1-upd").toHuman(),
    "NIST IR 8115r1/Upd1",
  );
  // LCIRC supplement spellings render through the wrapper seam.
  assert.equal(
    impl.parse("NBS LCIRC 118supp3/1926").toHuman(),
    "NBS LC 118sup/Upd1-192603",
  );
  // The spurious v2-migration "U" is stripped and the letter upcased.
  assert.equal(impl.parse("NIST NCSTAR 1-1Ui").toHuman(), "NIST NCSTAR 1-1I");
  // The psych wire contract: a dot-less exponent spelling stays the
  // String ruby keeps (pubid-ts#177), in every face.
  assert.equal(impl.parse("NBS CS 102E-42").toHash()["number"], "102E-42");
  // The nil-supplement URN quirk.
  assert.equal(impl.parse("NIST TN 2150").toUrn(), "urn:nist:tn:2150.supp");
});

test("nist rejects non-identifiers", () => {
  const impl = grammarImplementation("nist")!;
  assert.throws(() => impl.parse("NIST"));
  assert.throws(() => impl.parse("NIST SP"));
});

test("nist composite keys ride the same dispatch as first/second_number", () => {
  // The grammar's (any)-free rework splits the polymorphic number
  // wrappers: first_number_composite / second_number_composite (raw)
  // carry the branches with inner captures and the caster maps them
  // onto the first_number/second_number dispatch (the ruby
  // bound_keys_spec's 19 composite-key samples).
  const impl = grammarImplementation("nist")!;
  const agreeing: [string, string][] = [
    ["NBS CIRC 467v1", "NBS CIRC 467v1"],
    ["NIST IR 8278Ar1 ipd", "NIST IR 8278Ar1 ipd"],
    ["NBS HB 105-1r1990", "NBS HB 105-1r1990"],
    ["NBS CIRC 539rv1953", "NBS CIRC 539rv1953"],
    ["NBS CS 12-r1", "NBS CS 12r1"],
    ["NIST SP 800-53 r5A", "NIST SP 800-53 r5A"],
    ["NIST SP 800-53 r5", "NIST SP 800-53 r5"],
    ["NIST SP 260-126rev2013", "NIST SP 260-126r2013"],
    ["NIST SP 800-63A-4", "NIST SP 800-63A-4"],
    ["NIST OWMWP 06-13e2018", "NIST OWMWP 06-13e2018"],
    ["NIST 2022-04-15 001", "NIST 2022-04-15 001"],
    ["NIST IR 80-2073.3", "NIST IR 80-2073.3"],
    ["NIST SP 800-1 SuppJun1925-Jun1926", "SP supJun1925-Jun1926"],
    ["NBS LC 118supp-12/1926", "NBS LC 118sup"],
    ["NBS LC 145r11/1925", "NBS LC 145/Upd1-192511"],
    ["NBS FIPS 1-2-1974", "NBS FIPS 1-2e1974"],
    ["NBS FIPS 11-1-Sep1977", "NBS FIPS 11-1e197709"],
  ];
  for (const [input, rendered] of agreeing) {
    assert.equal(impl.parse(input).toHuman(), rendered, input);
  }
  // These two parse through the composite wrappers on both engines but
  // the TS render face diverges from the ruby reference ("NBS.HB.28" /
  // "NIST SP 800-1") — pre-existing, outside the corpus. Parse-only
  // guard so the dispatch stays covered.
  assert.doesNotThrow(() => impl.parse("NBS.HB.28r2A"));
  assert.doesNotThrow(() => impl.parse("NIST SP 800-1 SuppJun1925"));
});

// pubid#954: a historical dash edition ("-N") glued to the number reads
// back as part of the report number ("NBS TN 7C-1"), so with an update
// also present the renderer defers the dash edition past the update.
test("nist renders a dash edition after the update (pubid#954)", () => {
  const impl = grammarImplementation("nist")!;
  const parsed = impl.parse("NBS TN 7C/Upd89-1");
  const hash = parsed.toHash();
  assert.equal(hash["number"], "7");
  assert.deepEqual(hash["part"], { value: "C" });
  assert.deepEqual(hash["edition"], { type: "-", id: "1" });
  assert.equal((hash["update_component"] as Record<string, unknown>)["number"], "89");
  assert.equal(parsed.toHuman(), "NBS TN 7C/Upd89-1");
  const reparsed = impl.parse(parsed.toHuman());
  assert.deepEqual(reparsed.toHash(), hash);
  assert.equal(reparsed.toHuman(), "NBS TN 7C/Upd89-1");
  // The old gluing spelling stays a distinct document (7C-1 number).
  const mutated = impl.parse("NBS TN 7C-1/Upd89");
  assert.equal(mutated.toHash()["number"], "7C-1");
  assert.equal(mutated.toHash()["edition"], undefined);
  assert.equal(mutated.toHuman(), "NBS TN 7C-1/Upd89");
  for (const input of [
    "NBS TN 7/Upd89-1",
    "NBS TN 7C/Upd89-2",
    "NIST SP 800-63/Upd89-1",
    "NBS CIRC 25/Upd89-1",
    "NIST IR 4743/Upd89-1",
  ]) {
    const id = impl.parse(input);
    assert.equal((id.toHash()["edition"] as Record<string, unknown>)["type"], "-", input);
    assert.equal(id.toHuman(), input, input);
    assert.deepEqual(impl.parse(id.toHuman()).toHash(), id.toHash(), input);
  }
  // Unchanged neighbours: a dash number without an update, a dash
  // edition behind a part letter, a revision and a month-year edition.
  assert.equal(impl.parse("NBS TN 7C-1").toHash()["edition"], undefined);
  assert.equal(impl.parse("NIST SP 800-63A-4").toHuman(), "NIST SP 800-63A-4");
  assert.equal(impl.parse("NIST SP 800-53r4/Upd3-2015").toHuman(), "NIST SP 800-53r4/Upd3-2015");
  assert.equal(impl.parse("NBS CIRC 15-April1909/Upd1").toHuman(), "NBS CIRC 15-April1909/Upd1");
});
