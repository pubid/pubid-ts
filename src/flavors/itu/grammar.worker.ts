//! The itu worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! transcription of grammars/itu.parg (edition 2) — synchronous, no
//! `node:*` module, no wasm — for the worker entries, where the
//! artifact runtime's node:fs walk (and the lazy wasm init) cannot run.
//! Its captures are the artifact's DECLARED wire (the family walks the
//! builder reads — base/annex_to/combined bind raw, part arrays through
//! parts[].part, the presence markers keep their captured tokens), so
//! the shared delta in implementation.ts reads one shape on both
//! engines, and the codegen differential (pubid-grammar#164's parity
//! scaffold) pins this engine against the artifact on every corpus row.
//!
//! Retirement: this file dies when a worker entry can register the
//! artifact runtime (the #232 bundled-artifact pattern is async — wasm
//! init — while the parse API is sync; the gap is a parsanol-ts
//! follow-up). Until then the differential gate keeps the two engines
//! locked.
//!
//! Edition-2 deviations honored here as in the .parg: every leaf
//! capture body is spelled at its site (a ref chain inside a capture
//! breaks the span lowering), the combined-designation tail repeats the
//! code-suffix shapes under d_* capture names (a capture name at two
//! structural depths pairs into ONE top-level bound key), and the inner
//! `designation` capture stays unbound (it rides inside the raw
//! `combined` array).

