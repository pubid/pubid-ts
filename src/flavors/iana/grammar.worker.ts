//! The iana worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/iana.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (registry/sub_registry —
//! iana.parg edition 2), so the shared delta in implementation.ts reads
//! one shape on both engines, and the codegen differential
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
 * Port of grammars/iana.parg — 1:1. "IANA <slug>[/<sub-slug>]", the
 * optional prefix consumed and discarded. Root: identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const slug = match("[a-zA-Z0-9._\\-]").repeat(1, Infinity);
  rule("slug", () => slug);
  rule("iana_prefix", () => str("IANA").then(str(" ")).maybe());
  rule("identifier", () =>
    rules["iana_prefix"]!
      .then(slug.as("registry"), str("/").then(slug.as("sub_registry")).maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const ianaWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function ianaWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(ianaWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
