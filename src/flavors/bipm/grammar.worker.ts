//! The bipm worker engine (pubid/pubid-ts#236 contract): the pure-TS
//! transcription of grammars/bipm.parg — synchronous, no `node:*`
//! module, no wasm — for the worker entries, where the artifact
//! runtime's node:fs walk (and the lazy wasm init) cannot run. Its
//! captures are the artifact's DECLARED wire (the family wrappers bind
//! raw beside the flat leaves — the same shape parseAndBind produces),
//! so the shared delta in implementation.ts reads one shape on both
//! engines, and the codegen differential (pubid-grammar#164's parity
//! scaffold) pins this engine against the artifact on every corpus row.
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
import { PARSEABLE_GROUPS, TYPE_CODES, TYPE_NAME_EN, TYPE_NAME_FR } from "./model.js";

/** Longest-first literal alternation, so "CCTF" beats "CCT". */
function alternation(tokens: string[]): P {
  const sorted = [...tokens].sort((a, b) => b.length - a.length);
  return sorted.map((t) => str(t)).reduce((a, b) => a.or(b));
}

function buildRules(): Record<string, P> {
  const rules: Record<string, P> = {};
  const rule = (name: string, build: () => P) => {
    rules[name] = build();
  };
  const space = str(" ");
  const digits = match("[0-9]").repeat(1, Infinity);
  const alnum = match("[0-9A-Za-z]").repeat(1, Infinity);

  rule("number", () =>
    digits.then(str("-").then(digits).repeat(0, Infinity)).as("number"),
  );
  rule("year", () => match("[0-9]").repeat(4, 4).as("year"));
  // Two-letter consumer codes first, so "EN" is never a bare "E".
  const lang = () => alternation(["EN", "FR", "E", "F"]).as("language");
  rule("year_paren", () =>
    str("(").then(
      rules["year"]!,
      str(", ").then(lang()).maybe(),
      str(")"),
    ),
  );
  rule("year_paren_nolang", () => str("(").then(rules["year"]!, str(")")));

  rule("group", () => alternation(PARSEABLE_GROUPS).as("group"));
  rule("type_abbrev", () => alternation([...TYPE_CODES]).as("type_word"));
  rule("type_name_en", () =>
    alternation([...new Set([...Object.values(TYPE_NAME_EN), "Declaration"])]).as("type_word"),
  );
  rule("type_name_fr", () =>
    alternation([...new Set([...Object.values(TYPE_NAME_FR), "Déclaration"])]).as("type_word"),
  );
  const connective = () => str("de la").or(str("du"));
  const ordinal = () => str("st").or(str("nd"), str("rd"), str("th"));
  const meetingWordFr = () => str("Réunion").or(str("réunion"));

  // The trailing date is optional so "CCTF REC 2" parses date-less. The
  // appendix/annex complement tail ("CIPM DECN 112 A3.5 (2022, F)")
  // rides the number: "A" + digits [ "." + digits ].
  rule("committee_short", () =>
    rules["group"]!
      .then(
        space,
        rules["type_abbrev"]!,
        space.then(
          rules["number"]!,
          space
            .then(
              str("A").then(digits.as("appendix"), str(".").then(digits.as("annex")).maybe()),
            )
            .maybe(),
        ).maybe(),
        space.then(rules["year_paren"]!).maybe(),
      )
      .as("committee_short"),
  );
  // The publisher-prefixed decision form the corpus cites
  // ("BIPM DECN CIPM/101-1 (2012, EN)"): a literal BIPM publisher lead,
  // the outcome type, then the body-qualified resource-specific-id
  // "{body}/{id}". It names the same document as the unprefixed
  // "<body> <TYPE> <id>" form, so the builder dispatches it through the
  // same CommitteeDocument path.
  rule("committee_prefixed", () =>
    str("BIPM")
      .then(
        space,
        rules["type_abbrev"]!,
        space,
        rules["group"]!,
        str("/"),
        rules["number"]!,
        space.then(rules["year_paren"]!).maybe(),
      )
      .as("committee_prefixed"),
  );
  rule("committee_long_en", () =>
    rules["group"]!
      .then(
        space,
        rules["type_name_en"]!,
        space.then(rules["number"]!).maybe(),
        space.then(rules["year_paren_nolang"]!).maybe(),
      )
      .as("committee_long_en"),
  );
  rule("committee_long_fr", () =>
    rules["type_name_fr"]!
      .then(
        space.then(rules["number"]!).maybe(),
        space,
        connective(),
        space,
        rules["group"]!,
        space.then(rules["year_paren_nolang"]!).maybe(),
      )
      // The corpus-cited French body-qualified form ("Décision
      // CIPM/101-1 (2012)").
      .or(
        rules["type_name_fr"]!.then(
          space,
          rules["group"]!,
          str("/"),
          rules["number"]!,
          space.then(rules["year_paren_nolang"]!).maybe(),
        ),
      )
      .as("committee_long_fr"),
  );
  // Loose consumer form: a French type name in group-leading order.
  rule("committee_group_fr", () =>
    rules["group"]!
      .then(
        space,
        rules["type_name_fr"]!,
        space.then(rules["number"]!).maybe(),
        space.then(rules["year_paren_nolang"]!).maybe(),
      )
      .as("committee_long_fr"),
  );
  // Bare MRA form: group + number, no type word ("CIPM 2005-06").
  rule("committee_bare", () =>
    rules["group"]!
      .then(
        space,
        rules["number"]!,
        space.then(rules["year_paren"]!).maybe(),
      )
      .as("committee_bare"),
  );

  rule("meeting_en", () =>
    rules["group"]!
      .then(space, rules["number"]!, ordinal(), space, str("Meeting"), space.then(rules["year_paren"]!).maybe())
      .or(
        rules["group"]!.then(
          space,
          str("Meeting"),
          space,
          rules["number"]!,
          space.then(rules["year_paren"]!).maybe(),
        ),
      )
      // The double-dash consumer spellings ("CGPM -- Meeting 1 (1889)").
      .or(
        rules["group"]!.then(
          space,
          str("--"),
          space,
          rules["number"]!,
          ordinal(),
          space,
          str("Meeting"),
          space.then(rules["year_paren"]!).maybe(),
        ),
      )
      .or(
        rules["group"]!.then(
          space,
          str("--"),
          space,
          str("Meeting"),
          space,
          rules["number"]!,
          space.then(rules["year_paren"]!).maybe(),
        ),
      )
      .as("meeting_en"),
  );
  rule("meeting_fr", () =>
    rules["group"]!
      .then(space, rules["number"]!, str("<sup>e</sup>"), space, str("réunion"), space.then(rules["year_paren"]!).maybe())
      .or(
        rules["group"]!.then(
          space,
          rules["number"]!,
          str("e"),
          space,
          meetingWordFr(),
          space.then(rules["year_paren"]!).maybe(),
        ),
        rules["group"]!.then(
          space,
          meetingWordFr(),
          space,
          rules["number"]!,
          space.then(rules["year_paren"]!).maybe(),
        ),
      )
      .as("meeting_fr"),
  );

  rule("metrologia", () =>
    str("Metrologia")
      .then(
        space
          .then(
            digits.as("volume"),
            space
              .then(
                alnum.as("issue"),
                space.then(alnum.as("article")).maybe(),
              )
              .maybe(),
          )
          .maybe(),
      )
      .as("metrologia"),
  );

  rule("edition", () => digits.then(str("e")).as("edition"));
  rule("version", () => str("v").then(match("[0-9.]").repeat(1, Infinity)).as("version"));
  rule("years", () => digits.then(str("/").then(digits).maybe()).as("years"));
  rule("si_brochure", () =>
    // The guide's French publication identifier leads with
    // "Brochure sur le SI" instead of the English brochure name; all
    // three leads render in the canonical "BIPM SI Brochure …" spelling.
    str("BIPM SI Brochure")
      .or(str("SI Brochure"))
      .or(str("Brochure sur le SI"))
      .then(
        space,
        str("sur le SI").then(space).maybe(),
        rules["edition"]!,
        // The version and the trailing parenthetical are optional (the
        // guide's language-independent form "SI Brochure 9e (2019, E)";
        // the year-less editions "BIPM SI Brochure 9e" and "… (E)" must
        // re-parse as canonically rendered, pubid#694 ruling R1).
        space.then(rules["version"]!).maybe(),
        space
          .then(
            str("(")
              .then(rules["years"]!, str(", ").then(lang()).maybe(), str(")"))
              .or(str("(").then(lang(), str(")"))),
          )
          .maybe(),
      )
      .as("si_brochure"),
  );
  // The corpus-cited ordinal-edition spelling ("SI Brochure 9th edition
  // (2019)") normalizes the English ordinal onto the canonical "9e".
  rule("si_brochure_ordinal_edition", () =>
    str("SI Brochure")
      .then(
        space,
        digits.then(ordinal()).as("ordinal_edition"),
        space,
        str("edition"),
        space.then(rules["year_paren"]!).maybe(),
      )
      .as("si_brochure_ordinal_edition"),
  );

  // The unmerged si-brochure-id proposal's bare-number edition spellings
  // ("SI Brochure 9", "SI Brochure 9 (E)", "SI Brochure 9 (2024) (F)"):
  // the edition carries no trailing "e", and the year and the language
  // may each sit in their own parentheses (pubid#694 ruling R1). A
  // parse-in alias of the canonical "9e" edition — the builder appends
  // the "e" the proposal drops.
  rule("si_brochure_bare_edition", () =>
    str("SI Brochure")
      .then(
        space,
        digits.as("bare_edition"),
        space.then(str("("), rules["years"]!, str(")")).maybe(),
        space.then(str("("), lang(), str(")")).maybe(),
      )
      .as("si_brochure_bare_edition"),
  );

  rule("brochure_variant", () =>
    str("Appendix")
      .then(space, digits)
      .or(str("Concise"), str("FAQ"))
      .as("variant"),
  );
  rule("si_brochure_variant", () =>
    str("BIPM SI Brochure")
      .or(str("SI Brochure"))
      .then(space, rules["brochure_variant"]!)
      .as("si_brochure_variant"),
  );
  rule("si_brochure_section", () =>
    str("BIPM SI Brochure")
      .or(str("SI Brochure"))
      .then(space.then(str("Part"), space, digits.as("part")).maybe())
      .as("si_brochure_section"),
  );

  // Shared "Appendix N [Annex N] Part N[.M]" tail of MEPs and guides.
  rule("appendix_part", () =>
    str("Appendix").then(
      space,
      digits.as("appendix"),
      space.then(str("Annex"), space, digits.as("annex")).maybe(),
      space,
      str("Part"),
      space,
      digits.then(str(".").then(digits).maybe()).as("part"),
    ),
  );

  rule("mep_code", () => match("[0-9A-Za-z]").repeat(1, Infinity).as("mep_code"));
  rule("report_code", () =>
    str("BIPM-").then(digits, str("/"), digits).as("report_code"),
  );
  const mepBody = () =>
    str("SI MEP").then(space, rules["mep_code"]!).or(
      str("Rapport").then(space, rules["report_code"]!),
    );
  rule("mep", () =>
    str("BIPM")
      .then(space, mepBody(), space, rules["appendix_part"]!)
      .or(mepBody())
      .as("mep"),
  );

  rule("guide_kind", () => str("MeP").or(str("RSI")).as("guide_kind"));
  const guideBody = () =>
    rules["group"]!.then(
      str("-GD-"),
      rules["guide_kind"]!,
      str("-"),
      digits.as("number"),
    );
  rule("guide", () =>
    str("BIPM")
      .then(space, guideBody(), space, rules["appendix_part"]!)
      .or(guideBody())
      .as("guide"),
  );

  rule("group_leading", () =>
    rules["meeting_en"]!.or(
      rules["meeting_fr"]!,
      rules["committee_short"]!,
      rules["committee_long_en"]!,
      rules["committee_group_fr"]!,
      rules["committee_bare"]!,
    ),
  );

  rule("identifier", () =>
    rules["metrologia"]!.or(
      rules["si_brochure"]!,
      rules["si_brochure_variant"]!,
      rules["si_brochure_section"]!,
      rules["si_brochure_ordinal_edition"]!,
      rules["si_brochure_bare_edition"]!,
      rules["mep"]!,
      rules["guide"]!,
      rules["committee_long_fr"]!,
      rules["committee_prefixed"]!,
      rules["group_leading"]!,
    ),
  );
  rule("root", () => rules["identifier"]!);
  return rules;
}

export const bipmGrammar: Grammar = { rules: buildRules(), root: "root" };

/** The worker engine as a substrate runtime: parse only (the artifact's
 * other services — materialize/render/derive/tests — stay engine-side). */
export function bipmWorkerRuntime(): SubstrateRuntime {
  return {
    parseAndBind(input: string): Record<string, unknown> | null {
      try {
        return parseGrammar(bipmGrammar, input) as TreeObject;
      } catch (err) {
        if (err instanceof ParseFailed) return null;
        throw err;
      }
    },
  };
}
