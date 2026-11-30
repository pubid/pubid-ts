//! The gost worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/gost.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (gost_word / scope_r /
//! prefix_text / raw / adopted_raw / adopted_reference_raw, all
//! verbatim strings), so the shared delta in implementation.ts reads
//! one shape on both engines, and the codegen differential
//! (pubid-grammar#158's parity scaffold) pins the artifact against the
//! hand mirror on every corpus row.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up). Until then the differential gate keeps the two engines
//! locked.

import { Grammar, P, match, ref, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

/**
 * Port of lib/pubid/gost/parser.rb — 1:1. Root: identifier.
 *
 * Captures: gost_word, scope_r (R/Р), prefix_text (copublisher/subtype
 * as a raw string, split by the builder), raw (number+year digit runs),
 * adopted_raw (the foreign id after "/"), adopted_reference_raw (the
 * parenthesized harmonization list).
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");

  rule("gost_word", () =>
    str("GOST").or(str("ГОСТ")).as("gost_word").then(space),
  );

  rule("scope_r", () =>
    match("R").or(match("Р")).as("scope_r").then(space),
  );

  rule("prefix_text", () =>
    match("[A-ZА-Яa-zа-я/]")
      .repeat(1, Infinity)
      .then(
        space.then(match("[A-ZА-Яa-zа-я/]").repeat(1, Infinity)).repeat(0, Infinity),
      )
      .as("prefix_text")
      .then(space),
  );

  rule("digits", () => match("[0-9]").repeat(1, Infinity));

  // The .parg's raw_body: one separator alternation (dot, dash, em dash,
  // en dash), each with an optional following space — not the hand
  // grammar's dot-or-dash split, which denied the spaced dot form.
  rule("raw_sep", () =>
    str(".").or(str("-")).or(str("—")).or(str("–")).then(space.maybe()),
  );

  rule("raw_body", () =>
    ref(rules, "digits")
      .then(ref(rules, "raw_sep").then(ref(rules, "digits")).repeat(0, Infinity))
      .as("raw"),
  );

  // The .parg's adopted_part: any char but a newline after the slash.
  rule("adopted_part", () =>
    space.maybe().then(str("/")).then(match("[^\n]").repeat(1, Infinity).as("adopted_raw")),
  );

  rule("adopted_reference_part", () =>
    space
      .maybe()
      .then(str("("))
      .then(match("[^)]").repeat(1, Infinity).as("adopted_reference_raw"))
      .then(str(")")),
  );

  rule("identifier", () =>
    ref(rules, "gost_word")
      .then(ref(rules, "scope_r").maybe())
      .then(ref(rules, "prefix_text").maybe())
      .then(ref(rules, "raw_body"))
      .then(ref(rules, "adopted_part").maybe())
      .then(ref(rules, "adopted_reference_part").maybe()),
  );

  return rules;
}

export const gostWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function gostWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(gostWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
