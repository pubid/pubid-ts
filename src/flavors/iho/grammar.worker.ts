//! The iho worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! parslet port of grammars/iho.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (iho.parg edition 2: the
//! colon member binds `product` directly — the hand grammar's old
//! `colon_suffix` re-key retired with the grammar it duplicated), so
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

import { Grammar, P, match, str } from "../../grammar/engine.js";
import { ParseFailed, parseGrammar } from "../../grammar/engine.js";
import type { TreeObject } from "../../grammar/engine.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

/**
 * Port of grammars/iho.parg — 1:1. Five series classes (S/P/M/B/C),
 * the S-158 colon member as the declared `product` capture, the S-4
 loose-leaf citations, component-edition duality and the volume
 * serial locator. Root: identifier_entry.
 */

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const dash = str("-");
  const dot = str(".");
  const digit = match("[\\x30-\\x39]");
  const digits = digit.repeat(1, Infinity);
  const letters = match("[A-Za-z]").repeat(0, Infinity);
  const upper = match("[\\x41-\\x5a]");
  const seriesLetter = str("S").or(str("P"), str("M"), str("B"), str("C"));
  const year4 = str("19").or(str("20")).then(digit.repeat(2));

  rule("series", () => seriesLetter.as("type"));
  // The S-158 series-member designator (issue #774): the colon form
  // "S-158:102" binds the member number as its own typed component.
  rule("product", () => str(":").then(digits.as("product")));
  rule("number", () => digits.as("number"));

  // The compact part face, hyphenated onto the code: S-5-B (lettered),
  // S-100-1 (numbered) and the draft-era S-158-S-102 (series reference,
  // rebound to product by the builder).
  rule(
    "compact_part",
    () =>
      dash.then(
        seriesLetter
          .then(dash, digits)
          .or(digits.then(letters), upper)
          .as("part"),
      ),
  );
  // LEGACY glued lettered bases (S-5A): parse-only alias, never rendered.
  rule("glued", () => upper.as("part"));

  // The official edition is the dotted x.y.z; "v1"/"v5.1" is the S-100
  // shorthand (parse-only, the builder pads to x.y.0).
  rule("edition", () => space.then(digits.then(dot, digits, dot, digits).as("edition")));
  rule(
    "v_edition",
    () =>
      space.then(
        str("v").then(digits.then(str(".").then(digits).maybe()).as("edition_shorthand")),
      ),
  );
  rule("year_qualifier", () => space.then(str("(").then(year4.as("year"), str(")"))));

  // The series-reference part value: ordered FIRST so "Part S-102"
  // takes the series-reference branch, not the lone letter.
  rule("part_series_ref", () => seriesLetter.then(dash, digits));
  rule("part_value", () => rules["part_series_ref"]!.or(digits.then(letters), upper).as("part"));
  rule("part_edition_rule", () =>
    space.then(digits.then(dot, digits, dot, digits).as("part_edition")),
  );
  rule("part_year_rule", () =>
    space.then(str("(").then(year4.as("part_year"), str(")"))),
  );
  rule("part_dated", () =>
    rules["part_edition_rule"]!.then(rules["part_year_rule"]!.maybe()),
  );

  // --- S-4 loose-leaf sections and specifications (issue #691) ---
  // The S-4 sections run 100-600 (Part C 100-500), so the leaf number
  // is 3 digits with hundreds digit 1-6.
  const specShape = str("1").or(str("2"), str("3"), str("4"), str("5"), str("6")).then(digit, digit);
  rule("spec_number", () => specShape.as("spec"));
  rule("spec_subnumber", () => dot.then(digits.as("spec_sub")));
  rule("spec_variant", () => str("(").then(upper.repeat(1, Infinity).as("spec_variant"), str(")")));
  // The citation letter is the spec's part (A/B/C); the builder binds it
  // into `part` and rejects a conflicting Part-rule capture.
  rule("spec_citation_body", () =>
    str("A").or(str("B"), str("C")).as("spec_part")
      .then(dash, rules["spec_number"]!)
      .then(rules["spec_subnumber"]!.maybe())
      .then(rules["spec_variant"]!.maybe()),
  );
  // The compact anchor form: the citation follows the code after one
  // space ("IHO S-4 B-401").
  rule("spec_citation", () => space.then(rules["spec_citation_body"]!));
  // The spelled section long form: "Part B, Section 400" — the spelled
  // number becomes the spec (the section-level citation), and a trailing
  // citation (", Section 400, B-401") makes it a cross-check only.
  rule("part_section_tail", () =>
    str(",").then(space, str("Section"), space, specShape.as("spec_section"))
      .then(str(",").then(space, rules["spec_citation_body"]!).maybe()),
  );
  rule("part", () =>
    space.then(str("Part")).then(
      space,
      rules["part_value"]!,
      rules["part_dated"]!.maybe(),
      rules["part_section_tail"]!.maybe(),
    ),
  );

  // The bare citation branch (the entry's FIRST alternative): "B-401" /
  // "IHO B-401" — implicit S-4 anchor (the builder synthesizes series S
  // number 4). B only: bare C-x stays the C Capacity Building series.
  rule("bare_spec_citation", () =>
    str("IHO").then(space).maybe()
      .then(
        str("B").as("spec_part"),
        dash,
        rules["spec_number"]!,
        rules["spec_subnumber"]!.maybe(),
        rules["spec_variant"]!.maybe(),
      ),
  );

  rule("supplement_edition_rule", () =>
    space.then(digits.then(dot, digits, dot, digits).as("supplement_edition")),
  );
  rule("supplement_year_rule", () =>
    space.then(str("(").then(year4.as("supplement_year"), str(")"))),
  );
  rule("supplement_dated", () =>
    rules["supplement_edition_rule"]!.then(rules["supplement_year_rule"]!.maybe()),
  );
  rule("supplement", () =>
    space
      .then(str("Suppl").or(str("Sup")))
      .then(space, digits.as("supplement"), rules["supplement_dated"]!.maybe()),
  );

  rule("annex_edition_rule", () =>
    space.then(digits.then(dot, digits, dot, digits).as("annex_edition")),
  );
  rule("annex_year_rule", () =>
    space.then(str("(").then(year4.as("annex_year"), str(")"))),
  );
  rule("annex_dated", () =>
    rules["annex_edition_rule"]!.then(rules["annex_year_rule"]!.maybe()),
  );
  rule("annex", () =>
    space.then(str("Annex")).then(space, upper.as("annex"), rules["annex_dated"]!.maybe()),
  );

  rule("appendix_value", () => upper.or(digits).as("appendix"));
  rule("appendix_subnumber", () => dash.then(digits.as("appendix_subnumber")));
  rule("appendix_edition_rule", () =>
    space.then(digits.then(dot, digits, dot, digits).as("appendix_edition")),
  );
  rule("appendix_year_rule", () =>
    space.then(str("(").then(year4.as("appendix_year"), str(")"))),
  );
  rule("appendix_dated", () =>
    rules["appendix_edition_rule"]!.then(rules["appendix_year_rule"]!.maybe()),
  );
  rule("appendix", () =>
    space
      .then(str("Appendix").or(str("App"), str("Ap.")))
      .then(
        space,
        rules["appendix_value"]!,
        rules["appendix_subnumber"]!.maybe(),
        rules["appendix_dated"]!.maybe(),
      ),
  );

  rule("volume_issue", () =>
    space
      .then(str("Issue"))
      .then(space, digits.as("issue"))
      .or(space.then(str("("), digits.as("issue"), str(")"))),
  );
  rule("volume_edition_rule", () =>
    space.then(digits.then(dot, digits, dot, digits).as("volume_edition")),
  );
  rule("volume_year_rule", () =>
    space.then(str("(").then(year4.as("volume_year"), str(")"))),
  );
  rule("volume_dated", () =>
    rules["volume_edition_rule"]!.then(rules["volume_year_rule"]!.maybe()),
  );
  rule("volume", () =>
    space.then(str("Vol.")).then(space, digits.as("volume"), rules["volume_issue"]!.maybe()),
  );
  // The volume's short face — the slash chain ("IHO P-1/21").
  rule("volume_short", () =>
    str("/").then(digits.as("volume"), rules["volume_dated"]!.maybe()),
  );
  // LEGACY bare year ("IHO P-5 2024"): the yearbook year IS a volume.
  rule("volume_bare_year", () => space.then(year4.as("volume")));
  rule("serial", () =>
    rules["volume"]!.or(rules["volume_bare_year"]!).then(rules["volume_dated"]!.maybe()),
  );

  rule("dated", () =>
    rules["edition"]!.or(rules["v_edition"]!).then(rules["year_qualifier"]!.maybe()),
  );

  rule("identifier", () =>
    str("IHO")
      .then(space)
      .maybe()
      .then(
        rules["series"]!,
        dash,
        rules["number"]!,
        rules["product"]!.maybe(),
        rules["compact_part"]!.maybe(),
        rules["glued"]!.maybe(),
        rules["volume_short"]!.maybe(),
        rules["dated"]!.maybe(),
        rules["supplement"]!.maybe(),
        rules["part"]!.maybe(),
        rules["spec_citation"]!.maybe(),
        rules["annex"]!.maybe(),
        rules["appendix"]!.maybe(),
        rules["serial"]!.maybe(),
        rules["year_qualifier"]!.maybe(),
      ),
  );
  // The entry dispatches the bare citation branch first (PEG order).
  rule("identifier_entry", () =>
    rules["bare_spec_citation"]!.or(rules["identifier"]!),
  );
  rule("root", () => rules["identifier_entry"]!);
  return rules;
}

export const ihoWorkerGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function ihoWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(ihoWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
