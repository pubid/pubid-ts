import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as pubid from "../src/index.js";
import {
  loadBundledCorpus,
  parse,
  parseOk,
  render,
  laneKeys,
  norm,
  undatedNorm,
  allPartsNorm,
  structuralPart,
  laneKeysFrom,
  laneKeysOf,
  laneCanonicalOf,
  ParseError,
  isErrorCase,
  isQuarantined,
  isReview,
} from "../src/index.js";
import type { CorpusCase } from "../src/corpus/types.js";

// The parse surface export (pubid/pubid-ts#226): every new export proved
// against corpus rows — the bundled corpus artifact is the pinned
// testsuite goldens, and the keys fixture is the Ruby reference's own
// lane-key computation (the corpus-lane generator relaton-api-js runs as
// their parity gate; their #176).

interface KeysRow {
  flavor: string;
  input: string;
  canonical: string;
  keys: { norm: string; undated: string; allparts: string };
}

const keysCorpus: KeysRow[] = JSON.parse(
  readFileSync(new URL("../../test/fixtures/parse-keys-corpus.json", import.meta.url), "utf8"),
) as KeysRow[];

// The engine-coverage gaps of the keys fixture: inputs the Ruby reference
// parses but the TS grammar does not yet. Pinned exactly, so a grammar
// round that closes one surfaces here and shrinks the list.
const PARSE_GAPS: readonly string[] = ["iec:IEC 60285-/1:1989"];

// The keys fixture's canonicals were generated at an earlier Ruby state;
// the grammar rounds since then widened renders (the iho appendix/supplement
// spellings, the S-8A/B part faces, the DIR SUP month forms, the FIPS
// prefix). For these the pinned testsuite corpus - not the stale fixture
// canonical - is the golden, so the row is pinned to its TS canonical and
// the fixture keys are not consulted. When the fixture regenerates at the
// current Ruby, this map empties.
const CANONICAL_DIVERGED: Record<string, string> = {
  "iso:ISO/IEC DIR 1 + IEC SUP:2016-05": "ISO/IEC DIR 1 + IEC SUP:2016-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2017-05": "ISO/IEC DIR 1 + IEC SUP:2017-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2018-05": "ISO/IEC DIR 1 + IEC SUP:2018-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2019-05": "ISO/IEC DIR 1 + IEC SUP:2019-05",
  "iso:ISO/IEC DIR 1 + IEC SUP:2020-05": "ISO/IEC DIR 1 + IEC SUP:2020-05",
  "iho:P-1/22": "IHO P-1 Vol. 22",
  "iho:S-122 Appendix B": "IHO S-122 Appendix B",
  "iho:S-122 Appendix D-2": "IHO S-122 Appendix D-2",
  "iho:S-123 Appendix B": "IHO S-123 Appendix B",
  "iho:S-123 Appendix D-2": "IHO S-123 Appendix D-2",
  "iho:S-5B": "IHO S-5 Part B",
  "iho:S-65 Ap. A": "IHO S-65 Appendix A",
  "iho:S-65 Ap. B": "IHO S-65 Appendix B",
  "iho:S-66 Suppl 1": "IHO S-66 Sup 1",
  "iho:S-66 Suppl 3": "IHO S-66 Sup 3",
  "iho:S-8A": "IHO S-8 Part A",
  "nist:NIST FIPS 140-3": "FIPS PUB 140-3",
};

// The keys fixture's undated / allparts goldens come from the old Ruby
// regex, which stripped any 19xx / 20xx run inside a document number and
// left the delimiters of an ITU paren-year or an IEEE dash-year. These
// rows pin the fixed keys instead. When the Ruby reference takes the same
// rule and the fixture regenerates, this map empties.
const UNDATED_FIXED: Record<string, { undated: string; allparts: string }> = {
  "iso:ISO 11970:2025": { undated: "ISO11970", allparts: "ISO11970" },
  "iso:ISO 20695:2020": { undated: "ISO20695", allparts: "ISO20695" },
  "iso:ISO/AWI TR 19672": { undated: "ISO/AWITR19672", allparts: "ISO/AWITR19672" },
  "iso:ISO/CDTS 19673.2": { undated: "ISO/CDTS19673.2", allparts: "ISO/CDTS19673.2" },
  "iso:ISO/TS 21957:2023": { undated: "ISO/TS21957", allparts: "ISO/TS21957" },
  "iso:ISO/WD 19736": { undated: "ISO/WD19736", allparts: "ISO/WD19736" },
  "iso:ISO 19115 (all parts)": { undated: "ISO19115(ALLPARTS)", allparts: "ISO19115(ALLPARTS)" },
  "itu:ITU-T G.7710/Y.1705 (2001)": { undated: "ITU-TG.7710/Y.1705", allparts: "ITU-TG.7710/Y.1705" },
  "ieee:IEEE Std 802.3-2015": { undated: "IEEESTD802.3", allparts: "IEEESTD802.3" },
};

