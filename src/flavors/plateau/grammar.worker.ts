//! The plateau worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/plateau.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (type/number/annex/
//! edition/volume/base/annex_letter — plateau.parg edition 2 with the
//! volume face taken from the pubid gem's hand-off
//! pubid__pubid-grammar__plateau-handbook-volume), so the shared delta
//! in implementation.ts reads one shape on both engines, and the
//! codegen differential (pubid-grammar#158's parity scaffold) pins the
//! artifact against the hand mirror on every corpus row.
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
 * Port of grammars/plateau.parg — 1:1. PLATEAU Handbook/Technical
 * Report #NN[-annex][ 第X.Y版 [volume]], plus Annex supplements. The
 * MLIT volume label rides the edition: 本編 or 本編＋付録, separated
 * by an ASCII or full-width (U+3000) space, with ＋ or ASCII +. Root:
 * identifier.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const digits = match("[\\x30-\\x39]").repeat(1, Infinity);

  rule("doc_type", () => str("Handbook").or(str("Technical Report")).as("type"));
  rule("number", () => str("#").then(digits.as("number")));
  rule("annex", () =>
    str("-").or(str("_")).then(digits.as("annex")),
  );
  rule("edition_part", () =>
    str("第").then(
      digits.then(str("."), digits).as("edition"),
      str("版"),
    ),
  );
  rule("edition_latin", () => digits.then(str("."), digits).as("edition"));
  rule("edition", () => space.then(rules["edition_part"]!.or(rules["edition_latin"]!)));
  // MLIT's volume label after the edition: 本編 (main volume) or 本編＋付録
  // (main volume with appendix). ASCII or full-width (U+3000) space; ASCII
  // "+" or full-width "＋" (U+FF0B), which the builder normalizes to "＋".
  rule("volume_sep", () => str(" ").or(str("　")));
  rule("volume", () =>
    rules["volume_sep"]!.then(
      str("本編").then(str("＋").or(str("+")).then(str("付録")).maybe()).as("volume"),
    ),
  );
  rule("annex_letter", () => match("[\\x41-\\x5a]").as("annex_letter"));
  rule("annex_supplement", () =>
    space.then(str("Annex")).then(space, rules["annex_letter"]!),
  );
  rule("handbook", () =>
    str("PLATEAU")
      .then(space, rules["doc_type"]!, space, rules["number"]!)
      .then(rules["annex"]!.maybe())
      .then(rules["edition"]!.then(rules["volume"]!.maybe()).maybe()),
  );
  rule("technical_report", () =>
    str("PLATEAU")
      .then(space, rules["doc_type"]!, space, rules["number"]!)
      .then(rules["annex"]!.maybe()),
  );
  rule("annex_identifier", () =>
    rules["handbook"]!
      .or(rules["technical_report"]!)
      .as("base")
      .then(rules["annex_supplement"]!),
  );
  rule("identifier", () =>
    rules["annex_identifier"]!.or(rules["handbook"]!, rules["technical_report"]!),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const plateauWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function plateauWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(plateauWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
