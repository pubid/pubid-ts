//! The iso worker engine (the pubid/pubid-ts#236 contract): a pure-TS
//! transcription of grammars/iso.parg (edition 2) — synchronous, no
//! `node:*` module, no wasm — for the worker entries, where the
//! artifact runtime's node:fs walk (and the lazy wasm init) cannot run.
//! Its captures are the artifact's DECLARED wire (the position-scoped
//! supplement layers supp_*, supp2_*, supp3_*, the ISO-R layer
//! isor_supp_*, the directives supplement dsupp_*, the bundle items
//! bs1_*, bs2_*, bs3_*, and the supplement base's base_edition), so the
//! shared delta in implementation.ts reads one flat shape on both
//! engines, and the codegen differential (pubid-grammar#164's parity
//! scaffold) pins this engine against the artifact on every corpus row.
//! The joint ISO|IDF twin stays a raw span (the artifact binds its
//! idf_* fields, the consumer delta reads neither — the ISO side
//! builds on both engines).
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
import { ISO_TYPED_STAGES } from "./stages.generated.js";
import type { SubstrateRuntime } from "./generated/substrate.js";

const SUPPLEMENT_TYPE_KEYS = ["amd", "cor", "suppl", "ext", "add"];

/** The DAM-family ballot stage codes (grammar table
 * typed_stages_ballots: PDAM, DAM, DAmd, FDAM, FDAmd, FPDAM — exactly
 * these entries' abbrs); the TYPE-first ballot branch stays scoped to
 * the ballot family. */
const BALLOT_STAGE_CODES = ["pdam", "damd", "fdamd", "fpdam"];

// The abbr-only spellings of the artifact's typed_stages table
// (`alt from_table "typed_stages" column "abbr"`): rows with no stage
// code behind them never join the generated registry, so the token
// list carries them by name.
const ABBR_ONLY_STAGE_TOKENS = ["WD Study"];

const DIRECTIVES_TOKENS = ["Directives Part", "Directives, Part", "Directives,", "Directives", "DIR"];
const DIRECTIVES_SUPPLEMENT_TOKENS = ["DIR SUP", "Supplement", "SUP"];

const ORGANIZATIONS = [
  "ISO", "IEC", "IEEE", "CIW", "SAE", "CIE", "ASME", "ASTM", "OECD", "HL7", "CEI", "UNDP",
];

const PUBLISHER_TOKENS = ["ISO/IEC", "ISO", "IEC", "JTC 1"];

const TC_TYPES = [
  "TC", "JTC", "PC", "IT", "CAB", "CASCO", "COPOLCO", "COUNCIL", "CPSG", "CS",
  "DEVCO", "GA", "GAAB", "INFCO", "ITN", "ISOlutions", "REMCO", "TMB", "TMBG",
  "WMO", "DMT", "JCG", "SGPM", "ATMG", "CCCC", "CCCC-TG", "JDMT", "JSAG",
  "JSCTF-TF", "JTCG", "JTCG-TF", "SAG_Acc", "SAG_CRMI", "SAG_CRMI_CG",
  "SAG_ESG", "SAG_ESG_CG", "SAG_MRS", "SAG_SF", "SAG_SF_CG", "SMCC", "STMG",
  "MENA_STAR",
];

const WG_TYPES = [
  "AG", "AhG", "WG", "JWG", "QC", "TF", "PPC", "CAG", "CSC", "ITSAG",
  "CSC/FIN", "CSC/NOM", "CSC/OVE", "CSC/SP", "CSC", "SF", "ITSG", "JAG",
  "JCTF", "JSG", "JTAG", "JTG",
];