/** The fixture's lane keys, with the {@link UNDATED_FIXED} rows applied. */
function expectedKeys(row: KeysRow): KeysRow["keys"] {
  const fixed = UNDATED_FIXED[`${row.flavor}:${row.input}`];
  return fixed === undefined ? row.keys : { ...row.keys, ...fixed };
}

/** Deterministic sample: about `stride` rows, evenly spread from the first. */
function sample<T>(rows: T[], stride: number): T[] {
  const out: T[] = [];
  const step = Math.max(1, Math.floor(rows.length / stride));
  for (let i = 0; i < rows.length; i += step) {
    const row = rows[i];
    if (row !== undefined) out.push(row);
  }
  return out;
}

const parseableRows = (cases: CorpusCase[]): CorpusCase[] =>
  cases.filter(
    (c) =>
      c.identifier !== undefined &&
      !isErrorCase(c) &&
      !isQuarantined(c) &&
      c.render_unreparseable !== true &&
      c.roundtrip !== true &&
      !isReview(c),
  );

const errorInputs = (cases: CorpusCase[]): CorpusCase[] =>
  cases.filter((c) => isErrorCase(c) && c.input !== undefined);

const corpus = loadBundledCorpus();

// --- the exports are present --------------------------------------------

test("the parse surface exports are present at the package root", () => {
  const functions = [
    "parse",
    "parseOk",
    "render",
    "laneKeys",
    "norm",
    "undatedNorm",
    "allPartsNorm",
    "structuralPart",
    "laneKeysFrom",
    "laneKeysOf",
    "laneCanonicalOf",
  ];
  for (const name of functions) {
    assert.equal(typeof (pubid as Record<string, unknown>)[name], "function", `${name} export`);
  }
  assert.equal(typeof ParseError, "function");
  assert.ok(new ParseError("x", { input: "x" }) instanceof ParseError);
});

// --- lane-key derivation helpers (the Ruby semantics, pinned) -----------

test("norm uppercases and deletes exactly the space character", () => {
  assert.equal(norm("iso 19115-1:2014"), "ISO19115-1:2014");
  assert.equal(norm("NIST SP 800-53 Rev. 5"), "NISTSP800-53REV.5");
  assert.equal(norm("ИСО 639-1"), "ИСО639-1");
});

test("undatedNorm strips every colon-year not followed by a dash", () => {
  // Base and supplement years alike: one rule, no per-flavor casing.
  assert.equal(undatedNorm("ISO9001:2015/AMD1:2018"), "ISO9001/AMD1");
  assert.equal(undatedNorm("ISO19115-1:2014"), "ISO19115-1");
  assert.equal(undatedNorm("IEC61010-2-201:2015+AMD1:2018CSV"), "IEC61010-2-201+AMD1CSV");
  // A dash after the year (a day of an ISO date, not a document year) stays.
  assert.equal(undatedNorm("ISO1234:2020-5"), "ISO1234:2020-5");
});

test("undatedNorm strips a parenthesized date with its parens", () => {
  assert.equal(undatedNorm("ITU-TG.7710/Y.1705(2001)"), "ITU-TG.7710/Y.1705");
  assert.equal(undatedNorm("ITU-TX.509(10/2019)"), "ITU-TX.509");
  assert.equal(undatedNorm("IEEESTD1234-2015(R2020)"), "IEEESTD1234-2015");
});

