//! The oiml worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! transcription of grammars/oiml.parg (edition 2) — synchronous, no
//! `node:*` module, no wasm — for the worker entries, where the
//! artifact runtime's node:fs walk (and the lazy wasm init) cannot run.
//! Its captures are the artifact's DECLARED wire (the binding paths:
//! doc_number/supplement_number ride `number`, doc_year/supplement_year
//! ride `year`, the edition-format words ride `edition_format` — the
//! same flatten parseAndBind applies engine-side), so the shared delta
//! in implementation.ts reads one shape on both engines, and the codegen
//! differential (pubid-grammar#164's parity scaffold) pins this engine
//! against the artifact on every corpus row.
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
 * Wire-faithful transcription of grammars/oiml.parg: the base document,
 * the drafts, the amendments (full/short/+/trailing), the annexes
 * (word and letter), the bulletins and the OIML-CS certification
 * system. The capture names are the artifact's declared binding paths
 * (the flat layer is global by capture name, so the base's nested
 * `number` is a different capture from the top-level spellings —
 * inside the nested `base`/`base_code` subtrees the plain names ride).
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };

  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const letter = match("[A-Za-z]");
  const upper = match("[A-Z]");
  const lower = match("[a-z]");
  const space = str(" ");
  const dash = str("-");
  const colon = str(":");
  const slash = str("/");
  const lparen = str("(");
  const rparen = str(")");
  const plus = str("+");
  const yearDigits = str("19").or(str("20")).then(digit.repeat(2, 2), digit.absent());

  rule("publisher", () => str("OIML").as("publisher").then(space));
  rule("doc_type", () => match("[BDEGRSV]").as("type").then(space));

  rule("bulletin_date", () =>
    space
      .then(yearDigits.as("year"))
      .then(dash.then(digits.repeat(2, 2).as("issue")).maybe())
      .then(dash.then(digits.repeat(2, 2).as("sequence")).maybe()),
  );
  rule("roman", () => match("[IVXLCDM]").repeat(1, Infinity).as("volume_roman"));
  rule("bulletin_citation", () =>
    space
      .then(ref(rules, "roman"))
      .then(lparen)
      .then(digits.as("issue_arabic"))
      .then(rparen)
      .then(space)
      .then(digit.repeat(8, 8).as("article_id")),
  );
  rule("bulletin_identifier", () =>
    str("OIML").as("publisher")
      .then(space)
      .then(str("Bulletin").as("type"))
      .then(ref(rules, "bulletin_citation").or(ref(rules, "bulletin_date")).maybe())
      .then(ref(rules, "language_portion").maybe()),
  );

  rule("number_only", () => digits.as("number"));
  rule("part_number", () => dash.then(digits.then(slash.then(dash, digits).repeat(0)).as("part")));
  rule("subpart_number", () => dash.then(digits.as("subpart")));
  rule("named_suffix_gum", () =>
    dash.then(
      str("GUM").then(space, digits)
        .or(letter.repeat(1).then(str("_").maybe(), digits).repeat(0))
        .as("code_suffix"),
    ),
  );
  rule("named_suffix_brochure", () =>
    space.as("space_suffix").then(str("Brochure").as("code_suffix")),
  );
  rule("named_suffix", () =>
    ref(rules, "named_suffix_gum").or(ref(rules, "named_suffix_brochure")),
  );
  rule("full_number_seq", () =>
    ref(rules, "number_only")
      .then(ref(rules, "part_number"))
      .then(ref(rules, "subpart_number"))
      .then(ref(rules, "named_suffix").maybe()),
  );
  rule("full_number_part", () =>
    ref(rules, "number_only")
      .then(ref(rules, "part_number"))
      .then(ref(rules, "named_suffix").maybe()),
  );
  rule("full_number_bare", () =>
    ref(rules, "number_only").then(ref(rules, "named_suffix").maybe()),
  );
  rule("full_number", () =>
    ref(rules, "full_number_seq")
      .or(ref(rules, "full_number_part"))
      .or(ref(rules, "full_number_bare")),
  );

  rule("full_number_plain_seq", () =>
    digits.as("number")
      .then(ref(rules, "part_number"))
      .then(ref(rules, "subpart_number"))
      .then(ref(rules, "named_suffix").maybe()),
  );
  rule("full_number_plain_part", () =>
    digits.as("number")
      .then(ref(rules, "part_number"))
      .then(ref(rules, "named_suffix").maybe()),
  );
  rule("full_number_plain_bare", () =>
    digits.as("number").then(ref(rules, "named_suffix").maybe()),
  );
  rule("full_number_plain", () =>
    ref(rules, "full_number_plain_seq")
      .or(ref(rules, "full_number_plain_part"))
      .or(ref(rules, "full_number_plain_bare")),
  );

  rule("edition_number", () =>
    str("6th").or(str("5th")).or(str("4th")).or(str("3rd"))
      .or(str("2nd")).or(str("1st"))
      .or(digits.then(str("th").or(str("nd")).or(str("rd")).or(str("st"))))
      .as("edition"),
  );
  rule("edition_text", () => str("Edition").or(str("edition")));

  // The edition portion binds flat: the "Edition" word rides
  // edition_format, the ordinal and the year are sibling captures —
  // the declared wire (the builder re-reads year/edition flat).
  const editionPortion = (formatKey: string, yearKey: string): P =>
    str(", ").or(space)
      .then(ref(rules, "edition_number").maybe())
      .then(space.maybe())
      .then(ref(rules, "edition_text").as(formatKey))
      .then(space.maybe())
      .then(yearDigits.as(yearKey));
  rule("edition_portion", () => editionPortion("edition_format", "year"));
  rule("edition_portion_plain", () => editionPortion("edition_format", "year"));
  const dateRule = (yearKey: string, portionKey: string): P =>
    ref(rules, portionKey)
      .or(space.maybe().then(colon, space.maybe(), yearDigits.as(yearKey)))
      .or(space.maybe().then(lparen, yearDigits.as(yearKey), rparen));
  rule("date", () => dateRule("year", "edition_portion"));
  rule("date_plain", () => dateRule("year", "edition_portion_plain"));

  rule("stage_iteration", () =>
    digits.then(str("."), digits).or(digits).as("iteration"),
  );
  rule("stage_abbr", () => str("WD").or(str("CD")).as("stage"));
  rule("draft_stage", () => space.then(ref(rules, "stage_iteration").maybe(), ref(rules, "stage_abbr")));

  rule("lang_single", () => match("[EFRXDSCAU]"));
  rule("lang_multi_oiml", () => str("PO").or(str("PT")).or(str("PE")).or(str("SR")));
  rule("language_code", () =>
    ref(rules, "lang_single").then(slash, ref(rules, "lang_single"))
      .or(ref(rules, "lang_multi_oiml"))
      .or(upper.then(lower.repeat(2, 2)))
      .or(ref(rules, "lang_single"))
      .or(lower.repeat(2, 2))
      .as("language"),
  );
  rule("language_with_space", () =>
    space.as("space_before_lang").then(lparen, ref(rules, "language_code"), rparen),
  );
  rule("language_without_space", () =>
    lparen.then(ref(rules, "language_code"), rparen),
  );
  rule("language_portion", () =>
    ref(rules, "language_with_space").or(ref(rules, "language_without_space")),
  );

  rule("amendment_identifier", () =>
    str("Amendment")
      .then(space, lparen, yearDigits.as("year"), rparen)
      .then(str(" "), str("to"), str(" "))
      .then(ref(rules, "base_without_language").as("base"))
      .then(ref(rules, "language_portion").maybe()),
  );
  rule("amendment_short", () =>
    ref(rules, "publisher")
      .then(ref(rules, "doc_type"))
      .then(ref(rules, "full_number").as("base_code"))
      .then(space)
      .then(str("Amendment").as("amd_marker"))
      .then(
        space.then(ref(rules, "edition_text").as("edition_format"), space.maybe(), yearDigits.as("year"))
          .or(colon.then(space.maybe(), yearDigits.as("year"))),
      )
      .then(ref(rules, "language_portion").maybe()),
  );
  rule("trailing_supplement_identifier", () =>
    ref(rules, "base_without_language").as("base")
      .then(space, str("Amendment").or(str("Errata")).as("trailing_marker"))
      .then(space.then(digits.as("number")).maybe())
      .then(ref(rules, "language_portion").maybe()),
  );
  rule("plus_supplement_identifier", () =>
    ref(rules, "base_without_language").as("base")
      .then(plus, str("Amendment").or(str("Errata")).as("plus_marker"))
      .then(colon.then(yearDigits.as("year")).maybe())
      .then(ref(rules, "language_portion").maybe()),
  );
  rule("annex_identifier", () =>
    ref(rules, "base_without_language").as("base")
      .then(space, str("Annexes").as("annex_marker"))
      .then(
        space.then(ref(rules, "edition_text").as("edition_format"), space, yearDigits.as("year"))
          .or(colon.then(yearDigits.as("year")))
          .maybe(),
      )
      .then(ref(rules, "language_portion").maybe()),
  );
  rule("annex_letter_value", () =>
    upper.then(dash.then(upper).maybe()).as("annex_letter"),
  );
  rule("annex_letter_identifier", () =>
    ref(rules, "base_without_language").as("base")
      .then(space, str("Annex"), space, ref(rules, "annex_letter_value"))
      .then(
        space.then(ref(rules, "edition_text"), space, yearDigits.as("year"))
          .or(colon.then(yearDigits.as("year")))
          .maybe(),
      )
      .then(ref(rules, "language_portion").maybe()),
  );
  rule("base_without_language", () =>
    ref(rules, "publisher")
      .then(ref(rules, "doc_type"))
      .then(ref(rules, "full_number"))
      .then(ref(rules, "date").maybe())
      .then(ref(rules, "draft_stage").maybe()),
  );
  rule("base", () =>
    ref(rules, "publisher")
      .then(ref(rules, "doc_type"))
      .then(ref(rules, "full_number_plain"))
      .then(ref(rules, "date_plain").maybe())
      .then(ref(rules, "draft_stage").maybe())
      .then(ref(rules, "language_portion").maybe()),
  );

  rule("cs_identifier", () =>
    str("OIML").as("publisher")
      .then(dash.or(space))
      .then(str("CS").as("cs_series"))
      .then(space)
      .then(str("PD").or(str("OD")).or(str("CID")).as("cs_family"))
      .then(dash.or(space).as("cs_separator"))
      .then(digits.as("number"))
      .then(space, str("Edition"), space, digits.as("edition"))
      .then(
        space.then(lparen, str("Amendment"), space, digits.as("cs_amendment"), rparen).maybe(),
      ),
  );

  rule("identifier", () =>
    ref(rules, "amendment_identifier")
      .or(ref(rules, "amendment_short"))
      .or(ref(rules, "annex_letter_identifier"))
      .or(ref(rules, "annex_identifier"))
      .or(ref(rules, "plus_supplement_identifier"))
      .or(ref(rules, "trailing_supplement_identifier"))
      .or(ref(rules, "cs_identifier"))
      .or(ref(rules, "bulletin_identifier"))
      .or(ref(rules, "base")),
  );

  return rules;
}

/** The declared capture → wire-path flatten (the artifact's binding
 * table): the top-level spellings the flat layer renames, nested
 * subtrees recurse untouched. */
const CAPTURE_PATHS: Record<string, string> = {
  doc_number: "number",
  supplement_number: "number",
  doc_year: "year",
  supplement_year: "year",
  doc_edition_format: "edition_format",
  supplement_edition_format: "edition_format",
};

function applyCapturePaths(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(applyCapturePaths);
  if (node !== null && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      const path = CAPTURE_PATHS[key] ?? key;
      out[path] = applyCapturePaths(value);
    }
    return out;
  }
  return node;
}

export const oimlWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function oimlWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return applyCapturePaths(parseGrammar(oimlWorkerGrammar, input)) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
