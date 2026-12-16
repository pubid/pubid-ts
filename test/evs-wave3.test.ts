import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";
import { parse as parseUrn } from "../src/pubid-urn/index.js";

// The wave-3 EVS faces (pubid-grammar #192, relaton-data-evs#5 third
// pass): the joint ISO/IEC/IEEE adoption, the typed ISO/IEC prefixes,
// the multi-level part, the IEV paragraph part in parentheses, the
// modified-adoption marker, the draft amendment (prA), the JUHEND guide,
// the TBR / I-ETS ETSI families and the shop's ETS typos.

function roundTrip(input: string, canonical?: string): { hash: Record<string, unknown>; human: string } {
  const impl = grammarImplementation("evs")!;
  const id = impl.parse(input);
  const human = id.toHuman();
  assert.equal(human, canonical ?? input, `evs: canonical render of ${input}`);
  const reparsed = impl.parse(human);
  assert.deepEqual(
    reparsed.toHash() as Record<string, unknown>,
    id.toHash() as Record<string, unknown>,
    `evs: parse(render) must be the same identifier for ${input} (rendered ${human})`,
  );
  return { hash: id.toHash() as Record<string, unknown>, human };
}

test("evs: the joint ISO/IEC/IEEE adoption", () => {
  const { hash } = roundTrip("EVS-ISO/IEC/IEEE 12207:2021");
  assert.equal(hash["_type"], "pubid:evs:international-adoption");
  assert.equal(hash["intl_org"], "ISO/IEC/IEEE");
  assert.equal(hash["number"], "12207");
  assert.equal(hash["year"], "2021");
});

test("evs: the typed ISO/IEC prefixes carry the printed org token", () => {
  const cases: [string, string][] = [
    ["EVS-ISO/IEC TR 15271:1999", "ISO/IEC TR"],
    ["EVS-ISO/IEC TR 19760:2006", "ISO/IEC TR"],
    ["EVS-ISO/TR 13569:2006", "ISO/TR"],
    ["EVS-ISO/TR 15489-2:2004", "ISO/TR"],
    ["EVS-IEC/TR 61000-1-1:2000", "IEC/TR"],
    ["EVS-ISO/IEC Guide 99:2008", "ISO/IEC Guide"],
  ];
  for (const [face, org] of cases) {
    const { hash } = roundTrip(face);
    assert.equal(hash["intl_org"], org, face);
  }
  const { hash } = roundTrip("EVS-IEC/TR 61000-1-1:2000");
  assert.equal(hash["part"], "1-1");
  assert.equal(roundTrip("EVS-IEC 60364-4-42:2003").hash["part"], "4-42");
});

test("evs: the IEV paragraph part in parentheses lands on part", () => {
  const { hash } = roundTrip("EVS-IEC 60050(161):2000", "EVS-IEC 60050-161:2000");
  assert.equal(hash["number"], "60050");
  assert.equal(hash["part"], "161");
  const chain = roundTrip("EVS-IEC 60050(702):2001+A1+A2+A3:2018", "EVS-IEC 60050-702:2001+A1+A2+A3:2018");
  assert.equal((chain.hash["supplements"] as Record<string, unknown>[]).length, 3);
});

test("evs: the modified-adoption marker sets modification", () => {
  const { hash } = roundTrip("EVS-ISO 1928-MOD:2021");
  assert.equal(hash["modification"], true);
  assert.equal(hash["number"], "1928");
  assert.notEqual(grammarImplementation("evs")!.parse("EVS-ISO 1928:2021").toHash()["modification"], true);
});

test("evs: the draft amendment keeps the prA kind", () => {
  const { hash } = roundTrip("EVS-ISO 6107:2021/prA1");
  const supp = (hash["supplements"] as Record<string, unknown>[])[0]!;
  assert.equal(supp["kind"], "prA");
  assert.equal(supp["number"], "1");
});

test("evs: the JUHEND guide is a plain standard with the JUHEND type", () => {
  const { hash } = roundTrip("EVS JUHEND 1:1998");
  assert.equal(hash["evs_type"], "JUHEND");
  assert.equal(hash["separator"], " ");
  assert.equal(hash["number"], "1");
  roundTrip("EVS JUHEND 10:2007/AC:2013");
});

test("evs: the TBR and I-ETS adoptions carry their kind word", () => {
  assert.equal(roundTrip("EVS-TBR 006:2001").hash["intl_org"], "TBR");
  assert.equal(roundTrip("EVS-TBR 031 ed.1:2005").hash["edition"], "1");
  roundTrip("EVS-TBR 012/A1:2001");
  assert.equal(roundTrip("EVS-I-ETS 300 131:2001").hash["intl_org"], "I-ETS");
});

test("evs: the shop's ETS typos normalize to the canonical face", () => {
  const cases: [string, string][] = [
    ["EVS-ETS 300 213 ed.1:", "EVS-ETS 300 213 ed.1"],
    ["EVS-ETS 300 332 ed.2 .2006", "EVS-ETS 300 332 ed.2:2006"],
    ["EVS-ETS 300 441 ed.1:1996:2005", "EVS-ETS 300 441 ed.1:1996"],
    ["EVS-ETS 300 607-3 ed.4:200", "EVS-ETS 300 607-3 ed.4:200"],
    ["EVS-ETS 300 910 ed..7:2006", "EVS-ETS 300 910 ed.7:2006"],
    ["EVS-ETS 300 392.10-14:2000", "EVS-ETS 300 392-10-14:2000"],
  ];
  for (const [input, canonical] of cases) {
    roundTrip(input, canonical);
  }
});

test("evs: the wave-3 identifiers round-trip through the pubid URN", () => {
  const impl = grammarImplementation("evs")!;
  for (const input of [
    "EVS-ETS 300 049-1 ed.1:1994",
    "EVS-TBR 031 ed.1:2005",
    "EVS-ISO 1928-MOD:2021",
    "EVS-ISO/IEC TR 15271:1999",
    "EVS-IEC 60050-161:2000",
  ]) {
    const id = impl.parse(input);
    const urn = (id as unknown as { toPubidUrn(): string }).toPubidUrn();
    const back = parseUrn(urn);
    assert.deepEqual(back.toHash(), id.toHash(), input);
  }
});
