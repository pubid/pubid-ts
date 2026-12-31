import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCorpus } from "../src/corpus/loader.js";
import { runFlavor } from "../src/conformance/runner.js";
import { PendingRegistry } from "../src/conformance/pending.js";
import { grammarImplementation } from "../src/flavors/index.js";
import { preprocessBsi } from "../src/flavors/bsi/implementation.js";

// bsi — 1,916 corpus rows, clean: the port mirrors the gem's
// typed-stage wire (the full registry trio on documents, the type
// block on consolidated wrappers), the addendum/supplement render
// seams, and the adopted-base URN walks.

const TESTSUITE_DIR =
  process.env["TESTSUITE_DIR"] ?? "../pubid-testsuite/tests";

// The single-space render landed (round 9c5b4bf) and the marker is
// unmarked: nothing rides the old double-space freeze any more.
const BSI_ADDENDA_WITH_THE_OLD_RENDER = 0;

test("every bsi corpus case passes through the grammar", () => {
  const corpus = loadCorpus(TESTSUITE_DIR);
  const payloads = corpus.flavors.get("bsi")!;
  const impl = grammarImplementation("bsi")!;
  assert.ok(impl, "bsi is grammar-backed");
  const pending = PendingRegistry.load("conformance/pending.yaml");
  const report = runFlavor("bsi", payloads, impl, pending);
  assert.equal(report.failures.length, 0, report.failures.slice(0, 10).join("; "));
  assert.equal(report.outcome, "pass");
  assert.equal(report.cases, payloads.cases.length - report.errors - report.pending);
  assert.equal(report.pending, BSI_ADDENDA_WITH_THE_OLD_RENDER);
  assert.equal(report.pendingSatisfied.length, 0, report.pendingSatisfied.join("; "));
});

test("bsi parses open-ended beyond the corpus", () => {
  const impl = grammarImplementation("bsi")!;
  assert.equal(impl.parse("BS 4592-0:2006+A1:2012").toHuman(), "BS 4592-0:2006+A1:2012");
  assert.equal(impl.parse("BS 1000[9]:Supplement No. 1:1972").toHuman(), "BS 1000[9]:Supplement No. 1:1972");
  // Aerospace prefixes with glued letter editions.
  assert.equal(impl.parse("BS AU 145e:2018").toUrn(), "urn:bsi:bs:au:145:2018:ve");
  assert.equal(impl.parse("BS 2G 124-1:1966").toUrn(), "urn:bsi:bs:2g:124:-1:1966");
  // Flex editions carry the month.
  assert.equal(impl.parse("BSI Flex 1886 v2.0:2024-09").toHuman(), "BSI Flex 1886 v2.0:2024-09");
  // Bundled lists abbreviate after the first item unless the item
  // repeats its publisher/prefix explicitly.
  assert.equal(impl.parse("BS 2521 and 2523:1966").toHuman(), "BS 2521 and 2523:1966");
  // Adopted norms nest the foreign identifier.
  const adopted = impl.parse("BS EN ISO 8601:2019");
  assert.equal(adopted.toHuman(), "BS EN ISO 8601:2019");
  const adoptedWire = adopted.toHash()["base"] as Record<string, unknown>;
  assert.equal(adoptedWire["_type"], "pubid:cencenelec:adopted-european-norm");
  // Expert commentary wraps with its printed form.
  assert.equal(
    impl.parse("BS EN 1548:2007 Expert Commentary").toHuman(),
    "BS EN 1548:2007 Expert Commentary",
  );
  // Section/method/test-method suffixes round-trip.
  assert.equal(impl.parse("DD 51:Section 0:1977").toHuman(), "DD 51:Section 0:1977");
  assert.equal(impl.parse("BS 2782-1:Method 131B:1983").toHuman(), "BS 2782-1:Method 131B:1983");
  assert.equal(impl.parse("BS 1006:B01C:LFS1:1982").toHuman(), "BS 1006:B01C:LFS1:1982");
});

