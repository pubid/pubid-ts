import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";

// The wave-2 EVS/CEN faces (pubid-grammar #190): the V-ordinal version
// witnesses, the ed. editions, the sheet ranges, the IEC sheets on EN
// adoptions, the slash-run bundles and the Guidelines word. The rows are
// the relaton-data-evs#5 tracker spellings; parse → render → re-parse is
// a fixed point for the canonical face.

function roundTrip(flavor: string, input: string, canonical?: string): string {
  const impl = grammarImplementation(flavor)!;
  const id = impl.parse(input);
  const human = id.toHuman();
  assert.equal(human, canonical ?? input, `${flavor}: canonical render of ${input}`);
  const reparsed = impl.parse(human);
  assert.deepEqual(
    reparsed.toHash() as Record<string, unknown>,
    id.toHash() as Record<string, unknown>,
    `${flavor}: parse(render) must be the same identifier for ${input} (rendered ${human})`,
  );
  return human;
}

// --- the EVS faces ------------------------------------------------------

test("evs: the sheet range keeps its separator and end", () => {
  roundTrip("evs", "EVS-EN 60684-3-100 kuni 105:2002");
  roundTrip("evs", "EVS-EN 60684-3-340 to 342:2004");
  roundTrip("evs", "EVS-EN 60684-3-121 kuni 124:2002");
});

test("evs: the IEC sheet rides the EN adoption", () => {
  roundTrip("evs", "EVS-EN 60695-2-1/0:2001");
  roundTrip("evs", "EVS-EN 60695-2-1/2:2001");
  roundTrip("evs", "EVS-EN 60695-2-4/0:2001");
});

test("evs: the slash-run bundle", () => {
  roundTrip("evs", "EVS-EN 116205/116206/116204:2005");
});

test("evs: the Guidelines companion publication", () => {
  roundTrip("evs", "EVS 18001 Rakendusjuhised");
});

test("evs: the V-ordinal witnesses normalize to the colon year", () => {
  roundTrip("evs", "EVS-EN 300220-1 V 1.2.1:2000");
  roundTrip("evs", "EVS-EN 300 019-2-5 V3.0.0.2004", "EVS-EN 300 019-2-5 V3.0.0:2004");
  roundTrip("evs", "EVS-EN 300 359-6 V.4.1:2003");
  roundTrip("evs", "EVS-EN 301 682 V1.1.2:2:2004");
  roundTrip("evs", "EVS-EN 301 276-2 V1.1.3 2005", "EVS-EN 301 276-2 V1.1.3:2005");
});

test("evs: the adopted V-tail keeps the version and the year", () => {
  roundTrip("evs", "EVS-EN ISO 10993-4 V2:2017");
  roundTrip("evs", "EVS-EN ISO 10993-4 V2:2017+A1:2025");
});

test("evs: the editions and the dotted amendment year", () => {
  roundTrip("evs", "EVS-EN 300 092-5 ed.1.2.4:2005", "EVS-EN 300 092-5:2005 ED1.2.4");
  roundTrip("evs", "EVS-ETS 300 058-5 ed.:2006", "EVS-ETS 300 058-5:2006");
  roundTrip("evs", "EVS-EN ISO 15877-2:2009/A1.2010", "EVS-EN ISO 15877-2:2009/A1:2010");
});

test("evs: the lettered part", () => {
  roundTrip("evs", "EVS-EN 20105-A02:2000");
});

// --- the CEN faces ------------------------------------------------------

test("cen: the range, sheet and bundle faces render as printed", () => {
  roundTrip("cen_cenelec", "EN 60684-3-100 kuni 105:2002");
  roundTrip("cen_cenelec", "EN 60695-2-1/0:2001");
  roundTrip("cen_cenelec", "EN 116205/116206/116204:2005");
});

test("cen: the edition renders after the date", () => {
  roundTrip("cen_cenelec", "EN 196-3:2005 ED2");
  roundTrip("cen_cenelec", "EN 300 092-5 ed.1.2.4:2005", "EN 300 092-5:2005 ED1.2.4");
});
