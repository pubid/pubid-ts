//! The easc worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/easc.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (series/variant/number/
//! year — easc.parg edition 2), so the shared delta in implementation.ts
//! reads one shape on both engines, and the codegen differential
//! (pubid-grammar#158's parity scaffold) pins the artifact against the
//! hand mirror on every corpus row.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up). Until then the differential gate keeps the two engines
//! locked.

import { Grammar, P, match, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

/**
 * Port of grammars/easc.parg — 1:1. EASC identifiers in Cyrillic and
 * Latin forms: ПМГ/РМГ (PMG/RMG) [В|V] NNN[.N]-YYYY with dash, em-dash
 * or en-dash year separators. Root: identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const digits = match("[0-9]").repeat(1, Infinity);

  rule(
    "year_sep",
    () =>
      space
        .maybe()
        .then(str("-").or(str("—")).or(str("–")))
        .then(space.maybe()),
  );
  rule(
    "series_word",
    () =>
      str("ПМГ")
        .or(str("РМГ"))
        .or(str("PMG"))
        .or(str("RMG"))
        .as("series")
        .then(space),
  );
  rule("variant_word", () => str("В").or(str("V")).as("variant").then(space));
  rule("number", () =>
    digits.then(str(".").then(digits).repeat(0, Infinity)).as("number"),
  );
  rule("year", () =>
    match("[0-9]").repeat(4, 4).or(match("[0-9]").repeat(2, 2)).as("year"),
  );
  rule("identifier", () =>
    rules["series_word"]!
      .then(rules["variant_word"]!.maybe())
      .then(rules["number"]!)
      .then(rules["year_sep"]!.then(rules["year"]!).maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const eascWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function eascWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(eascWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