function literalAlternation(tokens: string[]): P {
  const sorted = [...new Set(tokens)].filter((t) => t !== "").sort((a, b) => b.length - a.length);
  return sorted.map((t) => str(t)).reduce((a, b) => a.or(b));
}

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const spaceQ = space.maybe();
  const digit = match("[0-9]");
  const digits = digit.repeat(1, Infinity);
  const yearDigits = digit.repeat(4, 4);
  const monthDigits = digit.repeat(2, 2);
  const dayDigits = digit.repeat(2, 2);
  const dashChars = ["-", "‑", "‐"];
  const dash = literalAlternation(dashChars);

  rule("publisher", () => str("ISO").or(str("IEC")).as("publisher"));

  // The copublisher span captures AS TEXT (no inner capture): the
  // artifact binds the whole "/IEC/IEEE" span to the copublishers key,
  // and the worker wire reads the same flat string.
  rule("copublishers", () =>
    str("/").then(spaceQ, literalAlternation(ORGANIZATIONS)).repeat(0, Infinity).as("copublishers"),
  );

  // (:|dash)(-- undated | Y[-M[-D]]), all optional after the separator.
  const dateTail = (dateKey: string, undatedKey: string): P =>
    str(":")
      .or(dash)
      .then(
        str("--")
          .or(str("—"))
          .as(undatedKey)
          .or(
            yearDigits
              .then(dash.then(monthDigits).maybe(), dash.then(dayDigits).maybe())
              .as(dateKey),
          )
          .maybe(),
      );
  rule("date", () => dateTail("date", "undated_marker"));

  rule("number", () => digit.repeat(1, 5));

  // Modern "-A01", "-5-1-1" (space-tolerant) vs legacy "/6" (guarded
  // against supplement type names).
  rule("part_and_subpart", () =>
    dash
      .then(
        spaceQ,
        match("\\w").repeat(1, Infinity),
        dash.then(match("\\w").repeat(1, Infinity)).repeat(0, Infinity).maybe(),
      )
      .or(
        str("/").then(
          spaceQ,
          ref(rules, "supplement_type_with_stage").absent(),
          match("\\w").repeat(1, Infinity),
        ),
      ),
  );

  rule("number_with_part", () =>
    rules["number"]!.then(rules["part_and_subpart"]!.maybe()).as("number_with_part"),
  );

  rule("second_part", () =>
    rules["number_with_part"]!
      .then(str(".").then(digit.as("stage_iteration")).maybe())
      .then(spaceQ, rules["date"]!.maybe()),
  );

  rule("all_parts", () => str("(all parts)").as("all_parts"));

  const supplementTypeTokens = stageTokens(SUPPLEMENT_TYPE_KEYS);
  const baseStageTokens = [...stageTokens(), ...ABBR_ONLY_STAGE_TOKENS].filter(
    (t) => !supplementTypeTokens.includes(t),
  );

  rule("type_with_stage", () =>
    literalAlternation(baseStageTokens)
      .as("type_with_stage")
      .then(digit.as("stage_iteration").then(space).maybe()),
  );

  rule("supplement_type_with_stage", () =>
    literalAlternation(supplementTypeTokens).as("supp_type_with_stage"),
  );

  // (en,fr) or (E/F) — repeated captures joined.
  const languageBody = (languagesKey: string): P =>
    match("[a-z]")
      .repeat(1, Infinity)
      .then(str(",").maybe())
      .or(match("[EFARDS]").then(str("/").or(str(",")).maybe()))
      .repeat(0, Infinity)
      .as(languagesKey);
  rule("language", () => str("(").then(languageBody("languages"), str(")")));

  const editionBody = (editionKey: string): P =>
    literalAlternation(["Edition", "Ed.", "ED", "Ed"]).then(spaceQ, digits.maybe()).as(editionKey);
  rule("edition", () => editionBody("edition"));

  // The supplement base's edition captures under its own name so the
  // layer's own third_part edition is the top-level one (the artifact's
  // base_third_part_edition).
  rule("base_third_part_edition", () => spaceQ.then(editionBody("base_edition").maybe()));

  rule("third_part_edition", () => spaceQ.then(rules["edition"]!.maybe()));

  rule("third_part", () =>
    rules["third_part_edition"]!
      .then(rules["language"]!.maybe(), spaceQ, rules["all_parts"]!.maybe()),
  );

  rule("guide_prefix", () => str("Guide").or(str("GUIDE")));

  rule("prefix_with_copublishers", () =>
    str("ISO/R")
      .as("iso_r_prefix")
      .then(space)
      .or(rules["publisher"]!.then(spaceQ, rules["copublishers"]!.maybe())),
  );

  rule("identifier_copublishers_no_third", () =>
    rules["guide_prefix"]!
      .as("type_with_stage_fr")
      .then(space)
      .maybe()
      .then(
        rules["prefix_with_copublishers"]!.maybe(),
        spaceQ,
        str("/").maybe(),
        rules["type_with_stage"]!.maybe(),
        spaceQ,
        rules["second_part"]!,
        rules["third_part_edition"]!,
      ),
  );

  rule("identifier_copublishers", () =>
    rules["identifier_copublishers_no_third"]!.then(rules["third_part"]!),
  );

  // The supplement base: the plain front, but its edition captures as
  // base_edition (the layer's own third_part edition is the top-level
  // one) — the artifact's supplement_base_no_third.
  rule("supplement_base_no_third", () =>
    rules["guide_prefix"]!
      .as("type_with_stage_fr")
      .then(space)
      .maybe()
      .then(
        rules["prefix_with_copublishers"]!.maybe(),
        spaceQ,
        str("/").maybe(),
        rules["type_with_stage"]!.maybe(),
        spaceQ,
        rules["second_part"]!,
        rules["base_third_part_edition"]!,
      ),
  );

  // NSB-prefixed: FprISO… / WD/ISO…
  const nsbBody = () =>
    rules["publisher"]!
      .then(
        spaceQ,
        rules["copublishers"]!.maybe(),
        spaceQ,
        rules["type_with_stage"]!.maybe(),
        spaceQ,
        rules["second_part"]!,
        rules["third_part"]!,
      );
  rule("nsb_iso_identifier", () =>
    str("Fpr")
      .as("nsb_stage")
      .then(nsbBody())
      .or(str("WD").as("nsb_stage").then(str("/").as("nsb_stage_slash"), nsbBody())),
  );

  // TC documents: ISO/TC 184/SC 4/WG 3 N 123[:year]
  rule("tc_type", () => literalAlternation(TC_TYPES).as("tc_type"));
  rule("sc_type", () => str("SC/QC").or(str("SC")).as("sc_type"));
  rule("wg_type", () => literalAlternation(WG_TYPES).as("wg_type"));
  // Bare TC reference (pubid-iso#285): "184/SC 4/WG 12 N10291" — the
  // ISO/TC route without the ORIGINATOR prefix; the SC segment is
  // required so bare numbers cannot leak into the route. The optional
  // segments are single-atom rules: a trailing `.then(a, b).maybe()`
  // would leave the whole rule wrapped in one Maybe, whose undefined
  // match at the spine fails the parse instead of folding away.
  rule("tc_working_group_part", () =>
    str("/").then(rules["wg_type"]!, space, digits.as("wg_number")),
  );
  rule("tc_year_part", () => str(":").then(yearDigits.as("year")));
  rule("bare_tc_document", () =>
    digits.as("tc_number")
      .then(str("/"), rules["sc_type"]!, space, digits.as("sc_number"))
      .then(
        rules["tc_working_group_part"]!.maybe(),
        space,
        str("N"),
        spaceQ,
        digits.as("number"),
        rules["tc_year_part"]!.maybe(),
      ),
  );
  rule("tc_subcommittee_part", () =>
    str("/")
      .then(
        rules["sc_type"]!,
        space,
        digits.as("sc_number"),
        str("/"),
        rules["wg_type"]!,
        space,
        digits.as("wg_number"),
      )
      .or(str("/").then(rules["sc_type"]!, space, digits.as("sc_number"))),
  );
  rule("tc_document", () =>
    rules["publisher"]!.then(
      str("/").or(space),
      rules["tc_type"]!,
      space,
      digits.as("tc_number"),
      rules["tc_subcommittee_part"]!.maybe(),
      space,
      str("N"),
      spaceQ,
      digits.as("number"),
      str(":").then(yearDigits.as("year")).maybe(),
    ),
  );

  // JCGM 200:2008(F)
  rule("jcgm_identifier", () =>
    str("JCGM").as("publisher").then(space, rules["second_part"]!, rules["third_part"]!),
  );

  // Legacy ISO/R forms.
  rule("iso_r_second_part", () =>
    rules["number_with_part"]!
      .then(str(".").then(digit.as("stage_iteration")).maybe())
      .then(spaceQ, rules["date"]!.maybe()),
  );
  rule("iso_r_identifier", () =>
    str("ISO/R").as("iso_r_prefix").then(space, rules["iso_r_second_part"]!, rules["third_part"]!),
  );
  rule("iso_r_supplement_separator", () =>
    str("/").or(spaceQ.then(str("—"), spaceQ), space.then(str("-"), space)),
  );

  // The per-layer supplement machinery: each position-scoped name set
  // (the artifact's supplement_second_part[_2|_3] + date tails).
  const supplementSecondPart = (
    numberKey: string,
    iterationKey: string,
    dateKey: string,
    undatedKey: string,
  ): P =>
    rules["number_with_part"]!
      .as(numberKey)
      .then(str(".").then(digit.as(iterationKey)).maybe())
      .then(spaceQ, dateTail(dateKey, undatedKey).maybe());
  rule("supplement_second_part", () =>
    supplementSecondPart("supp_number_with_part", "supp_stage_iteration", "supp_date", "supp_undated_marker"),
  );
  rule("supp_date_tail", () => dateTail("supp_date", "supp_undated_marker"));
  rule("supplement_second_part_isor", () =>
    supplementSecondPart(
      "isor_supp_number_with_part",
      "isor_supp_stage_iteration",
      "isor_supp_date",
      "isor_supp_undated_marker",
    ),
  );
  rule("supplement_second_part2", () =>
    supplementSecondPart("supp2_number_with_part", "supp2_stage_iteration", "supp2_date", "supp2_undated_marker"),
  );
  rule("supplement_second_part3", () =>
    supplementSecondPart("supp3_number_with_part", "supp3_stage_iteration", "supp3_date", "supp3_undated_marker"),
  );

  // ISO/R supplement layer (isor_supp_* names).
  rule("iso_r_supplement_identifier", () =>
    str("ISO/R")
      .as("iso_r_prefix")
      .then(space, rules["iso_r_second_part"]!)
      .then(
        rules["iso_r_supplement_separator"]!,
        literalAlternation(supplementTypeTokens).as("isor_supp_type_with_stage"),
        spaceQ,
        rules["supplement_second_part_isor"]!.maybe(),
        rules["third_part"]!,
      ),
  );

  // Supplements (up to three levels): base + "/" + stage + tail.
  rule("supplement_identifier_no_third", () =>
    rules["supplement_base_no_third"]!.then(
      str("/"),
      rules["supplement_type_with_stage"]!,
      spaceQ
        .then(rules["supplement_second_part"]!)
        .or(str(".").then(digits.as("supp_number")))
        .or(spaceQ.then(rules["supp_date_tail"]!))
        .maybe(),
    ),
  );
  rule("supplement_identifier", () =>
    rules["supplement_identifier_no_third"]!.then(rules["third_part"]!),
  );

  // Second supplement layer (/Amd1:2018/Cor1:2019): supp2_* names.
  const supplementThirdPart = (
    editionKey: string,
    languagesKey: string,
    allPartsKey: string,
  ): P =>
    spaceQ
      .then(editionBody(editionKey).maybe())
      .then(str("(").then(languageBody(languagesKey), str(")")).maybe())
      .then(spaceQ)
      .then(str("(all parts)").as(allPartsKey).maybe());
  rule("supplement_third_part2", () =>
    supplementThirdPart("supp2_edition", "supp2_languages", "supp2_all_parts"),
  );
  rule("supplement_type_with_stage2", () =>
    literalAlternation(supplementTypeTokens).as("supp2_type_with_stage"),
  );
  rule("supplement_supplement_identifier", () =>
    rules["supplement_identifier_no_third"]!.then(
      str("/"),
      rules["supplement_type_with_stage2"]!,
      spaceQ
        .then(rules["supplement_second_part2"]!, rules["supplement_third_part2"]!)
        .or(str(".").then(digits.as("supp2_number"), rules["supplement_third_part2"]!)),
    ),
  );

  // Third supplement layer (/Cor1:2014 riding a two-level chain): supp3_*.
  rule("supplement_third_part3", () =>
    supplementThirdPart("supp3_edition", "supp3_languages", "supp3_all_parts"),
  );
  rule("supplement_type_with_stage3", () =>
    literalAlternation(supplementTypeTokens).as("supp3_type_with_stage"),
  );
  rule("supplement_supplement_supplement_identifier", () =>
    rules["supplement_supplement_identifier"]!.then(
      str("/"),
      rules["supplement_type_with_stage3"]!,
      spaceQ
        .then(rules["supplement_second_part3"]!, rules["supplement_third_part3"]!)
        .or(str(".").then(digits.as("supp3_number"), rules["supplement_third_part3"]!)),
    ),
  );

  // Directives.
  rule("directives_publisher_subgroup", () => str("JTC 1").as("subgroup"));
  rule("directives_part_and_subpart", () =>
    space.then(
      str("ISO").or(str("IEC")),
      str("/").absent(),
      space.then(str("SUP")).absent(),
    ),
  );
  rule("directives_number_with_part", () =>
    rules["number"]!
      .then(rules["directives_part_and_subpart"]!.maybe())
      .as("number_with_part"),
  );
  rule("directives_identifier_no_third", () =>
    rules["prefix_with_copublishers"]!
      .then(
        spaceQ,
        rules["directives_publisher_subgroup"]!.then(space).maybe(),
        literalAlternation(DIRECTIVES_TOKENS).as("type_with_stage"),
        space.then(rules["directives_publisher_subgroup"]!, space.then(str("SUP")).absent()).maybe(),
        space
          .then(rules["directives_number_with_part"]!)
          .maybe()
          .then(str(":").then(rules["date"]!).maybe())
          .maybe(),
      ),
  );
  rule("directives_identifier", () =>
    rules["directives_identifier_no_third"]!
      .then(rules["third_part"]!.maybe(), spaceQ, rules["date"]!.maybe()),
  );

  // Non-bundled directives supplement (ISO/IEC DIR 1 IEC SUP): dsupp_*.
  rule("dsupp_publisher", () => literalAlternation(PUBLISHER_TOKENS).as("dsupp_publisher"));
  rule("dsupp_date_tail", () => dateTail("dsupp_date", "dsupp_undated_marker"));
  rule("directives_supplement_part_no_third", () =>
    space
      .maybe()
      .then(str("--"), spaceQ, str("Consolidated"), space)
      .maybe()
      .then(
        rules["dsupp_publisher"]!,
        space.then(literalAlternation(DIRECTIVES_SUPPLEMENT_TOKENS).as("dsupp_type_with_stage")),
        rules["dsupp_date_tail"]!.maybe(),
      ),
  );
  rule("dsupp_edition", () => editionBody("dsupp_edition"));
  rule("dsupp_language", () => str("(").then(languageBody("dsupp_languages"), str(")")));
  rule("directives_supplement_part", () =>
    rules["directives_supplement_part_no_third"]!
      .then(spaceQ, rules["dsupp_edition"]!.maybe())
      .then(rules["dsupp_language"]!.maybe())
      .then(spaceQ)
      .then(str("(all parts)").as("dsupp_all_parts").maybe()),
  );
  rule("directives_supplement_identifier", () =>
    rules["directives_identifier_no_third"]!.then(spaceQ, rules["directives_supplement_part"]!),
  );

  // Bundled directives ("DIR 1:2022 + IEC SUP:2022"): each bundle item
  // captures into its position-scoped prefix (bs1_*, bs2_*, bs3_*).
  const bundledSupplement = (n: 1 | 2 | 3): P =>
    str("+ ")
      .then(
        spaceQ.then(str("--"), spaceQ, str("Consolidated"), space).maybe(),
        literalAlternation(PUBLISHER_TOKENS).as(`bs${n}_publisher`),
        space.then(
          literalAlternation(DIRECTIVES_SUPPLEMENT_TOKENS).as(`bs${n}_type_with_stage`),
        ),
        dateTail(`bs${n}_date`, `bs${n}_undated_marker`).maybe(),
      );
  rule("bundled_supplement1", () => bundledSupplement(1));
  rule("bundled_supplement2", () => bundledSupplement(2));
  rule("bundled_supplement3", () => bundledSupplement(3));
  rule("directives_base_document", () =>
    rules["directives_identifier_no_third"]!
      .then(rules["third_part"]!.then(spaceQ).maybe())
      .then(rules["date"]!.then(spaceQ).maybe()),
  );
  rule("directives_bundled_identifier", () =>
    rules["directives_base_document"]!.then(
      rules["bundled_supplement1"]!,
      rules["bundled_supplement2"]!.maybe(),
      rules["bundled_supplement3"]!.maybe(),
    ),
  );
  rule("directives_identifiers", () =>
    rules["directives_bundled_identifier"]!.or(
      rules["directives_supplement_identifier"]!,
      rules["directives_identifier"]!,
    ),
  );

  // Joint ISO|IDF — the twin stays a raw span (the artifact binds its
  // idf_* fields; the consumer delta reads neither — the ISO side
  // builds on both engines).
  rule("idf_identifier", () => match("[^|]").repeat(1, Infinity).as("idf_raw"));
  rule("joint_identifier", () =>
    rules["supplement_base_no_third"]!
      .then(spaceQ, str("|"), spaceQ, rules["idf_identifier"]!)
      .as("joint_identifier"),
  );

  // Historic TYPE-first ballot faces (decode-to-modern, owner ruling
  // 2026-11-12): the DAM-family token in TYPE position — "ISO/IEC FDAM 1
  // 14496-12:2004", "ISO/PDAM 19973-2" — and the space-attached ballot
  // face "ISO 15877-5:2009 FDAM 1". Both branches sit LAST in the
  // identifier alternation, so they are purely additive: every face an
  // earlier branch parses keeps its exact parse. The ballot token
  // captures as ballot_type_with_stage; a number on the TYPE token is
  // space-bounded (ballot_number) so "PDAM 19973-2" keeps 19973 in the
  // base; an on-base stamp's number/date capture as ballot_stamp_* (the
  // stamp token itself matches uncaptured — the ballot's stage comes
  // from the TYPE token and the decode keeps no spelling). The builder
  // folds the captures into ONE amendment layer over the whole base, the
  // number taken from the TYPE token, the stamp, or the implied 1.
  const ballotStageTokens = ISO_TYPED_STAGES
    .filter((st) => BALLOT_STAGE_CODES.includes(st.code))
    .flatMap((st) => st.abbr);
  const ballotTypeAlt = literalAlternation(ballotStageTokens).as("ballot_type_with_stage");

  rule("ballot_type_with_stage", () => ballotTypeAlt);

  // An on-base stamp riding a ballot face ("/Amd 9:2001", "/Amd.1",
  // "/Am1:2006"): it carries the amendment's number and ballot date
  // while its own token letters are decode-away (matched uncaptured).
  rule("ballot_stamp", () =>
    str("/")
      .then(literalAlternation(supplementTypeTokens))
      .then(
        spaceQ
          .then(digit.repeat(1, 5).as("ballot_stamp_number"))
          .then(spaceQ, dateTail("ballot_stamp_date", "ballot_stamp_undated_marker").maybe())
          .or(str(".").then(digits.as("ballot_stamp_dot_number"))),
      ),
  );
  // "ISO/IEC FDAM 1 14496-12:2004", "ISO/PDAM 19973-2": the ballot
  // token first, then the base kept whole. The TYPE-token number is
  // space-bounded on both sides — mandatory trailing space — so
  // "PDAM 19973-2" cannot read 19973 as the ballot number: with no
  // second space the group backtracks and 19973 parses in second_part.
  rule("ballot_supplement_identifier", () =>
    rules["prefix_with_copublishers"]!
      .then(
        spaceQ,
        str("/").maybe(),
        ballotTypeAlt,
        space.then(digit.repeat(1, Infinity).as("ballot_number")).then(space).maybe(),
        spaceQ,
        rules["type_with_stage"]!.maybe(),
        spaceQ,
        rules["second_part"]!,
        rules["ballot_stamp"]!.maybe(),
      ),
  );

  // The space-attached ballot face: "ISO 15877-5:2009 FDAM 1" — the
  // base designation first, then the ballot token attached by a space.
  // The base front is inlined (not supplement_base_no_third): that
  // rule ends in base_third_part_edition, whose own optional space
  // would consume the separator the ballot token needs. No base
  // edition is served here — none of the stored or owner-cited ballot
  // faces carries one.
  rule("ballot_space_supplement_identifier", () =>
    rules["guide_prefix"]!
      .as("type_with_stage_fr")
      .then(space)
      .maybe()
      .then(
        rules["prefix_with_copublishers"]!.maybe(),
        spaceQ,
        str("/").maybe(),
        rules["type_with_stage"]!.maybe(),
        spaceQ,
        rules["second_part"]!,
        space,
        ballotTypeAlt,
        space.then(digit.repeat(1, Infinity).as("ballot_number")).maybe(),
      ),
  );

  rule("identifier", () =>
    rules["bare_tc_document"]!.or(
      rules["nsb_iso_identifier"]!,
      rules["tc_document"]!,
      rules["directives_identifiers"]!,
      rules["jcgm_identifier"]!,
      rules["iso_r_supplement_identifier"]!,
      rules["iso_r_identifier"]!,
      rules["supplement_supplement_supplement_identifier"]!,
      rules["supplement_supplement_identifier"]!,
      rules["supplement_identifier"]!,
      rules["joint_identifier"]!,
      rules["identifier_copublishers"]!,
      // The historic ballot faces go last — purely additive branches
      // (an input an earlier member parses keeps that parse).
      rules["ballot_supplement_identifier"]!,
      rules["ballot_space_supplement_identifier"]!,
    ),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const isoWorkerGrammar: Grammar = {
  rules: buildRules(),
  root: "root",
};

// The artifact's declared wire for the identifier entry (the binding
// table of artifacts/iso.json): the flat keys the node lane's bound
// map carries, so the shared delta reads one shape on both engines.
const DECLARED_CAPTURES = new Set([
  "publisher", "publisher_name", "copublishers", "type_with_stage",
  "type_with_stage_fr", "base_edition", "nsb_stage", "nsb_stage_slash",
  "iso_r_prefix", "number_with_part", "stage_iteration", "date",
  "undated_marker", "edition", "languages", "all_parts", "year",
  "tc_type", "tc_join", "tc_number", "sc_type", "sc_number", "wg_type",
  "wg_number", "number", "subgroup", "supp_type_with_stage",
  "supp_number_with_part", "supp_stage_iteration", "supp_number",
  "supp_date", "supp_undated_marker", "supp2_type_with_stage",
  "supp2_number_with_part", "supp2_stage_iteration", "supp2_number",
  "supp2_date", "supp2_undated_marker", "supp2_edition", "supp2_languages",
  "supp2_all_parts", "supp3_type_with_stage", "supp3_number_with_part",
  "supp3_stage_iteration", "supp3_number", "supp3_date",
  "supp3_undated_marker", "supp3_edition", "supp3_languages",
  "supp3_all_parts", "isor_supp_type_with_stage",
  "isor_supp_number_with_part", "isor_supp_stage_iteration",
  "isor_supp_date", "isor_supp_undated_marker", "dsupp_publisher",
  "dsupp_type_with_stage", "dsupp_date", "dsupp_undated_marker",
  "dsupp_edition", "dsupp_languages", "dsupp_all_parts", "bs1_publisher",
  "bs1_type_with_stage", "bs1_date", "bs1_undated_marker", "bs2_publisher",
  "bs2_type_with_stage", "bs2_date", "bs2_undated_marker", "bs3_publisher",
  "bs3_type_with_stage", "bs3_date", "bs3_undated_marker", "ballot_type_with_stage",
  "ballot_number", "ballot_stamp_number", "ballot_stamp_dot_number",
  "ballot_stamp_date", "ballot_stamp_undated_marker",
]);

/** The matched text of one capture's tree: strings join, wrapper
 * objects recurse, arrays concatenate in order. */
function captureText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(captureText).join("");
  if (value !== null && typeof value === "object") {
    let out = "";
    for (const item of Object.values(value as Record<string, unknown>)) {
      out += captureText(item);
    }
    return out;
  }
  return value === undefined || value === null ? "" : String(value);
}

/** The artifact's binding law over the pure-TS tree: every declared
 * capture collects its matched text into the flat wire the shared
 * delta reads (the same shape the wasm bound map carries). A declared
 * capture binds its WHOLE span — the engine does not re-bind inner
 * captures inside a bound span, so the walk does not recurse into one. */
function flattenToWire(tree: unknown, into: Record<string, string> = {}): Record<string, string> {
  if (Array.isArray(tree)) {
    for (const item of tree) flattenToWire(item, into);
    return into;
  }
  if (tree !== null && typeof tree === "object") {
    for (const [key, value] of Object.entries(tree as Record<string, unknown>)) {
      if (DECLARED_CAPTURES.has(key)) {
        const text = captureText(value);
        if (text !== "") into[key] = text;
        continue;
      }
      flattenToWire(value, into);
    }
  }
  return into;
}

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side;
 * the declared render/derive specs evaluate in the substrate itself). */
export function isoWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return flattenToWire(parseGrammar(isoWorkerGrammar, input) as TreeObject);
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
