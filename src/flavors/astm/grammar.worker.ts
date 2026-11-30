//! The astm worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/astm.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire, so the shared delta in
//! implementation.ts reads one shape on both engines, and the codegen
//! differential (pubid-grammar#158's parity scaffold) pins the artifact
//! against the hand mirror on every corpus row.
//!
//! Wire note carried from astm.parg: the edition captures split — the
//! e-form rides edition_number, the ordinal forms ride edition_ordinal
//! — where the hand grammar wrapped both in one `edition` key.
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
 * Port of lib/pubid/astm/parser.rb — 1:1. The identifier alternation
 * order is load-bearing (research_report first, standard last).
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const dash = str("-");
  const slash = str("/");
  const colon = str(":");
  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const letter = match("[A-Z]");
  const letters = letter.repeat(1, Infinity);

  const publisher = () => str("ASTM").as("publisher").then(space.maybe());

  rule("standard_letter", () => match("[A-G]").as("letter"));

  rule("year_2digit", () => digit.repeat(2, 2).as("year"));

  rule("reapproval", () =>
    str("(").then(digit.repeat(4, 4).as("reapproval")).then(str(")")));

  rule("comment", () => space.maybe().then(str("#")).then(match("[^#]").repeat(0, Infinity)));

  // The artifact splits the edition captures: e-forms ride
  // edition_number, ordinal forms ride edition_ordinal (astm.parg).
  rule("edition", () =>
    str("e").then(digits.as("edition_number"))
      .or(
        str("9TH").as("edition_ordinal"), str("8TH").as("edition_ordinal"),
        str("7TH").as("edition_ordinal"), str("6TH").as("edition_ordinal"),
        str("5TH").as("edition_ordinal"), str("4TH").as("edition_ordinal"),
        str("3RD").as("edition_ordinal"), str("2ND").as("edition_ordinal"),
        str("1ST").as("edition_ordinal"),
      ),
  );

  rule("sub_year", () => match("[a-c]").as("sub_year"));

  rule("format_suffix", () => dash.then(str("EB").as("format_suffix")));

  rule("format_suffix_no_dash", () => str("EB").as("format_suffix"));

  rule("supplement", () => dash.then(str("SUP").as("supplement")).then(dash));

  rule("research_report", () =>
    publisher().maybe()
      .then(str("RR").as("type"))
      .then(colon)
      .then(letter.then(digit.repeat(2, 2)).as("committee"))
      .then(dash)
      .then(digits.as("number")),
  );

  rule("manual", () =>
    publisher().maybe()
      .then(str("MNL").as("type"))
      .then(str("TP").as("tp_designation").maybe())
      .then(digits.as("number"))
      .then(dash.then(ref(rules, "edition")).maybe())
      .then(
        ref(rules, "supplement").then(ref(rules, "format_suffix_no_dash").maybe())
          .or(ref(rules, "format_suffix").maybe()),
      ),
  );

  rule("monograph", () =>
    publisher().maybe()
      .then(str("MONO").as("type"))
      .then(digits.as("number"))
      .then(dash.then(ref(rules, "edition")).maybe())
      .then(ref(rules, "format_suffix").maybe()),
  );

  rule("data_series_suffix", () => match("[A-Z]").as("suffix"));

  rule("data_series_subseries_with_dash", () =>
    dash.then(str("S")).then(digits.as("subseries")));

  rule("data_series_subseries_no_dash", () => digits.as("subseries"));

  rule("data_series_code", () =>
    digits.as("number").then(
      str("HOL").as("hol_suffix")
        .or(
          ref(rules, "data_series_suffix")
            .then(
              // A letter suffix may carry its subseries with the dash
              // spelled out too ("DS55S-S1"), not only glued ("DS55S1").
              ref(rules, "data_series_subseries_no_dash")
                .or(ref(rules, "data_series_subseries_with_dash"))
                .maybe(),
            ),
        )
        .or(ref(rules, "data_series_subseries_with_dash"))
        .maybe(),
    ),
  );

  rule("data_series", () =>
    publisher().maybe()
      .then(str("DS").as("type"))
      .then(ref(rules, "data_series_code"))
      .then(ref(rules, "format_suffix").maybe()),
  );

  rule("work_in_progress", () =>
    publisher().maybe()
      .then(str("WK").as("type"))
      .then(digits.as("number")),
  );

  rule("adjunct", () =>
    publisher().maybe()
      .then(str("ADJ").as("type"))
      .then(
        letter.then(digits).or(letters).or(digits).as("designation"),
      )
      .then(dash.then(str("EA")).maybe().as("ea_suffix"))
      .then(str("DVD").maybe().as("dvd_suffix")),
  );

  rule("technical_report_iso_astm", () =>
    str("ISO/ASTMTR").as("type")
      .then(digits.as("number"))
      .then(ref(rules, "format_suffix").maybe())
      .then(ref(rules, "comment").maybe()),
  );

  rule("technical_report_simple", () =>
    publisher().maybe()
      .then(str("TR").as("type"))
      .then(digits.as("number"))
      .then(ref(rules, "format_suffix").maybe())
      .then(ref(rules, "comment").maybe()),
  );

  rule("technical_report", () =>
    ref(rules, "technical_report_iso_astm").or(ref(rules, "technical_report_simple")));

  rule("dual_unit", () =>
    slash.then(ref(rules, "standard_letter")).then(digits).then(str("M").as("dual_m")));

  rule("standard_code_with_letter", () =>
    ref(rules, "standard_letter").then(digits.as("number")).then(ref(rules, "dual_unit").maybe()),
  );

  rule("standard_code_digit_only", () => digits.as("number"));

  rule("standard", () =>
    publisher().maybe()
      .then(
        ref(rules, "standard_code_with_letter").or(ref(rules, "standard_code_digit_only")),
      )
      .then(
        dash.then(ref(rules, "year_2digit"))
          .then(ref(rules, "sub_year").maybe())
          .then(ref(rules, "reapproval").maybe())
          .then(ref(rules, "edition").maybe())
          .maybe(),
      )
      .then(ref(rules, "comment").maybe()),
  );

  rule("identifier", () =>
    ref(rules, "research_report")
      .or(ref(rules, "technical_report"))
      .or(ref(rules, "manual"))
      .or(ref(rules, "monograph"))
      .or(ref(rules, "data_series"))
      .or(ref(rules, "work_in_progress"))
      .or(ref(rules, "adjunct"))
      .or(ref(rules, "standard")),
  );

  return rules;
}

export const astmWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "identifier",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function astmWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(astmWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