test("undatedNorm never strips digits of a document number", () => {
  // pubid-ts: the old `:?`-year regex had no colon and no digit boundary.
  assert.equal(undatedNorm("ISO19115"), "ISO19115");
  assert.equal(undatedNorm("ISO19105:2022"), "ISO19105");
  assert.equal(undatedNorm("RFC2045"), "RFC2045");
  assert.equal(undatedNorm("IEC62019"), "IEC62019");
  assert.equal(undatedNorm("ISO19115(ALLPARTS)"), "ISO19115(ALLPARTS)");
  assert.equal(undatedNorm("ISO/CDTS19673.2"), "ISO/CDTS19673.2");
  assert.equal(undatedNorm("ISO9001:20150"), "ISO9001:20150");
  assert.equal(undatedNorm("ISO8000-2019"), "ISO8000-2019");
});

test("laneKeysFrom strips a dash-year only when the parse marks it as the year", () => {
  assert.deepEqual(laneKeysFrom("IEEE Std 802.3-2015", { year: "2015" }), {
    dated: "IEEESTD802.3-2015",
    undated: "IEEESTD802.3",
    all_parts: "IEEESTD802.3",
  });
  assert.equal(laneKeysFrom("ISO 8000-2019", { part: "2019" }).undated, "ISO8000-2019");
  assert.equal(laneKeysFrom("IEEE Std 11073-20101", { year: "2010" }).undated, "IEEESTD11073-20101");
  assert.equal(laneKeysFrom("ISO 8000-2019:2019", { year: 2019, part: "2019" }).undated, "ISO8000-2019");
  assert.equal(laneKeysFrom("IEEE Std 802.3-2015", { year: 2015 }).undated, "IEEESTD802.3");
  assert.equal(laneKeysFrom("IEEE Std 802.3-2015", { year: { value: "2015" } }).undated, "IEEESTD802.3");
});

test("parse strips the IEEE base, supplement and reaffirmation years", () => {
  const cases: [string, string][] = [
    ["IEEE Std 802.3-2015/Cor 1-2017", "IEEESTD802.3/COR.1"],
    ["IEEE Std 1547-2018/Amd 1-2020", "IEEESTD1547/AMD1"],
    ["IEEE Std 1234-2015 (R2020)", "IEEESTD1234"],
    ["IEEE Std 802.3-2015 Redline", "IEEESTD802.3-REDLINE"],
    ["IEEE Std 11073-20101-2004", "IEEESTD11073-20101"],
  ];
  for (const [input, undated] of cases) {
    assert.equal(parse(input, "ieee").keys.undated, undated, input);
  }
});

test("parse gives distinct undated keys for numbers that hold a 19xx / 20xx run", () => {
  const cases: [string, string, string, string][] = [
    ["ISO 19115", "iso", "ISO19115", "ISO19115"],
    ["ISO 19105:2022", "iso", "ISO19105", "ISO19105"],
    ["RFC 2045", "ietf", "RFC2045", "RFC2045"],
    ["IEC 62019", "iec", "IEC62019", "IEC62019"],
  ];
  for (const [input, flavor, undated, allParts] of cases) {
    const { keys } = parse(input, flavor);
    assert.equal(keys.undated, undated, input);
    assert.equal(keys.all_parts, allParts, input);
  }
});

test("allPartsNorm strips the first trailing part, structurally only", () => {
  assert.equal(allPartsNorm("ISO19115-1", "1"), "ISO19115");
  assert.equal(allPartsNorm("ISO/IEC11172-2/COR1", "2"), "ISO/IEC11172/COR1");
  // Ruby sub: first occurrence wins; a part with no undashed tail strips nothing.
  assert.equal(allPartsNorm("ISO53798-2", "2"), "ISO53798");
  // A blank part never strips.
  assert.equal(allPartsNorm("ISO19115", undefined), "ISO19115");
  assert.equal(allPartsNorm("ISO19115", ""), "ISO19115");
});