test("bsi rejects non-identifiers", () => {
  const impl = grammarImplementation("bsi")!;
  assert.throws(() => impl.parse("AMD"));
});

// The Ruby-side pre-parse (pubid#912 Tranche A): the `BSI` prefix strip,
// then the spelling variants the baked grammar does not model. The printed
// spelling differs, the document is the same, so toHuman() renders the
// canonical spelling and the URN equals the canonical form's. Mirrors the
// gem's spec/pubid/bsi/preparse_spec.rb.
test("bsi folds the printed spelling variants the grammar does not model (pubid#912)", () => {
  const impl = grammarImplementation("bsi")!;
  const rows: readonly (readonly [string, string])[] = [
    ["Bs 434:1931", "BS 434:1931"],
    ["BS ENISO 14951-10:1999", "BS EN ISO 14951-10:1999"],
    ["NA TO BS EN 1990-2:2026", "NA to BS EN 1990-2:2026"],
    // A typographic hyphen (U+2010) in the part separator.
    ["BS EN 13445‐3:2021+A1:2026", "BS EN 13445-3:2021+A1:2026"],
    ["BS 236 1929", "BS 236:1929"],
  ];
  for (const [printed, canonical] of rows) {
    const id = impl.parse(printed);
    assert.equal(id.toHuman(), canonical, printed);
    assert.equal(impl.parse(id.toHuman()).toHuman(), canonical, printed);
    assert.equal(id.toUrn(), impl.parse(canonical).toUrn(), printed);
  }
  // The BSI publisher prefix still drops first (BSI Flex keeps it).
  assert.equal(preprocessBsi("BSI PAS 2031:2019"), "PAS 2031:2019");
  assert.equal(preprocessBsi("BSI Flex 1888:2024"), "BSI Flex 1888:2024");
  // Only the leading tokens and the trailing year are rewritten.
  assert.equal(preprocessBsi("BS 1198, 1199 and 1200:1955"), "BS 1198, 1199 and 1200:1955");
  assert.equal(preprocessBsi("BS 1000 Auxiliaries I(e)-1:1980"), "BS 1000 Auxiliaries I(e)-1:1980");
});

// The Tranche A catalogue faces (pubid#912, pubid-grammar#201): the
// printed facets between the number and the date, and the word-form
// division supplements. One assertion per face, beyond the corpus rows.
test("bsi reads the Tranche A printed facets and replays them verbatim", () => {
  const impl = grammarImplementation("bsi")!;
  const rows: readonly (readonly [string, string, string])[] = [
    // The slash test-method / supplement code.
    ["BS 1374/K:1972", "urn:bsi:bs:1374:1972", "K"],
    // The colon and space print / edition codes before the date.
    ["BS 1006:B02:1985", "urn:bsi:bs:1006:1985", "B02"],
    ["BS 4114 CI:1967", "urn:bsi:bs:4114:1967", "CI"],
    // The revision marker inside the number.
    ["BS 1048-(1R):1942", "urn:bsi:bs:1048:1942", "1R"],
    // The dotted part face and the CECC space-separated second number.
    ["BS 6002.2:2007", "urn:bsi:bs:6002:-2:2007", "2"],
    ["BS CECC 30201 001:1981", "urn:bsi:bs:cecc:30201:-001:1981", "001"],
  ];
  for (const [input, urn, facet] of rows) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), input, input);
    assert.equal(id.toUrn(), urn, input);
    assert.ok(JSON.stringify(id.toHash()).includes(facet), `${input} carries ${facet}`);
  }
  // The reaffirmation marker rides the plain BS series and the adoption
  // wrappers alike (two or four printed digits).
  for (const input of ["BS 499-2C:1999 (R12)", "BS ISO 12640:1997 (R03)"]) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), input, input);
    assert.equal(id.toHash()["reaffirmation_year"], input.endsWith("(R12)") ? "12" : "03", input);
  }
  // The word-form division supplements, with and without an ordinal.
  for (const input of [
    "BS 2782 Introduction:1975",
    "BS 1000:Auxiliaries:1974",
    "BS 4657:Test Chart 2",
    "BS AU 143c:Extract:1984",
  ]) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), input, input);
    assert.equal(id.toHash()["_type"], "pubid:bsi:supplement-document", input);
  }
  // The word-form part expressions join with the word the catalogue
  // printed (" and " is the unstored default).
  const andBundle = impl.parse("BS 1748:Parts 1-5:1961");
  assert.equal(andBundle.toHuman(), "BS 1748:Parts 1-5:1961");
  assert.equal(andBundle.toHash()["separators"], undefined);
  const toBundle = impl.parse("BS 1133:Sections 1 to 3:1989");
  assert.equal(toBundle.toHuman(), "BS 1133:Sections 1 to 3:1989");
  assert.deepEqual(toBundle.toHash()["separators"], [" to "]);
  // The comma lists carry the printed space.
  assert.equal(impl.parse("BS 602, 1085:1956").toHuman(), "BS 602, 1085:1956");
});

