import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";

// ul — the UL flavor (pubid#930): the bare UL designation, the dash-joined
// parts, the colon and dash dates, the glued product-URL spelling, and the UL
// Canada mark the BSI storefront resells its Canadian standards under. The
// ANSI/UL joint designations stay on the ansi flavor. The pubid-testsuite
// corpus for this flavor does not exist yet — it is generated against a
// released gem — so this file pins the observed faces.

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
