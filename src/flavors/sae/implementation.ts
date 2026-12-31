//! The sae semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder — lib/pubid/sae/builder.rb's
//! segment-to-attribute decisions. The grammar only segments the code;
//! what a letter tail means (a revision, the metric M of a J report, a
//! digital-annex DA) and which spelling of the type is printed is
//! decided here, which owns the type table (SaeType.TYPES). Pure — no
//! `node:*` module, no engine import — so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of sae.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { SaeDate, SaeIdentifier, SaeType } from "./model.js";

/** lib/pubid/sae/builder.rb#refuse. */
function refuse(what: string): never {
  throw new Error(`SAE identifier with ${what} is not supported`);
}

function s(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  const text = String(v);
  return text.length > 0 ? text : undefined;
}

/** A one-letter tail is the revision (AMS4121J, AS22520/45A), except the
 * M of a J or JA report, which marks the metric document (J174M) and
 * stays in the number (Builder#revision_letter?). */
function revisionLetter(abbr: string, tail: string): boolean {
  if (tail.length !== 1) return false;
  return !(tail === "M" && SaeType.METRIC_SUFFIX.has(abbr));
}

/** The spellings the baked 0.3.0 grammar cannot read, rewritten to the
 * canonical spelling it does (lib/pubid/sae/identifiers/base.rb
 * self.preparse, pubid#941). Every one is the same document printed
 * another way, so the identity is unchanged and the canonical spelling
 * is what `to_s` renders:
 *
 * - The joint ANSI Z26.1 spelling of the J3097 glazing standard: SAE's
 *   own product code is `SAEJ3097/ANSIZ26.1_202604`, where the code's
 *   canonical form is J3097Z26_202604 (both sit in MOBILUS's codes[]).
 * - The numeric series: `SAE1007A` (the MOBILUS product code) and the
 *   storefront's `SAE 1007A:2024` print the number with no family
 *   token. The canonical spelling carries the "SAE" family token the
 *   way the DOI-derived `SAE SAE1007A` does (the wave-4 TYPES row).
 * - The welded publisher mark of the BSI storefront's alternate
 *   designators (`SAEJ1349_202511:2025`, `SAEAS 1007M:2022`,
 *   `SAEAMS C27725E:2025`): the grammar requires the space after the
 *   SAE mark.
 * - The AS Amendment Record tail `AS12810AR-6`: the grammar's capture
 *   order (number, dash, tail) cannot print a dash after a tail, so
 *   the two segments are swapped (`AS12810-6AR`) and the builder puts
 *   them back in printed order (attributesFor). */
const JOINT_J3097_ANSI = /^SAE ?J3097\/ANSIZ26\.1/;
const GLUED_NUMERIC = /^SAE ?(?=\d)/;
const GLUED_MARK = /^SAE(?=[A-Z])/;
const AMENDMENT_RECORD = /^(SAE )AS ?(\d+)AR-(\d+)(?=[_:]|$)/;
// relaton-data-bsi#2 / pubid-grammar#226 — the catalogue's residual SAE
// spellings normalized to the canonical form.
const GEIAS_STD = /^SAE GEIAS E(\d{4})\b/;
const AIR_TWO_DIGIT_YEAR = /^(SAE AIR \d+[A-Z]*):(\d{2})$/;
const JSTD_STABILISED = "SAE JSTD016_1995:2015";
const ANSI_SPACED = /^SAE ANSI (?=[A-Z])/;

export function preparseSae(input: string): string {
  let string = input.replace(JOINT_J3097_ANSI, "SAE J3097Z26");
  string = string.replace(GLUED_NUMERIC, "SAE SAE");
  string = string.replace(GLUED_MARK, "SAE ");
  string = string.replace(GEIAS_STD, "SAE GEIA-STD-$1");
  if (string === JSTD_STABILISED) string = "SAE STD016:2015";
  string = string.replace(AIR_TWO_DIGIT_YEAR, "$1:20$2");
  string = string.replace(ANSI_SPACED, "SAE ANSI");
  return string.replace(AMENDMENT_RECORD, "$1AS$2-$3AR");
}

/** attributes_for: type/number, then dash, tail, part, amendment, date —
 * each decision depends on the family. The 0.3.0 wire keys (grammar
 * 0.3.0, relaton-data-sae#5) ride beside them: the certified-power
 * project code, the keyed supplement, the AMS material part, the
 * appendix of the parent, the part's section and the non-date
 * underscore mark — every segment prints through designation() in the
 * grammar's order. */
