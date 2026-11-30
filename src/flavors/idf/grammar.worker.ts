//! The idf worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/idf.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire, so the shared delta in
//! implementation.ts reads one shape on both engines.
//!
//! Wire note (the artifact wins, the corpus decides): the supplement's
//! base flattens to base_-prefixed captures (base_number_with_part /
//! base_date / base_stage_iteration / base_type_with_stage) — the .parg
//! binds the wrapped identifier's captures under their base_ paths,
//! unlike the retired hand grammar.ts which nested them under a `base`
//! object.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up).

import { Grammar, P, match, ref, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

/**
 * Port of lib/pubid/idf/parser.rb — 1:1. Root: supplement_identifier |
 * identifier_publisher.
 */

const IS_ABBRS = [
  "PWI", "NP", "NWIP", "AWI", "WD", "CD", "FCD", "DIS", "FPD", "FDIS",
  "PRF", "Fpr", "WDR", "WDA", "WDAR",
];
const RM_ABBRS = [
  "PWI RM", "NP RM", "AWI RM", "WD RM", "CD RM", "PDRM", "DRM", "FDRM",
  "PRF RM", "RM",
];
const SUPPLEMENT_ABBRS = ["AMD", "COR"];

function abbrAlternation(tokens: string[]): P {
  const sorted = [...new Set(tokens)].sort((a, b) => b.length - a.length);
  return sorted.map((t) => str(t)).reduce((a, b) => a.or(b));
}

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const dash = str("-").or(str("‑")).or(str("‐"));
  const word = match("\\w");
  const digit = match("\\d");
  const digits = digit.repeat(1, Infinity);

  rule("prefix_sole_publisher", () => str("IDF").as("publisher"));

  rule("number", () => word.repeat(1, 5));

  rule("date", () =>
    digits
      .then(dash.then(digit.repeat(2, 2)).maybe())
      .then(dash.then(digit.repeat(2, 2)).maybe())
      .as("date"),
  );

  rule("part_and_subpart", () =>
    dash.then(space.maybe())
      .then(word.repeat(0, Infinity))
      .then(dash.then(word.repeat(0, Infinity)).repeat(0, Infinity).maybe()),
  );

  rule("number_with_part", () =>
    ref(rules, "number").then(ref(rules, "part_and_subpart").maybe()).as("number_with_part"),
  );

  rule("all_parts", () => str("(all parts)").as("all_parts"));

  rule("type_with_stage", () =>
    abbrAlternation([...IS_ABBRS, ...RM_ABBRS]).as("type_with_stage")
      .then(digit.as("stage_iteration").then(space).maybe()),
  );

  rule("language", () =>
    str("(")
      .then(
        (
          match("[a-z]").repeat(1, Infinity).then(str(",").maybe())
        ).or(
          match("[EFARDS]").then(str("/").maybe()),
        ).repeat(0, Infinity).as("languages"),
      )
      .then(str(")")),
  );

  rule("stage_iteration", () => str(".").then(digit.as("stage_iteration")));

  rule("second_part", () =>
    ref(rules, "number_with_part")
      .then(ref(rules, "stage_iteration").maybe())
      .then(space.maybe())
      .then(str(":").then(ref(rules, "date")).maybe()),
  );

  rule("third_part", () =>
    space.maybe().then(ref(rules, "language").maybe()).then(ref(rules, "all_parts").maybe()),
  );

  rule("identifier_publisher_no_third", () =>
    ref(rules, "prefix_sole_publisher")
      .then(space.maybe())
      .then(str("/").maybe())
      .then(ref(rules, "type_with_stage").maybe())
      .then(space.maybe())
      .then(ref(rules, "second_part")),
  );

  rule("identifier_publisher", () =>
    ref(rules, "identifier_publisher_no_third").then(ref(rules, "third_part")),
  );

  rule("supplement_type_with_stage", () =>
    abbrAlternation(SUPPLEMENT_ABBRS).as("type_with_stage"),
  );

  // The supplement's wrapped identifier binds under the artifact's
  // base_-prefixed wire (base_number_with_part / base_date /
  // base_stage_iteration / base_type_with_stage) — no nested `base`
  // object.
  rule("base_number_with_part", () =>
    ref(rules, "number").then(ref(rules, "part_and_subpart").maybe()).as("base_number_with_part"),
  );

  rule("base_stage_iteration", () => str(".").then(digit.as("base_stage_iteration")));

  rule("base_date", () =>
    digits
      .then(dash.then(digit.repeat(2, 2)).maybe())
      .then(dash.then(digit.repeat(2, 2)).maybe())
      .as("base_date"),
  );

  rule("base_type_with_stage", () =>
    abbrAlternation([...IS_ABBRS, ...RM_ABBRS]).as("base_type_with_stage")
      .then(digit.as("base_stage_iteration").then(space).maybe()),
  );

  rule("base_second_part", () =>
    ref(rules, "base_number_with_part")
      .then(ref(rules, "base_stage_iteration").maybe())
      .then(space.maybe())
      .then(str(":").then(ref(rules, "base_date")).maybe()),
  );

  rule("supplement_identifier_no_third", () =>
    ref(rules, "prefix_sole_publisher")
      .then(space.maybe())
      .then(str("/").maybe())
      .then(ref(rules, "base_type_with_stage").maybe())
      .then(space.maybe())
      .then(ref(rules, "base_second_part"))
      .then(space.maybe().then(str("/")).then(space.maybe()))
      .then(ref(rules, "supplement_type_with_stage"))
      .then(space.maybe())
      .then(ref(rules, "second_part")),
  );

  rule("supplement_identifier", () =>
    ref(rules, "supplement_identifier_no_third").then(ref(rules, "third_part")),
  );

  rule("identifier", () =>
    ref(rules, "supplement_identifier").or(ref(rules, "identifier_publisher")),
  );

  return rules;
}

export const idfWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function idfWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(idfWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
