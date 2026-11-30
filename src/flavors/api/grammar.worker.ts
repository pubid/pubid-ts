//! The api worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/api.parg — synchronous, no `node:*` module,
//! no wasm — for the worker entries, where the artifact runtime's
//! node:fs walk (and the lazy wasm init) cannot run. Its captures are
//! the artifact's DECLARED wire (flat: no first/second wrappers, the
//! second identifier's fields under second_* — api.parg edition 2), so
//! the shared delta in implementation.ts reads one shape on both
//! engines, and the codegen differential (pubid-grammar#158's parity
//! scaffold) pins the artifact against the hand mirror on every corpus
//! row.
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
 * Port of lib/pubid/api/parser.rb — 1:1. Root: identifier.
 *
 * Branch order: combined, MPMS, typed, typeless. The second
 * identifier's fields capture under second_* names (second_type /
 * second_number / second_part / second_year / second_part_number) so
 * they never collapse onto the first's — the artifact's binding
 * declaration, mirrored here for the shared delta.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };

  rule("space", () => str(" "));
  rule("dash", () => str("-"));
  rule("slash", () => str("/"));
  rule("colon", () => str(":"));
  rule("dot", () => str("."));
  rule("digit", () => match("[0-9]"));
  rule("digits", () => ref(rules, "digit").repeat(1, Infinity));
  rule("letter", () => match("[A-Z]"));
  rule("letters", () => ref(rules, "letter").repeat(1, Infinity));

  rule("publisher", () => str("API").then(ref(rules, "space")));

  rule("doc_type", () =>
    str("MPMS").or(str("BULL")).or(str("SPEC")).or(str("STD"))
      .or(str("RP")).or(str("TR")).or(str("COS")).or(str("PUBL"))
      .as("type"),
  );

  // The second side's doc type captures under second_type — the
  // artifact's declared wire (api.parg's second_doc_type).
  rule("second_doc_type", () =>
    str("MPMS").or(str("BULL")).or(str("SPEC")).or(str("STD"))
      .or(str("RP")).or(str("TR")).or(str("COS")).or(str("PUBL"))
      .as("second_type"),
  );

  rule("chapter_notation", () =>
    ref(rules, "space").then(str("CH")).then(ref(rules, "space"))
      .then(ref(rules, "digits").as("chapter")),
  );

  rule("number_with_part", () =>
    match("[0-9A-Z]").repeat(1, Infinity).as("number")
      .then(
        (ref(rules, "dash").then((match("[0-9A-Z]").repeat(1, Infinity)).as("part"))).maybe(),
      ),
  );

  // The second side's number/part capture under second_* names
  // (api.parg's second_number_with_part).
  rule("second_number_with_part", () =>
    match("[0-9A-Z]").repeat(1, Infinity).as("second_number")
      .then(
        (ref(rules, "dash").then((match("[0-9A-Z]").repeat(1, Infinity)).as("second_part"))).maybe(),
      ),
  );

  rule("digits_with_letter", () =>
    ref(rules, "digits").then(ref(rules, "letter").maybe()),
  );

  rule("year", () => ref(rules, "digit").repeat(4, 4).as("year"));

  // The second side's year + date separators capture under second_year
  // (api.parg's second_date_dash / second_date_colon).
  rule("second_year", () => ref(rules, "digit").repeat(4, 4).as("second_year"));

  rule("date_dash", () => ref(rules, "dash").then(ref(rules, "year")));
  rule("date_colon", () => ref(rules, "colon").then(ref(rules, "year")));
  rule("second_date_dash", () => ref(rules, "dash").then(ref(rules, "second_year")));
  rule("second_date_colon", () => ref(rules, "colon").then(ref(rules, "second_year")));

  rule("reaffirmation", () =>
    ref(rules, "space").then(str("(R")).then(ref(rules, "year")).then(str(")")),
  );

  rule("part_notation", () =>
    str(", Part ").then(ref(rules, "digits").as("part_number")),
  );

  // The second side's ", Part N" captures under second_part_number
  // (api.parg's second_part_notation).
  rule("second_part_notation", () =>
    str(", Part ").then(ref(rules, "digits").as("second_part_number")),
  );

  rule("edition_notation", () =>
    str(", ")
      .then(ref(rules, "digits").as("edition_number"))
      .then(str("st").or(str("nd")).or(str("rd")).or(str("th")))
      .then(str(" edition")),
  );

  rule("mpms_identifier", () =>
    ref(rules, "publisher")
      .then(str("MPMS").as("type"))
      .then(ref(rules, "chapter_notation"))
      .then((ref(rules, "dot").then(ref(rules, "digits_with_letter").as("section"))).maybe())
      .then((ref(rules, "dot").then(ref(rules, "digits_with_letter").as("subsection"))).maybe())
      .then(ref(rules, "date_dash").or(ref(rules, "date_colon")).maybe()),
  );

  const docTail = () =>
    ref(rules, "number_with_part")
      .then(ref(rules, "part_notation").maybe())
      .then(ref(rules, "date_dash").or(ref(rules, "date_colon")).maybe());

  rule("typed_identifier", () =>
    ref(rules, "publisher")
      .then(ref(rules, "doc_type"))
      .then(ref(rules, "space"))
      .then(docTail())
      .then(ref(rules, "reaffirmation").maybe()),
  );

  rule("typeless_identifier", () =>
    ref(rules, "publisher")
      .then(docTail())
      .then(ref(rules, "reaffirmation").maybe()),
  );

  rule("second_identifier", () =>
    ref(rules, "second_doc_type")
      .then(ref(rules, "space"))
      .then(
        ref(rules, "second_number_with_part")
          .then(ref(rules, "second_part_notation").maybe())
          .then(ref(rules, "second_date_dash").or(ref(rules, "second_date_colon")).maybe()),
      ),
  );

  rule("combined_identifier", () =>
    ref(rules, "mpms_identifier")
      .or(ref(rules, "typed_identifier"))
      .or(ref(rules, "typeless_identifier"))
      .then(ref(rules, "slash"))
      .then(ref(rules, "second_identifier"))
      .then(ref(rules, "edition_notation").maybe()),
  );

  rule("identifier", () =>
    ref(rules, "combined_identifier")
      .or(ref(rules, "mpms_identifier"))
      .or(ref(rules, "typed_identifier"))
      .or(ref(rules, "typeless_identifier")),
  );

  return rules;
}

export const apiWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function apiWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(apiWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