test("allPartsNorm strips the part with its subpart, never into a longer number", () => {
  // relaton-api-js#188: IEC 60601-1-10 is part 1, subpart 10. The old
  // regex cut the "-1" of "-10" and left IEC60601-10/AMD1.
  assert.equal(allPartsNorm("IEC60601-1-10/AMD1", "1", "10"), "IEC60601/AMD1");
  assert.equal(allPartsNorm("IEC60601-1-10", "1", "10"), "IEC60601");
  // Without the subpart, the part never matches inside a longer token.
  assert.equal(allPartsNorm("IEC60601-1-10/AMD1", "1"), "IEC60601-1-10/AMD1");
  assert.equal(allPartsNorm("ISO1234-10", "1"), "ISO1234-10");
  // A suffix that norm glues onto the part (a space was deleted) still strips.
  assert.equal(allPartsNorm("IEC60050-101ED1", "101"), "IEC60050ED1");
  assert.equal(allPartsNorm("IEC60601-2-20RLV", "2", "20"), "IEC60601RLV");
  assert.equal(allPartsNorm("BS8500-1EXCOMM", "1"), "BS8500EXCOMM");
  // A subpart that the render does not carry falls back to the part alone.
  assert.equal(allPartsNorm("ISO19115-1", "1", "2"), "ISO19115");
});

test("structuralPart reads the own part, else the base part", () => {
  assert.equal(structuralPart({ part: "1" }), "1");
  assert.equal(structuralPart({ base: { part: "2" } }), "2");
  assert.equal(structuralPart({ part: { value: "A" } }), "A");
  assert.equal(structuralPart({ part: { value: 3 } }), "3");
  assert.equal(structuralPart({}), undefined);
});

test("laneKeysFrom and laneKeysOf derive the parse keys", () => {
  assert.deepEqual(laneKeysFrom("IEC 60601-1-10:2013/AMD1:2016", { base: { part: "1", subpart: "10" } }), {
    dated: "IEC60601-1-10:2013/AMD1:2016",
    undated: "IEC60601-1-10/AMD1",
    all_parts: "IEC60601/AMD1",
  });
  assert.equal(parse("IEC 60050-101:1977 ED1", "iec").keys.all_parts, "IEC60050ED1");
  assert.equal(parse("IEC 60601-2-20:2020 RLV", "iec").keys.all_parts, "IEC60601RLV");
  const result = parse("IEC 60601-1-10:2013/AMD1:2016", "iec");
  assert.equal(result.keys.all_parts, "IEC60601/AMD1");
  const identifier = {
    toHuman: () => result.canonical,
    toHash: () => result.components,
  };
  assert.deepEqual(laneKeysOf(identifier), result.keys);
});

const TGPP_LANE_ROWS: readonly { input: string; canonical: string; key: string }[] = [
  {
    input: "3GPP TR 21.905:REL-10/10.0.0",
    canonical: "TR 21.905:REL-10/10.0.0",
    key: "3GPPTR21.905:REL-10/10.0.0",
  },
  {
    input: "TR 00.01U:UMTS/3.0.0",
    canonical: "TR 00.01U:UMTS/3.0.0",
    key: "3GPPTR00.01U:UMTS/3.0.0",
  },
];

test("tgpp lane keys carry the 3GPP prefix, the canonical does not", () => {
  for (const row of TGPP_LANE_ROWS) {
    const result = parse(row.input, "tgpp");
    assert.equal(result.canonical, row.canonical, row.input);
    assert.equal(render(row.input, "tgpp"), row.canonical, row.input);
    const expected = { dated: row.key, undated: row.key, all_parts: row.key };
    assert.deepEqual(result.keys, expected, row.input);
    assert.deepEqual(laneKeys(row.input, "tgpp"), expected, row.input);
  }
});

test("tgpp toHuman takes withPublisher, as the Ruby to_s(with_publisher:)", () => {
  const identifier = pubid.grammarImplementation("tgpp")!.parse("3GPP TR 21.905:REL-10/10.0.0") as unknown as {
    toHuman(opts?: { withPublisher?: boolean }): string;
    toString(): string;
  };
  assert.equal(identifier.toHuman(), "TR 21.905:REL-10/10.0.0");
  assert.equal(identifier.toHuman({ withPublisher: false }), "TR 21.905:REL-10/10.0.0");
  assert.equal(identifier.toHuman({ withPublisher: true }), "3GPP TR 21.905:REL-10/10.0.0");
  assert.equal(identifier.toString(), "TR 21.905:REL-10/10.0.0");
});

test("laneKeysOf reads laneCanonical when the source gives it", () => {
  const identifier = pubid.grammarImplementation("tgpp")!.parse("TR 00.01U:UMTS/3.0.0");
  assert.equal(laneCanonicalOf(identifier), "3GPP TR 00.01U:UMTS/3.0.0");
  assert.equal(laneKeysOf(identifier).dated, "3GPPTR00.01U:UMTS/3.0.0");
  const plain = { toHuman: () => "TR 00.01U:UMTS/3.0.0", toHash: () => ({}) };
  assert.equal(laneCanonicalOf(plain), "TR 00.01U:UMTS/3.0.0");
  assert.equal(laneKeysOf(plain).dated, "TR00.01U:UMTS/3.0.0");
});