test("bsi adopts the lettered CEN part (the wave-2 widening)", () => {
  // BS EN 2591-B2:1994 used to reject through the foreign parse; the
  // lettered-part widening (pubid-grammar#190) reads it, and the
  // corpus round reclassified the fail fixture.
  const impl = grammarImplementation("bsi")!;
  assert.equal(impl.parse("BS EN 2591-B2:1994").toHuman(), "BS EN 2591-B2:1994");
});

test("bsi adopts the CEN HD sheet face (pubid#826)", () => {
  const impl = grammarImplementation("bsi")!;
  // The HD sheet rows pass on the BSI adoption too: the CEN spine reads
  // "S3" as the sheet, not as part of the number.
  assert.equal(impl.parse("BS HD 629.1 S3:2019").toHuman(), "BS HD 629.1 S3:2019");
  assert.equal(impl.parse("BS HD 629.2 S3:2024").toHuman(), "BS HD 629.2 S3:2024");
});

test("bsi adopts an AAMI designation (pubid#934, pubid-ts#329)", () => {
  const impl = grammarImplementation("bsi")!;
  // A bare AAMI designation routes to the AAMI flavour's own identifier.
  const bare = impl.parse("AAMI RT3:2020");
  assert.equal(bare.toHuman(), "AAMI RT3:2020");
  assert.equal(bare.toHash()["_type"], "pubid:aami:standard");
  // The slash-adopted face wraps the AAMI identifier.
  const adopted = impl.parse("BS/AAMI ST79:2017");
  assert.equal(adopted.toHuman(), "BS AAMI ST79:2017");
  const base = adopted.toHash()["base"] as Record<string, unknown>;
  assert.equal(base["_type"], "pubid:aami:standard");
});

test("bsi keeps the slash supplement of a bare foreign designation", () => {
  const impl = grammarImplementation("bsi")!;
  for (const [input, flavor, type, human] of [
    ["IEC 62841-4-1:2017/AMD1:2024", "iec", "pubid:iec:amendment", "IEC 62841-4-1:2017/AMD1:2024"],
    ["IEC 60079-0:2017/COR1:2020", "iec", "pubid:iec:corrigendum", "IEC 60079-0:2017/COR1:2020"],
    ["IEC 62841-2-3:2020/AMD1:2024/COR1:2024", "iec", "pubid:iec:corrigendum", "IEC 62841-2-3:2020/AMD1:2024/COR1:2024"],
    ["ISO 9001:2015/AMD1:2024", "iso", "pubid:iso:amendment", "ISO 9001:2015/AMD 1:2024"],
    ["ISO/IEC 7816-3:2006/COR1:2010", "iso", "pubid:iso:corrigendum", "ISO/IEC 7816-3:2006/COR 1:2010"],
    ["CISPR 11:2015/AMD1:2016", "iec", "pubid:iec:amendment", "CISPR 11:2015/AMD1:2016"],
  ] as const) {
    const id = impl.parse(input);
    assert.equal(id.toHash()["_type"], type, input);
    assert.equal(id.toHuman(), human, input);
    assert.deepEqual(id.toHash(), grammarImplementation(flavor)!.parse(input).toHash(), input);
  }
});

