//! The tgpp worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/tgpp.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire (type / number / suffix / parts as the
//! [{part}] repeat / release / version — tgpp.parg edition 2), so the
//! shared delta in implementation.ts reads one shape on both engines,
//! and the codegen differential (pubid-grammar#158's parity scaffold)
//! pins the artifact against the hand mirror on every corpus row.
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
 * Port of lib/pubid/tgpp/parser.rb — 1:1. Root: identifier. The
 * release excludes "/" and ":" (the artifact's release_char class);
 * the mistyped-version guard (!version…!any) is ported literally.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const digits = match("[0-9]").repeat(1, Infinity);
  const space = str(" ");
  const any = match("[\\s\\S]");

  rule("publisher_prefix", () => str("3GPP").then(space));
  rule("type", () => str("TR").or(str("TS")).as("type"));
  rule("number_core", () => digits.then(str("."), digits).as("number"));
  rule("suffix", () => match("[A-Za-z]").repeat(1, Infinity).as("suffix"));
  rule("part", () => str("-").then(digits.as("part")));
  rule("parts", () => rules["part"]!.repeat(0, Infinity).as("parts"));
  rule("version_core", () => digits.then(str("."), digits, str("."), digits));
  rule(
    "release",
    () =>
      rules["version_core"]!
        .then(any.absent())
        .absent()
        .then(match("[^/:]").repeat(1, Infinity).as("release")),
  );
  rule("version", () => rules["version_core"]!.as("version"));
  rule(
    "identifier",
    () =>
      rules["publisher_prefix"]!
        .maybe()
        .then(rules["type"]!, space, rules["number_core"]!)
        .then(rules["suffix"]!.maybe())
        .then(rules["parts"]!)
        .then(str(":").then(rules["release"]!).maybe())
        .then(str("/").then(rules["version"]!).maybe()),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const tgppWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function tgppWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(tgppWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