// --- lane keys against the Ruby reference's own corpus-lane goldens -----

test("norm and undatedNorm reproduce every Ruby-computed key in the corpus lanes", () => {
  // No parse needed: the fixture carries the reference's canonical, so
  // this proves the pure derivations across the whole lane corpus.
  // The IEEE dash-year is the one miss: only the parsed year strips it.
  const misses = keysCorpus.filter(
    (row) => norm(row.canonical) !== row.keys.norm || undatedNorm(row.keys.norm) !== expectedKeys(row).undated,
  );
  assert.deepEqual(
    misses.map((m) => `${m.flavor}:${m.input}`),
    ["ieee:IEEE Std 802.3-2015"],
    "norm/undated derivation drift against the Ruby-computed keys",
  );
});

test("parse reproduces the Ruby canonical and lane keys for the lane corpus rows", () => {
  // Full pipeline over the whole lane corpus: parse -> components ->
  // structural part -> keys, byte-compared against the Ruby key
  // generator's output wherever the canonicals agree.
  const misses: string[] = [];
  const gaps: string[] = [];
  const diverged: string[] = [];
  for (const row of keysCorpus) {
    const key = `${row.flavor}:${row.input}`;
    let result;
    try {
      result = parse(row.input, row.flavor);
    } catch {
      gaps.push(key);
      continue;
    }
    if (result.canonical !== row.canonical) {
      diverged.push(key);
      assert.equal(
        CANONICAL_DIVERGED[key],
        result.canonical,
        `${key}: untracked canonical drift (stale-fixture set needs updating)`,
      );
      continue;
    }
    if (result.keys.dated !== row.keys.norm) {
      misses.push(`${key} dated ${result.keys.dated} != ruby ${row.keys.norm}`);
    }
    const expected = expectedKeys(row);
    if (result.keys.undated !== expected.undated) {
      misses.push(`${key} undated ${result.keys.undated} != ruby ${expected.undated}`);
    }
    if (result.keys.all_parts !== expected.allparts) {
      misses.push(`${key} allparts ${result.keys.all_parts} != ruby ${expected.allparts}`);
    }
  }
  assert.deepEqual(gaps, [...PARSE_GAPS], "untracked parse gaps in the keys fixture");
  assert.equal(diverged.length, Object.keys(CANONICAL_DIVERGED).length, "divergence set size");
  assert.deepEqual(misses, [], "parse/laneKeys drift against the Ruby reference");
});

test("laneKeys() and render() agree with parse() for the sampled rows", () => {
  for (const row of sample(keysCorpus, 25)) {
    const result = parse(row.input, row.flavor);
    assert.deepEqual(laneKeys(row.input, row.flavor), result.keys, row.input);
    assert.equal(render(row.input, row.flavor), result.canonical, row.input);
  }
});

// --- parse / render / components against the bundled corpus rows --------

test("parse components, canonical, urn, year and part match the corpus rows", () => {
  const misses: string[] = [];
  let checked = 0;
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 2)) {
      checked += 1;
      const result = parse(row.representations.human, flavor);
      const hash = row.identifier!;
      assert.deepEqual(result.components, hash, `${row.id} components`);
      if (result.canonical !== row.representations.human) {
        misses.push(`${row.id} canonical ${result.canonical} != ${row.representations.human}`);
      }
      // The runner's contract: the URN is asserted when the corpus
      // expects one (emission-where-none is the engine's business, not
      // the surface's - the reference's own gate does not assert it).
      if (row.representations.urn !== undefined && result.urn !== row.representations.urn) {
        misses.push(`${row.id} urn ${String(result.urn)} != ${row.representations.urn}`);
      }
      const expectedYear = typeof hash["year"] === "number" ? String(hash["year"]) : hash["year"];
      if (result.year !== expectedYear) {
        misses.push(`${row.id} year ${String(result.year)} != ${String(expectedYear)}`);
      }
      // The structural part: the row's own part facet, else the base's.
      const base = hash["base"] as Record<string, unknown> | undefined;
      const rawPart = hash["part"] ?? base?.["part"];
      const expectedPart =
        typeof rawPart === "string"
          ? rawPart
          : rawPart !== undefined && rawPart !== null && typeof rawPart === "object"
            ? String((rawPart as Record<string, unknown>)["value"])
            : undefined;
      if (result.part !== expectedPart) {
        misses.push(`${row.id} part ${String(result.part)} != ${String(expectedPart)}`);
      }
    }
  }
  assert.ok(checked > 50, `expected a real sample, got ${checked}`);
  assert.deepEqual(misses, [], "parse drift against the corpus rows");
});

