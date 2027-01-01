import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";
import { parse, parseOk } from "../src/index.js";
import { preprocessAstm } from "../src/flavors/astm/implementation.js";
import { preprocessAami } from "../src/flavors/aami/implementation.js";
import { normalizeAsmeInput } from "../src/flavors/asme/implementation.js";

// relaton-data-astm#1 / relaton-data-aami#1 / relaton-data-asme#1 +
// pubid-grammar#228 + pubid#1017: the DOI-slug and catalogue residual
// spellings folded onto the printed designations the grammar reads, the
// ASTM R-series, the AAMI " and " amendment chain, and the ASME stuck-space
// STP-NU designation.

test("astm: DOI-slug residuals fold onto the printed designations", () => {
  const impl = grammarImplementation("astm")!;
  const rows: readonly (readonly [string, string])[] = [
    ["ASTM A441A441M-85", "ASTM A441/A441M-85"],
    ["ASTM A680A680M-81E1", "ASTM A680/A680M-81E1"],
    ["ASTM A840A840M-91R96E1", "ASTM A840/A840M-91R96E1"],
    ["ASTM A0199/A0199", "ASTM A0199/A0199M"],
    ["ASTM ISOASTM51026-15", "ASTM ISO/ASTM 51026-15"],
    ["ASTM ISOASTM51310-04R12", "ASTM ISO/ASTM 51310-04R12"],
    ["ASTM ANSIASTMISO55000-24", "ASTM ANSI/ASTM/ISO 55000-24"],
    ["ASTM ANSIASTMISO55000", "ASTM ANSI/ASTM/ISO 55000"],
    ["ASTM NACEASTMG0031-12", "ASTM NACE/ASTM G0031-12"],
    ["ASTM NACEASTMG0031-72R04", "ASTM NACE/ASTM G0031-72R04"],
    ["ASTM IEC/ASTM62885.6-18", "ASTM IEC/ASTM 62885-6-18"],
    ["ASTM IEC/ASTM62885.7-20", "ASTM IEC/ASTM 62885-7-20"],
    ["ASTM 10.1520/IEC/ASTM62885.6-18", "ASTM IEC/ASTM 62885-6-18"],
    ["ASTM A0695-90B95E01", "ASTM A0695-90B(1995)E01"],
    ["ASTM B0567-98R09A", "ASTM B0567-98(2009A)"],
  ];
  for (const [printed, grammarForm] of rows) {
    assert.equal(preprocessAstm(printed), grammarForm, printed);
    const id = impl.parse(printed);
    const canonical = impl.parse(grammarForm);
    assert.equal(id.toHuman(), canonical.toHuman(), printed);
    assert.deepEqual(id.toHash(), canonical.toHash(), printed);
    assert.deepEqual(impl.parse(id.toHuman()).toHash(), id.toHash(), printed);
    assert.deepEqual(id.fromHash(id.toHash()).toHash(), id.toHash(), printed);
  }
  for (const printed of [
    "ASTM A441/A441M-85",
    "ASTM ISO/ASTM 51026-15",
    "ASTM NACE/ASTM G0031-12",
    "ASTM A0695-90B(1995)E01",
    "ASTM A0001-00R05",
    "ASTM R0028",
  ]) {
    assert.equal(preprocessAstm(printed), printed, printed);
  }
  assert.equal(preprocessAstm("ASTM AIIMASTM - BP-01-08"), "ASTM BP01-08");
  assert.equal(preprocessAstm("ASTM D7365 - 09A(2015"), "ASTM D7365 - 09A(2015)");
});

test("astm: the R-series designations parse", () => {
  const impl = grammarImplementation("astm")!;
  for (const ref of ["ASTM R0028", "ASTM R0030", "ASTM R0069", "ASTM R0070", "ASTM R0143"]) {
    const id = impl.parse(ref);
    assert.equal(id.toHuman(), ref, ref);
    const hash = id.toHash();
    assert.equal(hash["letter"], "R", ref);
    assert.equal(hash["number"], ref.split("R")[1], ref);
  }
});

test("astm: records that are not designations still reject", () => {
  const impl = grammarImplementation("astm")!;
  for (const ref of ["ASTM E0255-07R14-E010114", "ASTM E1361-02R14E01-E010114", "ASTM MNLDS67D2016FM"]) {
    assert.equal(preprocessAstm(ref), ref, ref);
    assert.throws(() => impl.parse(ref), ref);
  }
});

test("astm: joint families render the catalogue face", () => {
  const impl = grammarImplementation("astm")!;
  const rows: readonly (readonly [string, string])[] = [
    ["ASTM ISOASTM51026-15", "ISO/ASTM 51026-15"],
    ["ASTM ANSIASTMISO55000-24", "ANSI/ASTM/ISO 55000-24"],
    ["ASTM NACEASTMG0031-12", "NACE/ASTM G0031-12"],
    ["ASTM IEC/ASTM62885.6-18", "IEC/ASTM 62885-6-18"],
  ];
  for (const [printed, rendered] of rows) {
    const id = impl.parse(printed);
    assert.equal(id.toHuman(), rendered, printed);
    assert.deepEqual(id.toHash(), impl.parse(rendered).toHash(), printed);
  }
});

