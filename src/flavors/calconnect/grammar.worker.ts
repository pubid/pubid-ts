//! The calconnect worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/calconnect.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (series/number/year/month/
//! day — calconnect.parg edition 2), so the shared delta in
//! implementation.ts reads one shape on both engines, and the codegen
//! differential (pubid-grammar#158's parity scaffold) pins the artifact
//! against the hand mirror on every corpus row.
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
 * Port of grammars/calconnect.parg — 1:1. "CC[/<series>] <number>
 * [.<sub>|-<sub>][:<date>]". Root: identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const letter = match("[\\x41-\\x5a]").or(match("[\\x61-\\x7a]"));
  const digit = match("[\\x30-\\x39]");
  const series = letter.repeat(1, Infinity).as("series");

  rule("series", () => series);
  rule("number", () =>
    digit.repeat(1, Infinity)
      .then(str(".").or(str("-")).then(digit.repeat(1, Infinity)).maybe())
      .as("number"),
  );
  rule("date", () =>
    digit.repeat(1, Infinity).as("year").then(
      str("-")
        .then(digit.repeat(1, Infinity).as("month"), str("-"), digit.repeat(1, Infinity).as("day"))
        .maybe(),
    ),
  );
  rule("identifier", () =>
    str("CC")
      .then(str("/").then(rules["series"]!).maybe())
      .then(str(" "), rules["number"]!)
      .then(str(":").then(rules["date"]!).maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const calconnectWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function calconnectWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(calconnectWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
