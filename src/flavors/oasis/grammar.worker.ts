//! The oasis worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/oasis.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (the single `original`
//! capture — oasis.parg), so the shared delta in implementation.ts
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
 * Port of grammars/oasis.parg — 1:1. Root: identifier. The grammar
 * strips the "OASIS " prefix and captures the rest of the line
 * verbatim.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  rule("prefix", () => str("OASIS").then(str(" ")));
  rule("slug", () => match("[\\s\\S]").repeat(1, Infinity).as("original"));
  rule("identifier", () => rules["prefix"]!.then(rules["slug"]!));
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const oasisWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function oasisWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(oasisWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
