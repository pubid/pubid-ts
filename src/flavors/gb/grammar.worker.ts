//! The gb worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/gb.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (publisher_code/number/
//! part/year — gb.parg edition 2; the mandate rides the publisher_code
//! capture verbatim and the "(all parts)" tail is accepted unbound, the
//! shared delta's input peel carries the mark), so the shared delta in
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
 * Port of grammars/gb.parg — 1:1. publisher_code order is load-bearing:
 * the social-group form, then the confidential GBn series (lowercase n
 * is part of the code), then the general 1-3-letter code. The year
 * separator is ASCII dash or the Chinese typographic em-dash. Root:
 * identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const digits = match("[0-9]").repeat(1, Infinity);

  rule(
    "publisher_code",
    () =>
      // Social-group form: "T/" then uppercase letters/digits.
      (str("T/").then(match("[A-Z0-9]").repeat(1, Infinity))).as("publisher_code")
        // Confidential national series: lowercase "n" is part of the code
        // (PEG: before the uppercase-only branch, no backtracking).
        .or(
          (str("GBn").then(str("/T").or(str("/Z")).maybe())).as("publisher_code"),
        )
        // Standard form: 1-3 letters, optional slash-T-or-Z.
        .or(
          (match("[A-Z]")
            .repeat(1, 3)
            .then(str("/T").or(str("/Z")).maybe()).as("publisher_code")),
        ),
  );
  rule("number", () => digits.as("number"));
  rule("part", () => str(".").then(digits.as("part")));
  rule("year", () => str("-").or(str("—")).then(match("[0-9]").repeat(4, 4).as("year")).maybe());
  rule("all_parts_text", () => space.then(str("("), str("all parts"), str(")")));
  rule("identifier", () =>
    rules["publisher_code"]!
      .then(space)
      .then(rules["number"]!)
      .then(rules["part"]!.maybe())
      .then(rules["year"]!.maybe())
      .then(rules["all_parts_text"]!.maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const gbWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function gbWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(gbWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