function laneCanonicalFor(flavor: string, canonical: string): string {
  return flavor === "tgpp" ? `3GPP ${canonical}` : canonical;
}

test("the sampled corpus rows satisfy the lane-key invariants", () => {
  const misses: string[] = [];
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 1)) {
      const result = parse(row.representations.human, flavor);
      const keys = result.keys;
      assert.equal(keys.dated, norm(laneCanonicalFor(flavor, result.canonical)), `${row.id} dated`);
      // The undated strip is idempotent: no strippable year remains.
      if (undatedNorm(keys.undated) !== keys.undated) {
        misses.push(`${row.id} undated ${keys.undated} still carries a year`);
      }
      // The helpers compose into the returned keys exactly.
      if (keys.all_parts !== allPartsNorm(keys.undated, result.part)) {
        misses.push(`${row.id} all_parts ${keys.all_parts} breaks the composition identity`);
      }
    }
  }
  assert.deepEqual(misses, [], "lane-key invariant violations");
});

test("render returns the canonical human for the corpus rows", () => {
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 1)) {
      assert.equal(render(row.representations.human, flavor), row.representations.human, row.id);
    }
  }
});

// --- parse_ok: the verdict helper ----------------------------------------

test("parseOk is true for corpus positives and false for the expect-error negatives", () => {
  const wrong: string[] = [];
  let positives = 0;
  let negatives = 0;
  for (const [flavor, payloads] of corpus.flavors) {
    for (const row of sample(parseableRows(payloads.cases), 1)) {
      positives += 1;
      if (!parseOk(row.representations.human, flavor)) wrong.push(`${row.id} rejected`);
    }
    for (const row of sample(errorInputs(payloads.negatives), 1)) {
      negatives += 1;
      if (parseOk(row.input!, flavor)) wrong.push(`${row.id} accepted`);
    }
  }
  assert.ok(positives > 40 && negatives > 20, `thin sample: ${positives}+/${negatives}-`);
  assert.deepEqual(wrong, [], "verdict drift against the corpus rows");
});

test("parseOk is false for unknown flavors and never throws", () => {
  assert.equal(parseOk("ISO 9001:2015", "no_such_flavor"), false);
  assert.equal(parseOk("", "iso"), false);
  assert.equal(parseOk("complete garbage", "iso"), false);
});

// --- the surfaced error class ---------------------------------------------

test("rejections raise the surfaced ParseError with the input and flavor", () => {
  try {
    parse("complete garbage", "iso");
    assert.fail("expected a ParseError");
  } catch (error) {
    assert.ok(error instanceof ParseError, `got ${(error as Error).constructor.name}`);
    assert.ok(error instanceof Error);
    assert.equal((error as ParseError).name, "ParseError");
    assert.equal((error as ParseError).input, "complete garbage");
    assert.equal((error as ParseError).flavor, "iso");
    assert.match((error as Error).message, /cannot parse/);
  }
});

test("unknown flavors raise ParseError naming the flavor", () => {
  try {
    parse("ISO 9001:2015", "no_such_flavor");
    assert.fail("expected a ParseError");
  } catch (error) {
    assert.ok(error instanceof ParseError);
    assert.equal((error as ParseError).flavor, "no_such_flavor");
    assert.match((error as Error).message, /unknown flavor/);
  }
});

test("engine failures ride as the cause of the ParseError", () => {
  try {
    parse("complete garbage", "iso");
    assert.fail("expected a ParseError");
  } catch (error) {
    assert.ok(error instanceof ParseError);
    assert.ok((error as ParseError).cause !== undefined, "expected a preserved cause");
  }
});
