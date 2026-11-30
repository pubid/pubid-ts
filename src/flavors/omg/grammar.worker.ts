//! The omg worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/omg.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire (acronym / version / part — omg.parg
//! edition 2), so the shared delta in implementation.ts reads one shape
//! on both engines, and the codegen differential (pubid-grammar#158's
//! parity scaffold) pins the artifact against the hand mirror on every
//! corpus row.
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
 * Port of lib/pubid/omg/parser.rb — 1:1. Root: identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const acronymChar = match("[A-Za-z0-9+]");
  const wordBoundary = match("[A-Za-z0-9]").absent();
  const beta = str(" beta").then(
    wordBoundary,
    space.then(match("[0-9]").repeat(1, Infinity), wordBoundary).maybe(),
  );
  const partSeparator = space.or(str("/"));

  rule("acronym", () =>
    match("[A-Za-z]")
      .then(
        acronymChar.repeat(0, Infinity),
        match("[-/]")
          .then(acronymChar.repeat(1, Infinity))
          .repeat(0, Infinity),
      )
      .as("acronym"),
  );
  rule("version", () =>
    match("[0-9]")
      .repeat(1, Infinity)
      .then(
        str(".").then(match("[0-9]").repeat(1, Infinity)).repeat(0, Infinity),
        beta.maybe(),
      )
      .as("version"),
  );
  rule("part", () => match("[A-Za-z0-9]").repeat(1, Infinity).as("part"));
  rule("identifier", () =>
    str("OMG").then(
      space,
      rules["acronym"]!,
      space
        .then(rules["version"]!, partSeparator.then(rules["part"]!).maybe())
        .or(space.then(rules["part"]!))
        .maybe(),
    ),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const omgWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function omgWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(omgWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