test("bsi rejects a bare slash supplement the foreign grammar does not read", () => {
  const impl = grammarImplementation("bsi")!;
  assert.throws(() => impl.parse("EN 60335-1/AMD1"));
  assert.throws(() => impl.parse("BS EN IEC 60335-1/AMD1 FRAG2-6"));
});

test("bsi keeps the supplement of a prefixed adoption on the BSI wrapper", () => {
  const impl = grammarImplementation("bsi")!;
  for (const input of ["BS ISO 5593:1997/A1:2007", "BS EN 13250:2000+A1:2005"]) {
    const id = impl.parse(input);
    assert.equal(id.toHash()["_type"], "pubid:bsi:consolidated-identifier", input);
    assert.equal(id.toHuman(), input, input);
  }
});

// The bare abbreviated NA token (pubid#951): the grammar's bare `na`
// type followed by a number parses into a base-less NationalAnnex, which
// is not a BSI designation — a BSI national annex is always "NA to BS …"
// carrying the standard it annotates.
test("bsi rejects the bare abbreviated NA token (pubid#951)", () => {
  const impl = grammarImplementation("bsi")!;
  for (const input of [
    "NA0008",
    "NA 0008",
    "NA0001-NA0006",
    "NA 0132",
    "NA0132",
    "NA 0008 Expert Commentary",
    "NA0008+A1:2012",
  ]) {
    assert.throws(() => impl.parse(input), /not a BSI designation/, input);
  }
  // The all-parts wrapper rejects at the grammar (before the base-less
  // annex walk) — still rejected, never parsed.
  assert.throws(() => impl.parse("NA0008 (all parts)"));
  // The NA-to-BS national annex forms keep parsing.
  for (const input of ["NA to BS 0008", "NA to BS EN 1991-1-1:2002", "NA+A1:2012 to BS EN 1991-1-1:2002"]) {
    const id = impl.parse(input);
    assert.equal(id.toHash()["_type"], "pubid:bsi:national-annex", input);
    assert.equal(id.toHuman(), input, input);
  }
});

// The Tranche B catalogue faces (pubid#912, pubid-grammar#225): the
// British series tokens (CP, CSM, QMH, QPL, bare OHSAS), the CP chapter
// faces, the EP edition face, the DC suffix/prefix, slash sub-parts, the
// section Chapter suffix and the detailed-spec lists. One assertion per
// face, beyond the corpus rows.
test("bsi reads the Tranche B catalogue faces and replays them verbatim", () => {
  const impl = grammarImplementation("bsi")!;
  for (const [input, rendered] of [
    ["CP 1001:1947", "CP 1001:1947"],
    ["CP 1003-1:1964", "CP 1003-1:1964"],
    ["CP 123.101:1951", "CP 123.101:1951"],
    ["CP 326C:1965", "CP 326C:1965"],
    ["CP 341.300-307:1956", "CP 341.300-307:1956"],
    ["CP 3 Chapter IV-1:1964", "CP 3 Chapter IV-1:1964"],
    ["CP 3:Chapter I(B):1945", "CP 3:Chapter I(B):1945"],
    ["CP 3 Chapter IV Part 2:1968", "CP 3 Chapter IV Part 2:1968"],
    ["CP3 Chapter IV:1948", "CP 3 Chapter IV:1948"],
    ["CSM A:1996", "CSM A:1996"],
    ["QMH 100:1995", "QMH 100:1995"],
    ["QPL 9002:1999", "QPL 9002:1999"],
    ["OHSAS 18001:1999", "OHSAS 18001:1999"],
    ["EP 200 Version 3.0", "EP 200 Version 3.0"],
    ["17/30342695DC", "17/30342695DC"],
    ["DC17/30366495", "DC17/30366495"],
    ["BS 1673-5/5.1:1963", "BS 1673-5/5.1:1963"],
    ["BS 1673-5/5.2 to 5.4:1964", "BS 1673-5/5.2 to 5.4:1964"],
    ["BS 1133 Section 7 Chapter 7.5:1981", "BS 1133 Section 7 Chapter 7.5:1981"],
    ["DD 75 Section 2-2.1:1982", "DD 75 Section 2-2.1:1982"],
    ["BS 5012 Divisions VI VII and VIII:1927", "BS 5012 Divisions VI VII and VIII:1927"],
    ["BS 9300 C083-086 and C494:1971", "BS 9300 C083-086 and C494:1971"],
  ] as const) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), rendered, input);
  }
  // EP resolves to the ElectronicBook class carrying the printed edition.
  const ep = impl.parse("EP 200 Version 3.0");
  assert.equal(ep.toHash()["_type"], "pubid:bsi:electronic-book");
  assert.equal(ep.toHash()["edition"], "3.0");
  // The slash sub-part and the Chapter suffix ride their own wire keys.
  assert.equal(impl.parse("BS 1673-5/5.1:1963").toHash()["slash_subpart"], "/5.1");
  assert.equal(impl.parse("BS 1133 Section 7 Chapter 7.5:1981").toHash()["chapter_id"], "7.5");
  // The DC suffix and prefix forms are distinct wire fields.
  assert.equal(impl.parse("17/30342695DC").toHash()["dc_tail"], "DC");
  assert.equal(impl.parse("DC17/30366495").toHash()["dc_prefix"], "DC");
});

