import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PendingRegistry } from "../src/conformance/pending.js";

function registryOf(yaml: string): PendingRegistry {
  const path = join(mkdtempSync(join(tmpdir(), "pending-")), "pending.yaml");
  writeFileSync(path, yaml);
  return PendingRegistry.load(path);
}

test("a pending entry names one case id exactly", () => {
  const registry = registryOf('"bsi.addendum_document.0097":\n  reason: r\n  ref: x\n');
  assert.equal(registry.has("bsi.addendum_document.0097"), true);
  assert.equal(registry.has("bsi.addendum_document.0098"), false);
});

test("a pending entry matches case ids as a Ruby File.fnmatch pattern", () => {
  const registry = registryOf('"bsi.addendum_document.*":\n  reason: r\n  ref: x\n"iso.part_?":\n  reason: r\n  ref: x\n');
  assert.equal(registry.has("bsi.addendum_document.0097"), true);
  assert.equal(registry.has("bsi.addendum_document.0710"), true);
  assert.equal(registry.has("bsi.supplement_document.0001"), false);
  assert.equal(registry.has("bsiXaddendum_document.0097"), false);
  assert.equal(registry.has("iso.part_1"), true);
  assert.equal(registry.has("iso.part_12"), false);
});

test("a pending pattern matches the regular-expression characters of a case id literally", () => {
  const registry = registryOf('"x.a+b(c)[d]$.*":\n  reason: r\n  ref: x\n');
  assert.equal(registry.has("x.a+b(c)[d]$.0001"), true);
  assert.equal(registry.has("x.aab(c)[d]$.0001"), false);
});

test("a pending entry without reason or ref is refused", () => {
  assert.throws(() => registryOf('"bsi.*":\n  reason: r\n'), /needs reason \+ ref/);
});
