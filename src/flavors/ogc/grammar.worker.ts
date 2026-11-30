//! The ogc worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/ogc.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (revision/year/number —
//! ogc.parg edition 2), so the shared delta in implementation.ts reads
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
 * Port of grammars/ogc.parg — 1:1. "<yy>-<nnn>[<revision>]" with an
 * optional lenient "OGC " prefix (\s = %x09-0D / %x20). Root:
 * identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = match("[\\s]").repeat(1, Infinity);
  const digits = match("[0-9]").repeat(1, Infinity);
  const revision = match("[A-Za-z0-9]").repeat(1, Infinity).as("revision");

  rule("publisher", () => str("OGC").then(space).maybe());
  rule("identifier", () =>
    rules["publisher"]!
      .then(digits.as("year"), str("-"), digits.as("number"))
      .then(revision.maybe())
      .then(space.maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const ogcWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function ogcWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(ogcWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
