//! The ecma worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/ecma.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (tr_number/mem_number/
//! number/part/edition/volume — ecma.parg edition 2), so the shared
//! delta in implementation.ts reads one shape on both engines, and the
//! codegen differential (pubid-grammar#158's parity scaffold) pins the
//! artifact against the hand mirror on every corpus row.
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
 * Port of grammars/ecma.parg — 1:1. ECMA-NNN[-part], ECMA TR/NNN,
 * ECMA MEM/NNN, each with optional " edX[.Y]" and " volN". The TR/MEM
 * vs standard alternation relies on the disjoint first character after
 * the prefix (T/M are not digits), as in the source. Root: identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const digits = match("[0-9]").repeat(1, Infinity);

  rule("prefix", () => str("ECMA"));
  rule("tr", () => str(" TR/").then(digits.as("tr_number")));
  rule("mem", () => str(" MEM/").then(digits.as("mem_number")));
  rule("standard_separator", () => str("-").or(str(" ")));
  rule(
    "standard",
    () =>
      rules["standard_separator"]!
        .then(digits.as("number"))
        .then(str("-").then(digits.as("part")).maybe()),
  );
  rule(
    "edition",
    () =>
      str(" ed")
        .then(
          digits.then(str(".").then(digits).repeat(0, Infinity)).as("edition"),
        ),
  );
  rule("volume", () => str(" vol").then(digits.as("volume")));
  rule(
    "identifier",
    () =>
      rules["prefix"]!
        .then(rules["tr"]!.or(rules["mem"]!, rules["standard"]!))
        .then(rules["edition"]!.maybe())
        .then(rules["volume"]!.maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const ecmaWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function ecmaWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(ecmaWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
