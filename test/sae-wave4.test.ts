import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";

// The wave-4 SAE faces (pubid-grammar #195, relaton-data-sae#5 fourth
// pass): the new family tokens, the joint families, the EIA/GEIA legacy
// alphanumeric designations, the month-first dates, the quarter/version
// marks, the dot suffix and the alphanumeric tail.

function roundTrip(input: string, canonical?: string): Record<string, unknown> {
  const impl = grammarImplementation("sae")!;
  const id = impl.parse(input);
  const human = id.toHuman();
  assert.equal(human, canonical ?? input, `sae: canonical render of ${input}`);
  const reparsed = impl.parse(human);
  assert.deepEqual(
    reparsed.toHash() as Record<string, unknown>,
    id.toHash() as Record<string, unknown>,
    `sae: parse(render) must be the same identifier for ${input} (rendered ${human})`,
  );
  return id.toHash() as Record<string, unknown>;
}

test("sae: the new family tokens and the joint families", () => {
  const crb = roundTrip("SAE CRB1");
  assert.deepEqual(crb["type"], { abbr: "CRB" });
  assert.equal(crb["number"], "1");
  roundTrip("SAE EQB1");
  roundTrip("SAE TAHB0007_1A", "SAE TAHB0007-1A");
  roundTrip("SAE SAE9990/1");
  roundTrip("SAE ISO/SAE21434");
  roundTrip("SAE IEEE/SAEAS6675");
  roundTrip("SAE I/S12906");
  roundTrip("SAE HRCS-PRP0001");
  roundTrip("SAE IAASS-SSI-1700");
  const ss = roundTrip("SAE SS_V2X_001");
  assert.deepEqual(ss["type"], { abbr: "SS_V2X" });
});

test("sae: the EIA/GEIA legacy alphanumeric designations", () => {
  const eia = roundTrip("SAE EIAAB3D", "SAE EIA-AB3D");
  assert.deepEqual(eia["type"], { abbr: "EIA" });
  assert.equal(eia["number"], "AB3D");
  roundTrip("SAE EIACALS", "SAE EIA-CALS");
  roundTrip("SAE GEIAGEB0002", "SAE GEIA-GEB0002");
  roundTrip("SAE Z26.1/96");
});

test("sae: the month-first dates, marks and suffixes", () => {
  const cs = roundTrip("SAE CS1939_012011", "SAE CS1939_201101");
  assert.deepEqual(cs["date"], { year: 2011, month: 1 });
  roundTrip("SAE J2012DA_012013", "SAE J2012DA_201301");
  roundTrip("SAE J1939DA_4Q2012");
  roundTrip("SAE J2534-1_5_00");
  roundTrip("SAE J2534-2/10_5_00");
  roundTrip("SAE J3097Z26_201905");
  roundTrip("SAE ISO/SAE21434.D1");
});