function attributesFor(data: Record<string, unknown>): Record<string, unknown> {
  const typeSpelling = String(data["type"] ?? "");
  // The type table canonicalizes its own families; a legacy lettered
  // family or a certified-power manufacturer code (AE4L, CPGM, …) has
  // no canonical spelling — the captured form IS the printed one.
  const abbr = SaeType.canonical(typeSpelling) ?? typeSpelling;
  const attrs: Record<string, unknown> = {
    type: new SaeType({ abbr }),
    number: String(data["number"] ?? ""),
  };

  // A certified-power programme code (CPGM1_07LH6_LC9): J1349 "Certified
  // Power" data, one record per certified product, so the underscored
  // code folds into `number` and every product keeps its own bucket
  // (Builder#apply_programme_code — the gem declares no project_code
  // attribute; the corpus hash carries only the folded number).
  const projectCode = s(data["project_code"]);
  if (projectCode !== undefined) attrs["number"] = `${attrs["number"]}_${projectCode}`;

  // An AS Amendment Record (AS12810AR-6, AS12840AR-5): the AR suffix
  // prints before the dash number, where the grammar's capture order
  // (number, dash, tail) cannot reach. The pre-parse hands it over as
  // AS12810-6AR; put the printed order back — number "12810AR-6", which
  // the renderer prints verbatim, so the designation is its own fixed
  // point and every record keeps its own index bucket
  // (Builder#amendment_record?).
  const dash = s(data["dash"]);
  const tail = s(data["tail"]);
  const amendmentRecord = abbr === "AS" && tail === "AR" && dash !== undefined;
  if (amendmentRecord) {
    attrs["number"] = `${attrs["number"]}${tail}-${dash}`;
  } else if (dash !== undefined) {
    // A dash is a USCAR revision (USCAR2-6); in every other family it is
    // part of the number (J1939-71, EIA649-2) (Builder#apply_dash).
    if (SaeType.DASH_REVISION.has(abbr ?? "")) attrs["revision"] = dash;
    else attrs["number"] = `${attrs["number"]}-${dash}`;
  }

  // An AMS material part written with an underscore and no date
  // (AMS03_28PT1, AMS03_28PT1A) — the segment prints as _<nn>PT<k>[<rev>].
  const materialNumber = s(data["material_number"]);
  if (materialNumber !== undefined) {
    attrs["material_number"] = materialNumber;
    attrs["material_part"] = s(data["material_part"]);
    const materialRevision = s(data["material_part_revision"]);
    if (materialRevision !== undefined) attrs["material_part_revision"] = materialRevision;
  }

  // An appendix of the parent document (AS9000-APPNDX1A).
  const appendix = s(data["appendix"]);
  if (appendix !== undefined) {
    attrs["appendix"] = appendix;
    const appendixRevision = s(data["appendix_revision"]);
    if (appendixRevision !== undefined) attrs["appendix_revision"] = appendixRevision;
  }

  // A supplement keyed on its parent (AS1339SUP1A); a bare SUP with no
  // number stays a tail, as before.
  const supplement = s(data["supplement"]);
  if (!amendmentRecord && supplement !== undefined) {
    attrs["supplement"] = supplement;
    const supplementRevision = s(data["supplement_revision"]);
    if (supplementRevision !== undefined) attrs["supplement_revision"] = supplementRevision;
  }

  // A longer tail names another document (J1939DA, J2735SET) and stays
  // in the number; a revision letter before a part or after a dash
  // revision is refused (Builder#apply_tail).
  if (!amendmentRecord && tail !== undefined) {
    if (!revisionLetter(abbr ?? "", tail)) {
      attrs["number"] = `${attrs["number"]}${tail}`;
    } else if (s(data["part"]) !== undefined || attrs["revision"] !== undefined) {
      refuse(`a revision letter ${tail} before a part or after a dash revision`);
    } else {
      attrs["revision"] = tail;
    }
  }

  // A one-letter part tail is the part document's revision
  // (AS22520/45A); a longer one joins the part (Builder#apply_part).
  const part = s(data["part"]);
  if (part !== undefined) {
    attrs["part"] = part;
    const partTail = s(data["part_tail"]);
    if (partTail !== undefined) {
      if (partTail.length === 1) attrs["revision"] = partTail;
      else attrs["part"] = `${part}${partTail}`;
    }
    // A section of a slash part (ARP4102/5SECT1) — an alternative of
    // the part's letter tail: when it binds, part_tail is absent.
    const section = s(data["section"]);
    if (section !== undefined) attrs["section"] = section;
  }

  const amendment = s(data["amendment"]);
  if (amendment !== undefined) attrs["amendment"] = amendment;

  // A non-date underscore mark (AS5684_ASCII, ARP4754A_PL_009).
  const mark = s(data["mark"]);
  if (mark !== undefined) attrs["mark"] = mark;

  // The wave-4 dot suffix (ISO/SAE21434.D1).
  const dotMark = s(data["dot_mark"]);
  if (dotMark !== undefined) attrs["dot_mark"] = dotMark;

  const year = s(data["year"]);
  if (year !== undefined) {
    const monthRaw = s(data["month"]);
    const month = monthRaw !== undefined ? Number(monthRaw) : undefined;
    if (month !== undefined && !(1 <= month && month <= 12)) {
      refuse(`month ${monthRaw}`);
    }
    attrs["date"] = new SaeDate({ year, month });
  }

  // The reaffirmation ("(R07)", "(R2022)") and the supersession
  // ("(S2024)") each name another edition of the record, so each is
  // identity (Builder#attributes_for).
  const reaffirmation = s(data["reaffirmation"]);
  if (reaffirmation !== undefined) attrs["reaffirmation"] = reaffirmation;

  const supersession = s(data["supersession"]);
  if (supersession !== undefined) attrs["supersession"] = supersession;

  return attrs;
}

/** Builder.build: the attributes feed the Identifier constructor
 * directly (lib/pubid/sae/builder.rb — Identifier.new(**attributes)),
 * so the components the delta constructs (SaeType, SaeDate) ride the
 * constructor's coercion. */
export function buildSaeIdentifier(bound: TreeObject): Identifier {
  return new SaeIdentifier(
    attributesFor(bound as Record<string, unknown>),
  ) as unknown as Identifier;
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeSaeGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildSaeIdentifier(parseWire(preparseSae(input)));
    },
  };
}
