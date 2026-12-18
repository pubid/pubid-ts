import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarImplementation } from "../src/flavors/index.js";

// The IEC webstore project ids print a doubled copublisher slash
// (relaton-data-iec#18 residual, pubid-grammar #196): read as the
// single-slash joint face.

test("iec: the doubled copublisher slash reads as the joint face", () => {
  const impl = grammarImplementation("iec")!;
  const cases: [string, string][] = [
    ["IEC//IEEE// 63195-2 ED2", "IEC/IEEE 63195-2 ED2"],
    ["IEC//IEEE// 63195-3 ED1", "IEC/IEEE 63195-3 ED1"],
    ["IEC//IEEE// 63195-4 ED1", "IEC/IEEE 63195-4 ED1"],
    ["IEC//IEEE// 63480 ED1", "IEC/IEEE 63480 ED1"],
    ["IEC//IEEE/// PAS 62209-5 ED1", "IEC/IEEE PAS 62209-5 ED1"],
    ["ISO//IEC// 14763-6 ED1", "ISO/IEC 14763-6 ED1"],
    ["ISO//IEC// 30153 ED1", "ISO/IEC 30153 ED1"],
    ["ISO//IEC// 30208 ED1", "ISO/IEC 30208 ED1"],
    ["ISO//IEC// 40173 ED1", "ISO/IEC 40173 ED1"],
  ];
  for (const [input, canonical] of cases) {
    const id = impl.parse(input);
    assert.equal(id.toHuman(), canonical, input);
    assert.deepEqual(impl.parse(canonical).toHash(), id.toHash(), input);
  }
});
