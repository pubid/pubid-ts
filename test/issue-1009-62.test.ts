import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";

// pubid#1009 — the catalogue's amendment-mapping national annex prints the
// adopted EN token glued to its number (`BS EN1991`, later `BSEN1991`); the
// preparse fold re-spaces it to `BS EN 1991`.
test("bsi: glued EN national annex (pubid#1009)", () => {
  const impl = grammarImplementation("bsi")!;
  const printed = "NA+A1:2014 to BS EN1991-1-7:2006+A1:2014";
  const bsen = "NA+A1:2014 to BSEN1991-1-7:2006+A1:2014";
  const canonical = "NA+A1:2014 to BS EN 1991-1-7:2006+A1:2014";

  assert.equal(impl.parse(printed).toHuman(), canonical);
  assert.deepEqual(impl.parse(printed).toHash(), impl.parse(canonical).toHash());
  assert.equal(impl.parse(bsen).toHuman(), canonical);
  assert.deepEqual(impl.parse(bsen).toHash(), impl.parse(canonical).toHash());
  assert.equal(impl.parse("BS EN1991-1-7:2006+A1:2014").toHuman(), "BS EN 1991-1-7:2006+A1:2014");
  assert.equal(impl.parse("BSEN1991-1-7:2006+A1:2014").toHuman(), "BS EN 1991-1-7:2006+A1:2014");
  assert.equal(impl.parse(canonical).toHuman(), canonical);
});

// relaton-fetch#62 — bare adopted (resold) designations keep the catalogue's
// reaffirmation marker; the render is idempotent.
test("bsi: bare adopted reaffirmation keeps the marker (relaton-fetch#62)", () => {
  const impl = grammarImplementation("bsi")!;
  const rows: readonly (readonly [string, string, string])[] = [
    ["ISO 5963:1985 (R07)", "ISO 5963:1985 (R07)", "07"],
    ["ISO 15605:2000 Ed 1 (R10)", "ISO 15605:2000 (R10)", "10"],
    ["ISO GUIDE 27:1983 (R10)", "ISO Guide 27:1983 (R10)", "10"],
    ["ISO/IEC GUIDE 23:1982 (R10)", "ISO/IEC Guide 23:1982 (R10)", "10"],
    ["ISO 5815-2:2003 (R08) Ed 1", "ISO 5815-2:2003 (R08)", "08"],
    ["ISO/IEC GUIDE28:2004 (R10)Ed 2", "ISO/IEC Guide 28:2004 (R10)", "10"],
  ];
  for (const [input, rendered, reaffirmed] of rows) {
    assert.equal(impl.parse(input).toHuman(), rendered, input);
    assert.equal(impl.parse(rendered).toHuman(), rendered, `idempotent: ${input}`);
    assert.equal(impl.parse(input).toHash()["reaffirmation_year"], reaffirmed, `reaffirmation: ${input}`);
    assert.equal(impl.parse(rendered).toHash()["reaffirmation_year"], reaffirmed, `reaffirmation on re-parse: ${input}`);
  }
});