import { Grammar, P, match, ref, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };

  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const upper = match("[A-Z]");
  const uppers = upper.repeat(1, 3);
  const space = str(" ");
  const dash = str("-");
  const dot = str(".");
  const yyyymmYear = str("19").or(str("20")).then(digit.repeat(2, 2));
  const yyyymmMonth = str("0").then(match("[1-9]")).or(str("1").then(match("[0-2]")));
  const yyyymmShape = yyyymmYear.then(yyyymmMonth, digit.absent());

  rule("itu_prefix", () =>
    str("Recommendation ").then(str("ITU"), dash.or(space))
      .or(str("ITU").then(dash.or(space))),
  );
  rule("sector", () => str("R").or(str("T")).or(str("D")).as("sector"));
  rule("series", () => str("SG").then(digits).or(uppers).as("series"));
  rule("series_group", () => upper.then(digits.maybe(), dash, digits).as("series"));
  rule("series_word", () => space.then(str("series")).as("series_word"));
  rule("number", () => digits.as("number"));
  rule("subseries", () => dot.then(digits).as("subseries"));
  rule("series_suffix_word", () => str("bis").or(str("ter")).or(str("quater")).or(str("quarter")));
  rule("series_suffix", () => ref(rules, "series_suffix_word").as("series_suffix"));
  rule("series_suffix_spaced", () =>
    space.as("series_suffix_spaced").then(ref(rules, "series_suffix_word").as("series_suffix")),
  );
  rule("qualifier_letter", () =>
    match("[A-R]").or(match("[a-r]"))
      .as("qualifier")
      .then(match("[A-Za-z0-9]").absent()),
  );
  rule("qualifier_glued", () => ref(rules, "qualifier_letter"));
  rule("qualifier_spaced", () =>
    space.as("qualifier_spaced").then(ref(rules, "qualifier_letter")),
  );
  rule("yyyymm_date", () =>
    dash.then(yyyymmYear.as("year"), yyyymmMonth.as("month"), digit.absent()),
  );
  rule("id_status", () => dash.then(str("I").or(str("S")), match("[0-9A-Za-z]").absent()));
  rule("print_id_status", () => dash.then(str("I"), match("[0-9A-Za-z]").absent()));
  rule("id_date", () => ref(rules, "yyyymm_date").then(ref(rules, "print_id_status").maybe()));
  rule("date_part", () =>
    space.then(
      str("("),
      digits.as("month").then(str("/")).maybe(),
      digit.repeat(4, 4).as("year"),
      str(")"),
    ),
  );
  rule("rec_word", () => str("REC").then(space.or(dash)));
  rule("code", () => ref(rules, "imp_code").or(ref(rules, "standard_code")));
  rule("standard_code", () =>
    ref(rules, "number")
      .then(ref(rules, "series_suffix").maybe())
      .then(ref(rules, "subseries").maybe())
      .then(ref(rules, "parts"))
      .then(ref(rules, "qualifier_glued")),
  );
  rule("imp_code", () =>
    str("Imp").as("imp_marker").then(
      digits.or(uppers).as("number"),
      ref(rules, "subseries").maybe(),
      ref(rules, "parts"),
    ),
  );
  rule("attachment", () => space.then(str("attachment")).as("attachment"));
  rule("range_end", () => dash.then(uppers.then(dot, digits).as("range_end")));
  rule("part", () => dash.then(yyyymmShape.absent(), digits).as("part"));
  rule("parts", () => ref(rules, "part").repeat(0).as("parts"));
  rule("code_suffixes", () =>
    ref(rules, "series_suffix_spaced").maybe().then(ref(rules, "qualifier_spaced").maybe()),
  );
  rule("version_part", () =>
    space.then(
      str("(V").then(digits.as("version"), str(")"))
        .or(str("V").or(str("v")).then(dot.maybe(), digits.as("version"))),
    ),
  );
  rule("language", () =>
    dash.then(str("E").or(str("F")).or(str("A")).or(str("S")).or(str("C")).or(str("R")).as("language")),
  );

  // The combined-designation tail repeats the code-suffix shapes under
  // d_* capture names (see the header note).
  rule("d_number", () => digits.as("d_number"));
  rule("d_subseries", () => dot.then(digits).as("d_subseries"));
  rule("d_part", () => dash.then(yyyymmShape.absent(), digits).as("d_part"));
  rule("d_parts", () => ref(rules, "d_part").repeat(0).as("d_parts"));
  rule("d_series_suffix", () => ref(rules, "series_suffix_word").as("d_series_suffix"));
  rule("d_series_suffix_spaced", () =>
    space.as("d_series_suffix_spaced").then(ref(rules, "series_suffix_word").as("d_series_suffix")),
  );
  rule("d_qualifier_letter", () =>
    match("[A-R]").or(match("[a-r]"))
      .as("d_qualifier")
      .then(match("[A-Za-z0-9]").absent()),
  );
  rule("d_qualifier_glued", () => ref(rules, "d_qualifier_letter"));
  rule("d_qualifier_spaced", () =>
    space.as("d_qualifier_spaced").then(ref(rules, "d_qualifier_letter")),
  );
  rule("combined_designation", () =>
    str("/").then(
      ref(rules, "series").then(dot, ref(rules, "d_number"))
        .then(ref(rules, "d_subseries").maybe())
        .then(ref(rules, "d_parts"))
        .then(ref(rules, "d_qualifier_glued"))
        .then(ref(rules, "d_series_suffix_spaced").maybe())
        .then(ref(rules, "d_qualifier_spaced").maybe())
        .as("designation"),
    ),
  );
  rule("combined_suffixes", () => ref(rules, "combined_designation").repeat(1, Infinity).as("combined"));

  rule("technical_marker", () => str("Technical").as("technical").then(space));
  rule("supplement_type", () =>
    str("Suppl.").or(str("Suppl")).or(str("Amd.")).or(str("Amd"))
      .or(str("Add.")).or(str("Add")).or(str("Err.")).or(str("Err"))
      .as("supplement_type")
      .or(
        ref(rules, "technical_marker").maybe().then(
          str("Cor.").or(str("Cor")).as("supplement_type"),
        ),
      ),
  );
  rule("supplement_number", () =>
    space.as("supplement_space").maybe().then(
      digits.then(dot.then(digits).repeat(0, Infinity)).as("supplement_number"),
    ),
  );
  rule("supplement_date", () =>
    space.then(
      str("("),
      digits.as("supplement_month").then(str("/")).maybe(),
      digit.repeat(4, 4).as("supplement_year"),
      str(")"),
    ),
  );

  rule("base_with_series", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "rec_word").maybe())
      .then(ref(rules, "series"), dot, ref(rules, "code"))
      .then(ref(rules, "range_end").maybe())
      .then(ref(rules, "code_suffixes"))
      .then(ref(rules, "combined_suffixes").maybe())
      .then(ref(rules, "series_word").maybe())
      .then(ref(rules, "attachment").maybe())
      .then(ref(rules, "version_part").maybe())
      .then(ref(rules, "document_date").maybe()),
  );
  rule("base_without_series", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "code"))
      .then(ref(rules, "code_suffixes"))
      .then(ref(rules, "attachment").maybe())
      .then(ref(rules, "version_part").maybe())
      .then(ref(rules, "document_date").maybe()),
  );
  rule("series_code_body", () =>
    str("OB").then(dash).absent()
      .then(upper.repeat(2, 2).as("series"))
      .then(dash.as("series_dash"))
      .then(digits.or(upper).as("number"))
      .then(ref(rules, "parts")),
  );
  rule("contribution", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "series"))
      .then(str("-C").as("contribution_marker"))
      .then(ref(rules, "number"))
      .then(ref(rules, "parts"))
      .then(ref(rules, "language").maybe()),
  );
  rule("base_series_code", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "series_code_body"))
      .then(ref(rules, "version_part").maybe())
      .then(ref(rules, "document_date").maybe()),
  );
  rule("series_code_identifier", () =>
    ref(rules, "base_series_code").then(ref(rules, "language").maybe()),
  );
  rule("report_word", () => str("Report").as("report_marker"));
  rule("report_body", () =>
    str("OB").then(dot).absent()
      .then(ref(rules, "series").then(dot).maybe())
      .then(ref(rules, "code"))
      .then(ref(rules, "range_end").maybe())
      .then(ref(rules, "code_suffixes"))
      .then(ref(rules, "series_word").maybe())
      .then(ref(rules, "attachment").maybe())
      .then(ref(rules, "version_part").maybe())
      .then(ref(rules, "document_date").maybe()),
  );
  rule("base_report", () =>
    ref(rules, "report_word").then(space, ref(rules, "itu_prefix"), ref(rules, "sector"), space, ref(rules, "report_body"))
      .or(ref(rules, "itu_prefix").then(ref(rules, "sector"), space, ref(rules, "report_word"), space, ref(rules, "report_body"))),
  );
  rule("report_identifier", () =>
    ref(rules, "base_report").then(ref(rules, "language").maybe()),
  );
  rule("resolution_word", () => str("Resolution").or(str("Res.")).as("resolution_marker"));
  rule("resolution_body", () =>
    ref(rules, "code").then(ref(rules, "document_date").maybe()),
  );
  rule("base_resolution", () =>
    ref(rules, "resolution_word").then(space, ref(rules, "itu_prefix"), ref(rules, "sector"), space, ref(rules, "resolution_body"))
      .or(ref(rules, "itu_prefix").then(ref(rules, "sector"), space, ref(rules, "resolution_word"), space, ref(rules, "resolution_body"))),
  );
  rule("resolution_identifier", () =>
    ref(rules, "base_resolution").then(ref(rules, "language").maybe()),
  );
  rule("base", () =>
    ref(rules, "base_report")
      .or(ref(rules, "base_with_series"))
      .or(ref(rules, "base_without_series"))
      .or(ref(rules, "base_series_code")),
  );

  rule("annex_body", () =>
    ref(rules, "base").as("base")
      .then(space, str("Annex"), space, upper.then(digits.maybe(), str("+").maybe()).as("annex_number"))
      .then(ref(rules, "document_date").maybe()),
  );
  rule("annex_identifier", () =>
    ref(rules, "annex_body").then(ref(rules, "language").maybe()),
  );
  rule("appendix_material", () =>
    space.then(str("test vectors").or(str("Software")).as("appendix_material")),
  );
  rule("appendix_body", () =>
    ref(rules, "base").as("base")
      .then(space, str("App."), space.maybe())
      .then(match("[IVX]").repeat(1, Infinity).as("appendix_number"))
      .then(ref(rules, "appendix_material").maybe())
      .then(ref(rules, "document_date").maybe()),
  );
  rule("appendix_identifier", () =>
    ref(rules, "appendix_body").then(ref(rules, "language").maybe()),
  );

  rule("supplement_with_base", () =>
    ref(rules, "annex_body").as("base")
      .or(ref(rules, "appendix_body").as("base"))
      .or(ref(rules, "base").as("base"))
      .then(space, ref(rules, "supplement_type"))
      .then(ref(rules, "supplement_number"))
      .then(ref(rules, "supplement_date").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("supplement_series_only", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "series_group").or(ref(rules, "series")))
      .then(ref(rules, "series_word").maybe())
      .then(space, ref(rules, "supplement_type"))
      .then(ref(rules, "supplement_number"))
      .then(ref(rules, "supplement_date").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("chained_supplement", () =>
    ref(rules, "supplement_with_base").as("base").or(ref(rules, "supplement_series_only").as("base"))
      .then(space, ref(rules, "supplement_type"))
      .then(ref(rules, "supplement_number"))
      .then(ref(rules, "supplement_date").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("slash_chained_supplement", () =>
    ref(rules, "supplement_with_base").as("base")
      .then(str("/").as("supplement_slash"))
      .then(ref(rules, "supplement_type"))
      .then(ref(rules, "supplement_number"))
      .then(ref(rules, "supplement_date").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("supplement_identifier", () =>
    ref(rules, "chained_supplement")
      .or(ref(rules, "slash_chained_supplement"))
      .or(ref(rules, "supplement_with_base"))
      .or(ref(rules, "supplement_series_only")),
  );

  rule("with_series", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "rec_word").maybe())
      .then(ref(rules, "series"), dot, ref(rules, "code"))
      .then(ref(rules, "range_end").maybe())
      .then(ref(rules, "code_suffixes"))
      .then(ref(rules, "combined_suffixes").maybe())
      .then(ref(rules, "series_word").maybe())
      .then(ref(rules, "attachment").maybe())
      .then(ref(rules, "version_part").maybe())
      .then(ref(rules, "document_date").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("without_series", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "code"))
      .then(ref(rules, "code_suffixes"))
      .then(ref(rules, "attachment").maybe())
      .then(ref(rules, "version_part").maybe())
      .then(ref(rules, "document_date").maybe())
      .then(ref(rules, "language").maybe()),
  );

  rule("ob_roman_date", () =>
    str(" - ").then(
      digit.repeat(2, 2).as("day"),
      dot,
      str("XII").or(str("XI")).or(str("IX")).or(str("VIII")).or(str("VII")).or(str("VI"))
        .or(str("V")).or(str("IV")).or(str("III")).or(str("II")).or(str("I")).as("roman_month"),
      dot,
      digit.repeat(4, 4).as("year"),
    ),
  );
  rule("ob_date", () => ref(rules, "date_part").or(ref(rules, "ob_roman_date")));
  rule("ob_series", () => str("OB").as("series"));
  rule("ob_dot_body", () => dot.then(ref(rules, "number")));
  rule("ob_no_body", () => space.then(str("No."), space, ref(rules, "number")));
  rule("ob_bare_body", () => space.then(ref(rules, "number")));
  rule("ob_with_sector", () =>
    ref(rules, "itu_prefix")
      .then(ref(rules, "sector").then(space).maybe())
      .then(ref(rules, "ob_series"))
      .then(ref(rules, "ob_dot_body").or(ref(rules, "ob_no_body")).or(ref(rules, "ob_bare_body")))
      .then(ref(rules, "ob_date").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("ob_long_form", () =>
    ref(rules, "itu_prefix")
      .then(ref(rules, "sector").then(space).maybe())
      .then(str("Operational Bulletin").as("_op_bull"))
      .then(space, str("No."), space, ref(rules, "number"))
      .then(ref(rules, "document_date").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("special_publication", () =>
    ref(rules, "ob_with_sector").or(ref(rules, "ob_long_form")),
  );
  rule("annex_to_identifier", () =>
    str("Annex to").then(space, ref(rules, "special_publication").as("annex_to")),
  );
  rule("handbook", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "number"), dot, str("HDB").as("handbook_marker"))
      .then(ref(rules, "document_date").maybe()),
  );
  rule("numeric_question", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "number"), ref(rules, "parts"))
      .then(str("/").then(digits.as("study_group")))
      .then(str(":").as("question_colon").maybe()),
  );
  rule("question_tail", () =>
    ref(rules, "number")
      .then(str("/BL").as("has_bl").maybe())
      .then(str("/"), digits.as("study_group")),
  );
  rule("letter_question", () =>
    ref(rules, "itu_prefix").then(ref(rules, "sector"), space)
      .then(ref(rules, "series"), dot)
      .then(
        str("[").as("bracketed").then(ref(rules, "question_tail"), str("]"))
          .or(ref(rules, "question_tail")),
      )
      .then(str(":").as("question_colon").maybe()),
  );
  rule("common_text_twin", () =>
    space.then(str("|"), space, match("[^ -|]").repeat(1, Infinity)).as("common_text_twin"),
  );
  rule("radio_regulations", () =>
    ref(rules, "itu_prefix")
      .then(str("R").as("sector"))
      .then(space, str("RR").as("radio_regulations"))
      .then(
        ref(rules, "date_part").or(dash.then(digit.repeat(4, 4).as("year"))).maybe(),
      )
      .then(ref(rules, "language").maybe())
      .then(match("[ -￿F]").absent()),
  );
  rule("document_date", () => ref(rules, "date_part").or(ref(rules, "id_date")));
  rule("itu_identifier", () =>
    ref(rules, "annex_to_identifier")
      .or(ref(rules, "special_publication"))
      .or(ref(rules, "supplement_identifier"))
      .or(ref(rules, "annex_identifier"))
      .or(ref(rules, "appendix_identifier"))
      .or(ref(rules, "report_identifier"))
      .or(ref(rules, "resolution_identifier"))
      .or(ref(rules, "handbook"))
      .or(ref(rules, "numeric_question"))
      .or(ref(rules, "letter_question"))
      .or(ref(rules, "radio_regulations"))
      .or(ref(rules, "with_series"))
      .or(ref(rules, "contribution"))
      .or(ref(rules, "series_code_identifier"))
      .or(ref(rules, "without_series"))
      .or(ref(rules, "publication_id")),
  );
  rule("publication_id", () =>
    ref(rules, "sector").then(dash, str("REC"), dash, ref(rules, "series"), dot, ref(rules, "code"))
      .then(ref(rules, "yyyymm_date"))
      .then(ref(rules, "id_status").maybe())
      .then(ref(rules, "language").maybe()),
  );
  rule("common_text_identifier", () =>
    ref(rules, "itu_identifier").then(ref(rules, "common_text_twin")),
  );

  rule("identifier", () =>
    ref(rules, "common_text_identifier").or(ref(rules, "itu_identifier")),
  );

  return rules;
}

export const ituWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function ituWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(ituWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