test("aami: deposit title spellings fold and keep identity", () => {
  const impl = grammarImplementation("aami")!;
  const rows: readonly (readonly [string, string])[] = [
    ["AAMI HIT1000-3 (PS):2019", "AAMI HIT1000-3(PS):2019"],
    ["AAMI HIT1000-4 (PS):2020", "AAMI HIT1000-4(PS):2020"],
    ["Corrigendum 1 to ANSI/AAMI EQ110:2024", "ANSI/AAMI EQ110:2024 Corrigendum 1"],
  ];
  for (const [printed, canonical] of rows) {
    assert.equal(preprocessAami(printed), canonical, printed);
    const id = impl.parse(printed);
    assert.equal(id.toHuman(), canonical, printed);
    assert.deepEqual(id.toHash(), impl.parse(canonical).toHash(), printed);
    assert.deepEqual(impl.parse(id.toHuman()).toHash(), id.toHash(), printed);
    assert.deepEqual(id.fromHash(id.toHash()).toHash(), id.toHash(), printed);
    assert.equal(typeof id.toPubidUrn?.(), "string", printed);
  }
  for (const canonical of [
    "AAMI HIT1000-4(PS):2020",
    "ANSI/AAMI EQ110:2024 Corrigendum 1",
    "AAMI TIR30:2011 (2016)",
  ]) {
    assert.equal(preprocessAami(canonical), canonical, canonical);
  }
  const corrigendum = impl.parse("Corrigendum 1 to ANSI/AAMI EQ110:2024").toHash();
  assert.equal(corrigendum["series"], "EQ");
  assert.equal(corrigendum["number"], "110");
  assert.equal(corrigendum["year"], "2024");
  assert.equal(corrigendum["corrigendum"], "Corrigendum 1");
});

test("aami: the deposit's ' and ' amendment chain parses and equals the other separators", () => {
  const impl = grammarImplementation("aami")!;
  const id = impl.parse("ANSI/AAMI/IEC 62304:2006 and A1:2016");
  assert.equal(id.toHuman(), "ANSI/AAMI/IEC 62304:2006 and A1:2016");
  const hash = id.toHash();
  assert.equal(hash["year"], "2006");
  const amendments = hash["amendments"] as Record<string, unknown>[];
  assert.equal(amendments[0]?.["separator"], " and ");
  assert.equal(amendments[0]?.["kind"], "A");
  assert.equal(amendments[0]?.["number"], "1");
  assert.equal(amendments[0]?.["year"], "2016");
  assert.equal(id.equals!(impl.parse("ANSI/AAMI/IEC 62304:2006 & A1:2016")), true);
  assert.equal(id.equals!(impl.parse("ANSI/AAMI/IEC 62304:2006/A1:2016")), true);
});

test("asme: the stuck-space STP-NU designation folds and hashes like the printed form", () => {
  const impl = grammarImplementation("asme")!;
  const catalogue = impl.parse("ASME STP-NU-015-2008");
  assert.equal(normalizeAsmeInput("ASME STP- NU-015-2008"), "ASME STP-NU-015-2008");
  const id = impl.parse("ASME STP- NU-015-2008");
  assert.equal(id.toHash()["number"], "STP-NU-015");
  assert.equal(id.toHash()["year"], "2008");
  assert.equal(id.toHuman(), "ASME STP-NU-015-2008");
  assert.deepEqual(id.toHash(), catalogue.toHash());
  assert.equal(id.toUrn(), catalogue.toUrn());
  assert.deepEqual(impl.parse(id.toHuman()).toHash(), id.toHash());
  assert.deepEqual(id.fromHash(id.toHash()).toHash(), id.toHash());
  for (const untouched of [
    "ASME STP-PT-096-1 - 2024",
    "ASME B18-6-3:2003",
    "ASME BTH -1:2014",
    "ASME RA-Sc:2007(Addenda to RA-S:2002)",
  ]) {
    assert.equal(normalizeAsmeInput(untouched), untouched, untouched);
  }
});

test("live-API spot checks: the residual inputs parse through the published parse surface", () => {
  const rows: readonly (readonly [string, string, string])[] = [
    ["ASTM R0028", "astm", "ASTM R0028"],
    ["ASTM NACE/ASTM G0031-12", "astm", "NACE/ASTM G0031-12"],
    ["ANSI/AAMI/IEC 62304:2006 and A1:2016", "aami", "ANSI/AAMI/IEC 62304:2006 and A1:2016"],
    ["ASTM ISO/ASTM 51026-15", "astm", "ISO/ASTM 51026-15"],
    ["ASTM A0199/A0199M", "astm", "ASTM A0199/A0199M"],
  ];
  for (const [input, flavor, canonical] of rows) {
    const result = parse(input, flavor);
    assert.equal(result.flavor, flavor, input);
    assert.equal(result.canonical, canonical, input);
    assert.equal(parseOk(input, flavor), true, input);
  }
  const r0028 = parse("ASTM R0028", "astm");
  assert.equal(r0028.components["_type"], "pubid:astm:standard");
  assert.equal(r0028.components["letter"], "R");
  assert.equal(r0028.components["number"], "0028");
  const andChain = parse("ANSI/AAMI/IEC 62304:2006 and A1:2016", "aami");
  assert.equal(andChain.flavor, "aami");
  assert.equal((andChain.components["amendments"] as Record<string, unknown>[])[0]?.["separator"], " and ");
});