// Tranche C (pubid#912) — the residual catalogue spellings folded by the
// pre-parse onto the spelling the baked grammar reads.
test("bsi folds the Tranche C catalogue spellings onto the grammar forms", () => {
  const impl = grammarImplementation("bsi")!;
  for (const [input, rendered] of [
    ["BS AU 50:Part 3:Section 1:1977", "BS AU 50-3-1:1977"],
    ["CP 327-404/402-50 (1951)", "CP 327-404, 402-50:1951"],
    ["BS ISO/IEC 29500 PARTS 1-4:2011", "BS ISO/IEC 29500-1-4:2011"],
    ["BS ISO/IEC 29500 PARTS 1-4:2012", "BS ISO/IEC 29500-1-4:2012"],
    ["BS ISO/IEC 9075 1-4, 9-11, 13-14:2011", "BS ISO/IEC 9075-1-4-9-11-13-14:2011"],
    ["BS ISO/IEC 9075 1-4,9-11,13-14:2003", "BS ISO/IEC 9075-1-4-9-11-13-14:2003"],
    ["BS ISO/IEC 9075 1-4,9-11,13-14:2010", "BS ISO/IEC 9075-1-4-9-11-13-14:2010"],
    ["BS 866 (2R) parts 1 and 2:1940", "BS 866-(2R)-1 and 2:1940"],
    ["BS EN 60684-3-116 and 117:2003", "BS EN 60684-3-116 to 117:2003"],
    ["BS EN 60684-3-123 and 124:1995", "BS EN 60684-3-123 to 124:1995"],
    ["BS EN 100114-1/Issue 1:1994", "BS EN 100114-1/1:1994"],
    ["BS EN 100114-1/Issue 2:1994", "BS EN 100114-1/2:1994"],
    ["BS EN 17988:2024 Series Part 1-6", "BS EN 17988-1 to 6:2024"],
    ["PAS 1192-2 Corr 1 (03/13)", "PAS 1192-2:2013+C1:2013"],
  ] as const) {
    assert.equal(preprocessBsi(input), rendered, input);
    const id = impl.parse(input);
    assert.equal(id.toHuman(), rendered, input);
  }
  // The government-section Section face is the grammar's own: only BS AU folds.
  assert.equal(
    preprocessBsi("BS 142:Part 1:Section 1.4:1983"),
    "BS 142:Part 1:Section 1.4:1983",
  );
});
