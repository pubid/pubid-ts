//! The w3c worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/w3c.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire ({type?, rest} — w3c.parg edition 2),
//! so the shared delta in implementation.ts reads one shape on both
//! engines, and the codegen differential (pubid-grammar#158's parity
//! scaffold) pins the artifact against the hand mirror on every corpus
//! row.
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
import { TOKEN_KINDS } from "./model.js";

/**
 * Port of lib/pubid/w3c/parser.rb — 1:1. Root: identifier. A leading
 * token is only a type when immediately followed by "-".
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const [first, ...others] = TOKEN_KINDS;
  const typeToken = others.reduce<P>((acc, [token]) => acc.or(str(token)), str(first![0]));

  rule("prefix", () => str("W3C").then(str(" ")));
  rule("type_part", () => typeToken.as("type").then(str("-")));
  rule("rest", () => match("[\\s\\S]").repeat(1, Infinity).as("rest"));
  rule("identifier", () =>
    rules["prefix"]!
      .then(rules["type_part"]!.maybe())
      .then(rules["rest"]!),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const w3cWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function w3cWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(w3cWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
