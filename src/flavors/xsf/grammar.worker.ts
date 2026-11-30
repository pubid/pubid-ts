//! The xsf worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/xsf.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire (the single `number` capture — xsf.parg),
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

/**
 * Port of grammars/xsf.parg — 1:1. Root: identifier. XEP numbers, plus
 * the two named documents ("XEP README", "XEP xxxx") kept verbatim (the
 * editor README and the xep-xxxx template reach pubid as real primary
 * docids).
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const specialNumber = str("README").or(str("xxxx"));
  rule("special_number", () => specialNumber);
  const digits = match("[0-9]").repeat(1, Infinity);
  rule("digits", () => digits);
  rule("identifier", () =>
    str("XEP").then(str(" "), digits.or(specialNumber).as("number")),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const xsfWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function xsfWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(xsfWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
