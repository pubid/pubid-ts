//! The iec worker engine (pubid/pubid-ts#236 contract): a pure-TS
//! transcription of grammars/iec.parg (edition 2) — synchronous, no
//! `node:*` module, no wasm — for the worker entries, where the
//! artifact runtime's node:fs walk (and the lazy wasm init) cannot run.
//! Its captures are the artifact's DECLARED wire (the position-scoped
//! supplement layers supp_*, supp2_*, the collected arrays
//! copublishers[]/consolidated_supplements[], and number_with_part as
//! ONE scalar the builder splits), so the shared delta in
//! implementation.ts reads one shape on both engines, and the codegen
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
import { stageTokens } from "./model.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const spaceQ = space.maybe();
  const dash = str("-").or(str("‑")).or(str("‐"));
  const dot = str(".");
  const slash = str("/");
  const colon = str(":");
  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const letter = match("[A-Za-z]");
  const upper = match("[A-Z]");

  // --- publishers (longest-first: the qualified forms precede "IEC") ---
  const PUBLISHERS = ["IECQ OD", "IECQ CS", "IEC CAB", "IEC CA", "IECRE", "CISPR", "IECEE", "IECEx", "IECQ", "IEC", "ISO", "CEI"];
  const ORGS = ["IEC", "ISO", "IEEE", "CIW", "SAE", "CIE", "ASME", "ASTM", "OECD", "HL7", "CEI", "UNDP"];
  const literal = (tokens: string[]): P =>
    [...tokens].sort((a, b) => b.length - a.length)
      .reduce<P>((acc, t) => acc.or(str(t)), str(tokens[0]!));

  rule("prefix_sole_publisher", () => literal(PUBLISHERS).as("publisher"));
  rule("organization", () => literal(ORGS));
  rule("copublishers", () =>
    slash.then(spaceQ, ORGS.reduce<P>((acc, o) => acc.or(str(o)), str(ORGS[0]!)).as("copublisher"))
      .repeat(0, Infinity)
      .as("copublishers"),
  );
  rule("prefix_with_copublishers", () =>
    ref(rules, "prefix_sole_publisher").then(spaceQ).then(ref(rules, "copublishers").maybe()),
  );

  // --- working programme / working document ---
  rule("wp_type", () => str("TR").or(str("TS")).or(str("SRD")).then(space).as("wp_type"));
  rule("wp_number", () =>
    letter.repeat(1, Infinity).then(letter.or(digit).repeat(0, Infinity), dash.then(digits).maybe())
      .as("number_with_part")
      .or(ref(rules, "number_with_part")),
  );
  rule("working_programme", () =>
    str("PWI").or(str("PNW")).as("wp_stage")
      .then(space, ref(rules, "wp_type").maybe(), ref(rules, "wp_number"), space.then(ref(rules, "edition")).maybe()),
  );
  rule("working_document", () =>
    str("JTC1-SC").then(digits)
      .or(upper.repeat(1, Infinity).then(slash, upper.repeat(1, Infinity)))
      .or(letter.or(digit).repeat(1, Infinity))
      .as("technical_committee")
      .then(slash, letter.or(digit).repeat(1, Infinity).as("wd_number"))
      .then(str("(").then(upper.as("wd_language"), str(")")).maybe())
      .then(slash.then(upper.repeat(1, Infinity).as("wd_stage")).maybe()),
  );

  // --- number_with_part: ONE scalar, inlined at every capture site ---
  const numberBody = (): P =>
    str("DIR").then((space.then(match("[A-Z0-9]").repeat(1, Infinity))).repeat(0, Infinity))
      .or(str("VIM"))
      .or(str("SYMBOL"))
      .or(
        match("[0-9]").repeat(1, 6)
          .then(str("v"), match("[0-9]").repeat(1, Infinity), letter.repeat(0, Infinity), str("_").then(letter.repeat(1, Infinity)).maybe()),
      )
      .or(
        match("[A-Z]").repeat(2, 4).then(dash.then(digits).maybe(), match("[A-Z0-9]").repeat(0, Infinity)),
      )
      .or(
        match("[0-9]").repeat(1, 6)
          .then(letter.then(str("_").then(letter.repeat(0, Infinity)).maybe()).maybe()),
      );
  const partTail = (): P =>
    dash.or(str(",")).then(
      spaceQ,
      letter.or(digit).or(str("_")).or(str("&")).or(str(",")).repeat(1, Infinity),
      (dash.or(str(",")).then(letter.or(digit).or(str("_")).or(str("&")).or(str(",")).repeat(1, Infinity))).repeat(0, Infinity),
    );
  rule("number_with_part", () => numberBody().then(partTail().maybe()).as("number_with_part"));
  rule("trf_org_number", () => str("CISPR").then(space).as("trf_org").then(ref(rules, "number_with_part")));
  rule("stage_iteration", () => dot.then(digits.as("stage_iteration")));
  rule("full_date", () =>
    str("19").or(str("20")).then(digit.repeat(2, 2), digit.absent())
      .then(dash.then(digit.repeat(2, 2)).maybe())
      .then(dash.then(digit.repeat(2, 2)).maybe())
      .as("date"),
  );
  rule("date_body", () =>
    str("--").as("undated_marker")
      .or(str("—").as("undated_marker"))
      .or(ref(rules, "full_date")),
  );
  rule("date", () => colon.or(dash).then(ref(rules, "date_body")));

  // --- VAP / database ---
  const vapCode = str("CSV").or(str("CMV")).or(str("RLV")).or(str("SER")).or(str("EXV")).or(str("PAC")).or(str("PRV"));
  rule("vap_suffix", () =>
    space.then(
      vapCode.then(dash.then(vapCode).repeat(0, Infinity)).as("vap_suffix"),
    ),
  );
  rule("database_suffix", () => space.then(str("DB")).as("database"));

  // --- consolidated supplements (the +AMD chain) ---
  rule("consolidated_supplement", () =>
    str("+")
      .then(str("AMD").or(str("COR")).as("supplement_type"))
      .then(
        digits.as("supplement_number").then(colon, str("19").or(str("20")).then(digit.repeat(2, 2), digit.absent()).as("supplement_year"))
          .or(digits.as("supplement_number")),
      ),
  );
  rule("consolidated_supplements", () =>
    ref(rules, "consolidated_supplement").repeat(1, Infinity).as("consolidated_supplements"),
  );

  // --- edition ---
  rule("edition", () =>
    str("Edition").or(str("Ed.")).or(str("ED")).or(str("Ed"))
      .then(space.maybe(), digits.then(dot.then(digits).maybe()).as("edition")),
  );

  // --- supplement-side second_part (supp_* names) ---
  const supplementSecondPart = (numberKey: string, iterationKey: string, dateKey: string, undatedKey: string): P =>
    ref(rules, "trf_org_number")
      .or(numberBody().then(partTail().maybe()).as(numberKey))
      .then(dot.then(digits.as(iterationKey)).maybe())
      .then(
        spaceQ.then(
          colon.or(dash).then(
            str("19").or(str("20")).then(digit.repeat(2, 2), digit.absent())
              .then(dash.then(digit.repeat(2, 2)).maybe())
              .then(dash.then(digit.repeat(2, 2)).maybe())
              .as(dateKey)
              .or(str("--").as(undatedKey))
              .or(str("—").as(undatedKey)),
          ),
        ).maybe(),
      )
      .then(ref(rules, "consolidated_supplements").maybe())
      .then(ref(rules, "vap_suffix").or(ref(rules, "database_suffix")).maybe());
  rule("supplement_second_part", () =>
    supplementSecondPart("supp_number_with_part", "supp_stage_iteration", "supp_date", "supp_undated_marker"),
  );

  // --- second-supplement layer (supp2_* names) ---
  rule("supplement_second_part2", () =>
    supplementSecondPart("supp2_number_with_part", "supp2_stage_iteration", "supp2_date", "supp2_undated_marker"),
  );

  // --- languages / all parts / fragment notation / third part ---
  rule("language", () =>
    str("(").then(
      (letter.repeat(1, Infinity).then(str(",").or(str("-")).maybe())
        .or(match("[EFARDS]").then(slash.maybe()))).repeat(1, Infinity).as("languages"),
      str(")"),
    ),
  );
  rule("all_parts", () => str("(all parts)").as("all_parts"));
  rule("fragment_notation", () =>
    slash.then(str("FRAGC").or(str("FRAG")).as("fragment_type"), digits.as("fragment_number")),
  );
  rule("third_part_edition", () => space.maybe().then(ref(rules, "edition").maybe()));
  rule("third_part", () =>
    ref(rules, "third_part_edition").then(ref(rules, "language").maybe(), ref(rules, "fragment_notation").maybe(), ref(rules, "all_parts").maybe()),
  );
  rule("supp_edition", () =>
    str("Edition").or(str("Ed.")).or(str("ED")).or(str("Ed"))
      .then(space.maybe(), digits.then(dot.then(digits).maybe()).as("supp_edition")),
  );
  rule("supplement_third_part", () =>
    space.maybe().then(ref(rules, "supp_edition").maybe())
      .then(ref(rules, "language").maybe(), ref(rules, "fragment_notation").maybe(), ref(rules, "all_parts").maybe()),
  );
  rule("supp2_edition", () =>
    str("Edition").or(str("Ed.")).or(str("ED")).or(str("Ed"))
      .then(space.maybe(), digits.then(dot.then(digits).maybe()).as("supp2_edition")),
  );
  rule("supplement_third_part2", () =>
    space.maybe().then(ref(rules, "supp2_edition").maybe())
      .then(ref(rules, "language").maybe(), ref(rules, "fragment_notation").maybe(), ref(rules, "all_parts").maybe()),
  );

  // --- typed stages (the artifact's iec_typed_stages table) ---
  const stageAbbrs = stageTokens().sort((a, b) => b.length - a.length);
  const stageAlt = (): P =>
    stageAbbrs.reduce<P>((acc, a) => acc.or(str(a)), str(stageAbbrs[0]!));
  rule("type_with_stage", () =>
    stageAlt().as("type_with_stage").then(digit.as("stage_iteration").then(space).maybe()),
  );
  rule("supplement_type_with_stage", () =>
    stageAlt().as("supp_type_with_stage").or(str("FRAGC").as("supp_type_with_stage")).or(str("FRAG").as("supp_type_with_stage")),
  );
  rule("supp2_type_with_stage", () =>
    stageAlt().as("supp2_type_with_stage").or(str("FRAGC").as("supp2_type_with_stage")).or(str("FRAG").as("supp2_type_with_stage")),
  );

  // --- title-bearing publications (pubid#830): "IEC White Paper AI:2018",
  // "IEC Trend Report Smart Standards:2023" carry a free-text title where
  // every other form carries a number. The title runs to the ":year" that
  // ends the designation, and a colon inside the title ("IoT:WSN:2014")
  // survives because a colon is only consumed when it is NOT followed by
  // the year that anchors the end.
  const yearBody = (): P => str("19").or(str("20")).then(digit.repeat(2, 2), digit.absent());
  const titleChar = (): P =>
    match("[A-Za-z0-9]")
      .or(space)
      .or(dash)
      .or(dot)
      .or(str(","))
      .or(str("&"))
      .or(str("'"))
      .or(str("("))
      .or(str(")"));
  rule("title_bearing_type", () =>
    literal(["Technology and Market Outlook Paper", "Technology Report", "Trend Report", "White Paper"]).as("type_with_stage"),
  );
  rule("title_bearing_identifier", () =>
    ref(rules, "prefix_sole_publisher")
      .then(space, ref(rules, "title_bearing_type"), space)
      .then(titleChar().or(colon.then(yearBody().absent())).repeat(1, Infinity).as("title"))
      .then(colon, yearBody().as("date"))
      .then(ref(rules, "third_part")),
  );

  // --- the assembled identifier shapes ---
  rule("guide_prefix", () => str("Guide").or(str("GUIDE")));
  rule("identifier_copublishers_no_third", () =>
    ref(rules, "guide_prefix").as("type_with_stage_fr").then(space).maybe()
      .then(ref(rules, "prefix_with_copublishers").maybe())
      .then(space.maybe())
      .then(slash.maybe())
      .then(ref(rules, "type_with_stage").maybe())
      .then(space.maybe())
      .then(ref(rules, "second_part"))
      .then(ref(rules, "third_part_edition")),
  );
  rule("second_part", () =>
    ref(rules, "trf_org_number").or(ref(rules, "number_with_part"))
      .then(ref(rules, "stage_iteration").maybe())
      .then(spaceQ.then(ref(rules, "date")).maybe())
      .then(ref(rules, "consolidated_supplements").maybe())
      .then(ref(rules, "vap_suffix").or(ref(rules, "database_suffix")).maybe()),
  );
  rule("identifier_copublishers", () =>
    ref(rules, "identifier_copublishers_no_third").then(ref(rules, "third_part")),
  );
  rule("sheet_notation", () =>
    slash.then(digits.as("sheet_number"), colon, str("19").or(str("20")).then(digit.repeat(2, 2), digit.absent()).as("sheet_year")),
  );
  rule("sheet_notation_no_year", () => slash.then(digits.as("sheet_number")));
  rule("sheet_identifier", () =>
    ref(rules, "identifier_copublishers_no_third")
      .then(ref(rules, "sheet_notation").or(ref(rules, "sheet_notation_no_year"))),
  );
  rule("sheet_supplement_identifier", () =>
    ref(rules, "identifier_copublishers_no_third")
      .then(ref(rules, "sheet_notation"))
      .then(slash, ref(rules, "supplement_type_with_stage"))
      .then(space.maybe(), ref(rules, "supplement_second_part"))
      .then(ref(rules, "supplement_third_part")),
  );
  rule("standalone_supplement", () =>
    ref(rules, "prefix_with_copublishers")
      .then(slash, ref(rules, "supplement_type_with_stage"))
      .then(space, ref(rules, "supplement_second_part"))
      .then(ref(rules, "supplement_third_part")),
  );

  // --- the legacy DAM-family prefix face (the JTC1 ballot spelling) ---
  rule("legacy_dam_token", () => str("FPDAM").or(str("PDAM")).or(str("FDAM")).or(str("DAM")));
  rule("legacy_copublisher_item", () =>
    slash.then(spaceQ, ref(rules, "organization").as("legacy_copublisher")),
  );
  rule("legacy_supplement", () =>
    ref(rules, "prefix_sole_publisher")
      .then(space.maybe())
      .then(ref(rules, "legacy_copublisher_item").maybe())
      .then(space.maybe())
      .then(slash.maybe())
      .then(ref(rules, "legacy_dam_token").as("legacy_stage"))
      .then(space)
      .then(digits.as("legacy_supplement_number").then(space).maybe())
      .then(
        digits.as("legacy_base_number").then(slash, digits.as("legacy_base_part"))
          .or(numberBody().then(partTail().maybe()).as("legacy_base_number_with_part")),
      )
      .then(dot.then(digits.as("stage_iteration")).maybe())
      .then(
        spaceQ.then(
          colon.or(dash).then(
            ref(rules, "full_date")
              .or(str("--").as("undated_marker"))
              .or(str("—").as("undated_marker")),
          ),
        ).maybe(),
      )
      .then(ref(rules, "third_part")),
  );

  rule("supplement_identifier_no_third", () =>
    ref(rules, "identifier_copublishers_no_third")
      .then(ref(rules, "language").maybe())
      .then(slash, ref(rules, "supplement_type_with_stage"))
      .then(space.maybe(), ref(rules, "supplement_second_part")),
  );
  rule("supplement_identifier", () =>
    ref(rules, "supplement_identifier_no_third").then(ref(rules, "supplement_third_part")),
  );
  rule("supplement_supplement_identifier", () =>
    ref(rules, "supplement_identifier_no_third")
      .then(slash, ref(rules, "supp2_type_with_stage"))
      .then(space.maybe(), ref(rules, "supplement_second_part2"))
      .then(ref(rules, "supplement_third_part2")),
  );

  rule("fragment_designation", () =>
    str("C").then(digits).absent().then(letter.repeat(1, Infinity), digits.maybe()),
  );
  rule("supplement_fragment_no_third", () =>
    ref(rules, "identifier_copublishers_no_third")
      .then(ref(rules, "language").maybe())
      .then(slash, str("FRAG").as("supp_type_with_stage"))
      .then(ref(rules, "fragment_designation").as("supp_number_with_part")),
  );
  rule("supplement_fragment_identifier", () =>
    ref(rules, "supplement_fragment_no_third").then(ref(rules, "supplement_third_part")),
  );
  rule("supplement_supplement_fragment_identifier", () =>
    ref(rules, "supplement_fragment_no_third")
      .then(slash, ref(rules, "supp2_type_with_stage"))
      .then(space.maybe(), ref(rules, "supplement_second_part2"))
      .then(ref(rules, "supplement_third_part2")),
  );
  rule("supplement_supplement_fragment_code_identifier", () =>
    ref(rules, "supplement_identifier_no_third")
      .then(slash, str("FRAG").as("supp2_type_with_stage"))
      .then(ref(rules, "fragment_designation").as("supp2_number_with_part"))
      .then(ref(rules, "supplement_third_part2")),
  );

  rule("identifier", () =>
    ref(rules, "working_programme")
      .or(ref(rules, "technical_group"))
      .or(ref(rules, "working_document"))
      .or(ref(rules, "legacy_supplement"))
      .or(ref(rules, "sheet_supplement_identifier"))
      .or(ref(rules, "sheet_identifier"))
      .or(ref(rules, "supplement_supplement_fragment_identifier"))
      .or(ref(rules, "supplement_supplement_fragment_code_identifier"))
      .or(ref(rules, "supplement_supplement_identifier"))
      .or(ref(rules, "standalone_supplement"))
      .or(ref(rules, "title_bearing_identifier"))
      .or(ref(rules, "supplement_fragment_identifier"))
      .or(ref(rules, "supplement_identifier"))
      .or(ref(rules, "identifier_copublishers")),
  );

  // --- technical group (committee identifiers, no document number) ---
  const tcType = str("JTC").or(str("JPC")).or(str("TC")).or(str("SC")).or(str("PC"));
  rule("technical_group_with_publisher", () =>
    ref(rules, "prefix_sole_publisher").then(ref(rules, "copublishers").maybe(), space)
      .then(
        literal(["CISPR"]).or(str("CIS").then(slash, upper))
          .or(tcType.then(space, digits, upper.repeat(0, Infinity)))
          .as("technical_committee")
          .then(
            slash.then(spaceQ, str("SC").then(space, digits, upper.repeat(0, Infinity))).as("subcommittee").maybe(),
          ),
      ),
  );
  rule("technical_group_bare", () =>
    literal(["CISPR"]).or(str("CIS").then(slash, upper))
      .or(tcType.then(space, digits, upper.repeat(0, Infinity)))
      .as("technical_committee")
      .then(
        slash.then(spaceQ, str("SC").then(space, digits, upper.repeat(0, Infinity))).as("subcommittee").maybe(),
      ),
  );
  rule("technical_group", () =>
    ref(rules, "technical_group_with_publisher").or(ref(rules, "technical_group_bare")),
  );

  rule("root", () => ref(rules, "identifier"));

  return rules;
}

export const iecWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "root",
};

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function iecWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(iecWorkerGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
