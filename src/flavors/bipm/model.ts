//! The bipm model: the identifier classes, the URN generator, the
//! group/type/language tables and the update-code spellings — the
//! semantic delta the builder and both entries share (the parse lane
//! is the generated substrate, pubid/pubid-grammar#164).

import { ParseFailed, type Tree, type TreeObject } from "../../grammar/engine.js";
import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

const GROUPS = [
  "CIPM", "CGPM", "JCRB", "CCTF", "CCQM", "CCT", "CCL", "CCAUV",
  "CCU", "CCM", "CCEM", "CCPR", "CCRI",
];
const GROUP_ALIASES: Record<string, string> = { CCDS: "CCTF" };
export const PARSEABLE_GROUPS = [...GROUPS, ...Object.keys(GROUP_ALIASES)];

export const TYPE_CODES = ["REC", "RES", "DECN", "ACT", "DECL"] as const;
export const TYPE_NAME_EN: Record<string, string> = {
  REC: "Recommendation", RES: "Resolution", DECN: "Decision",
  ACT: "Action", DECL: "Statement",
};
export const TYPE_NAME_FR: Record<string, string> = {
  REC: "Recommandation", RES: "Résolution", DECN: "Décision",
  ACT: "Action", DECL: "Statement",
};
const TYPE_WORD_ALIASES: Record<string, string> = {
  Declaration: "DECL", "Déclaration": "DECL",
};
export const TYPE_WORD_TO_CODE: Record<string, string> = (() => {
  const map: Record<string, string> = { ...TYPE_WORD_ALIASES };
  for (const code of TYPE_CODES) {
    map[code] = code;
    map[TYPE_NAME_EN[code]!] = code;
    map[TYPE_NAME_FR[code]!] = code;
  }
  return map;
})();

const LANGUAGE_ALIASES: Record<string, string> = { EN: "E", FR: "F" };

/** data/bipm/update_codes.yaml — full-line legacy spellings. */
export const UPDATE_CODES: Record<string, string> = {
  "CIPM/2005-06(REV)": "CIPM 2005-06",
  "CIPM 2005-06(REV)": "CIPM 2005-06",
};

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

const BIPM_ATTRS = {
  group: { type: "string" },
  type_code: { type: "string" },
  number: { type: "string" },
  year: { type: "integer" },
  language: { type: "string" },
  form: { type: "string", default: "short" },
  issue: { type: "string" },
  article: { type: "string" },
  edition: { type: "string" },
  version: { type: "string" },
  years: { type: "string" },
  variant: { type: "string" },
  mep_code: { type: "string" },
  report_code: { type: "string" },
  guide_kind: { type: "string" },
  appendix: { type: "string" },
  annex: { type: "string" },
  part: { type: "string" },
} as const;

const BIPM_MAPPINGS = keyValue(
  { wire: "group", to: "group" },
  { wire: "type_code", to: "type_code" },
  { wire: "number", to: "number" },
  { wire: "year", to: "year" },
  { wire: "language", to: "language" },
  { wire: "form", to: "form" },
  { wire: "issue", to: "issue" },
  { wire: "article", to: "article" },
  { wire: "edition", to: "edition" },
  { wire: "version", to: "version" },
  { wire: "years", to: "years" },
  { wire: "variant", to: "variant" },
  { wire: "mep_code", to: "mep_code" },
  { wire: "report_code", to: "report_code" },
  { wire: "guide_kind", to: "guide_kind" },
  { wire: "appendix", to: "appendix" },
  { wire: "annex", to: "annex" },
  { wire: "part", to: "part" },
  // The standoc bibdata <subpart> component (pubid#960): the second half
  // of the part-subpart dash form of `number`, the explicit counterpart
  // the bibdata structured identifier names.
  { wire: "subpart", to: "subpart" },
);

/** Naive source-data ordinals: 1→st, 2→nd, 3→rd, else→th (11→"11st"). */
function ordinalSuffix(number: string): string {
  const first = number.split("-")[0] ?? "";
  const last = first.at(-1);
  if (last === "1") return "st";
  if (last === "2") return "nd";
  if (last === "3") return "rd";
  return "th";
}

function frenchConnective(group: string): string {
  return group === "CGPM" ? "de la" : "du";
}

/** The appendix/annex complement folds into the identifier segment as
 *  "-a{appendix}[.{annex}]" (ruby committee_number_segment); a bare
 *  number is digits and dashes only, so the suffix is unambiguous. */
function committeeNumberSegment(id: BipmCommitteeDocument): string {
  if (id.number === undefined) return "";
  if (id.appendix === undefined) return id.number;
  return `${id.number}-a${id.appendix}${id.annex === undefined ? "" : `.${id.annex}`}`;
}

export abstract class BipmIdentifier extends BaseIdentifier {
  static attributes = extendAttributes(BaseIdentifier, BIPM_ATTRS);
  static mappings = BIPM_MAPPINGS;

  declare readonly group: string | undefined;
  declare readonly type_code: string | undefined;
  declare readonly number: string | undefined;
  declare readonly year: number | undefined;
  declare readonly language: string | undefined;
  declare readonly form: string | undefined;
  declare readonly issue: string | undefined;
  declare readonly article: string | undefined;
  declare readonly edition: string | undefined;
  declare readonly version: string | undefined;
  declare readonly years: string | undefined;
  declare readonly variant: string | undefined;
  declare readonly mep_code: string | undefined;
  declare readonly report_code: string | undefined;
  declare readonly guide_kind: string | undefined;
  declare readonly appendix: string | undefined;
  declare readonly annex: string | undefined;
  declare readonly part: string | undefined;
  declare readonly subpart: string | undefined;

  numberSegment(): string {
    return this.number === undefined ? "" : ` ${this.number}`;
  }

  yearSegment(lang = ""): string {
    return this.year === undefined ? "" : ` (${this.year}${lang})`;
  }

  fullContentWrap(body: string): string {
    if (this.part === undefined) return body;
    const annex = this.annex === undefined ? "" : ` Annex ${this.annex}`;
    return `BIPM ${body} Appendix ${this.appendix}${annex} Part ${this.part}`;
  }
}

class BipmUrnGenerator extends BaseUrnGenerator<BipmIdentifier> {
  generate(): string {
    const id = this.identifier;
    if (id instanceof BipmCommitteeDocument) {
      // The guide-of-record faces (pubid#694, ruling R2): the v1 version
      // segment leads every family and the type segment spells the English
      // type name lowercased ("decision"), never the REC/RES/DECN code.
      // type_code is nil for the bare MRA form -> empty type segment.
      const typeSegment = id.type_code === undefined
        ? ""
        : (TYPE_NAME_EN[id.type_code] ?? id.type_code).toLowerCase();
      const parts = [
        "urn", "bipm", "v1", id.group?.toLowerCase() ?? "",
        typeSegment, committeeNumberSegment(id),
      ];
      if (id.year !== undefined) parts.push(String(id.year));
      return parts.join(":");
    }
    if (id instanceof BipmMeeting) {
      const parts = ["urn", "bipm", "v1", id.group?.toLowerCase() ?? "", "meeting", id.number ?? ""];
      if (id.year !== undefined) parts.push(String(id.year));
      return parts.join(":");
    }
    if (id instanceof BipmMetrologiaArticle) {
      const parts = ["urn", "bipm", "v1", "metrologia", String(id.volume())];
      if (id.issue !== undefined) parts.push(id.issue);
      if (id.article !== undefined) parts.push(id.article);
      return parts.join(":");
    }
    if (id instanceof BipmSiBrochure) {
      // The guide's edition-number carries no "e" ("9e" emits "9"); the
      // version drops its "v"; the year is the latest of the years range;
      // the language segment is dropped entirely.
      return [
        "urn", "bipm", "v1", "bipm", "si-brochure",
        (id.edition ?? "").replace(/e$/i, ""),
        (id.version ?? "").replace(/^v/i, ""),
        (id.years ?? "").split("/").pop() ?? "",
      ].join(":");
    }
    throw new ParseFailed(`Cannot build URN for BIPM identifier: ${id.constructor.polymorphicName}`, 0);
  }
}

export class BipmCommitteeDocument extends BipmIdentifier {
  static polymorphicName = "pubid:bipm:committee-document";
  static urnGenerator = BipmUrnGenerator;

  render(): string {
    if (this.form === "long") {
      if (this.language === "F") {
        const name = TYPE_NAME_FR[this.type_code ?? ""] ?? "";
        // The guide's body-prefixed French pattern ("Décision CIPM/111-10
        // (2022)") is the canonical long face (pubid#694, ruling R3): the
        // group qualifies the resource-specific id with a slash. A
        // number-less document keeps the connective spelling the guide's
        // general French pattern uses ("Statement de la CGPM (1889)").
        if (this.number !== undefined) {
          return `${name} ${this.group}/${this.number}${this.yearSegment()}`;
        }
        return `${name}${this.numberSegment()} ${frenchConnective(this.group ?? "")} ${this.group}${this.yearSegment()}`;
      }
      const name = TYPE_NAME_EN[this.type_code ?? ""] ?? "";
      return `${this.group ?? ""} ${name}${this.numberSegment()}${this.yearSegment()}`;
    }
    const lang = this.language === undefined ? "" : `, ${this.language}`;
    const type = this.type_code === undefined ? "" : ` ${this.type_code}`;
    return `${this.group ?? ""}${type}${this.numberSegment()}${this.appendixSegment()}${this.yearSegment(lang)}`;
  }

  /** The complement tail "{identifier} A{appendix}[.{annex}]" — parts and
   *  subparts are dash forms inside `number` itself; appendices and
   *  annexes are this separate tail. */
  private appendixSegment(): string {
    if (this.appendix === undefined) return "";
    return ` A${this.appendix}${this.annex === undefined ? "" : `.${this.annex}`}`;
  }
}
registerType(BipmCommitteeDocument as unknown as IdentifierStatic);

export class BipmMeeting extends BipmIdentifier {
  static polymorphicName = "pubid:bipm:meeting";
  static urnGenerator = BipmUrnGenerator;

  render(): string {
    if (this.language === "F") {
      return `${this.group ?? ""} ${this.number ?? ""}<sup>e</sup> réunion${this.yearSegment()}`;
    }
    return `${this.group ?? ""} ${this.number ?? ""}${ordinalSuffix(this.number ?? "")} Meeting${this.yearSegment()}`;
  }
}
registerType(BipmMeeting as unknown as IdentifierStatic);

export class BipmMetrologiaArticle extends BipmIdentifier {
  static polymorphicName = "pubid:bipm:metrologia-article";
  static urnGenerator = BipmUrnGenerator;

  /** The volume IS the index key — derived from `number`, never stored. */
  volume(): number | undefined {
    return this.number === undefined ? undefined : Number(this.number);
  }

  render(): string {
    let result = "Metrologia";
    if (this.volume() !== undefined) result += ` ${this.volume()}`;
    if (this.issue !== undefined) result += ` ${this.issue}`;
    if (this.article !== undefined) result += ` ${this.article}`;
    return result;
  }
}
registerType(BipmMetrologiaArticle as unknown as IdentifierStatic);

export class BipmSiBrochure extends BipmIdentifier {
  static polymorphicName = "pubid:bipm:si-brochure";
  static urnGenerator = BipmUrnGenerator;

  render(): string {
    if (this.variant !== undefined) return `BIPM SI Brochure ${this.variant}`;
    if (this.edition === undefined) {
      const part = this.part === undefined ? "" : ` Part ${this.part}`;
      return `BIPM SI Brochure${part}`;
    }
    // The parens carry the year, the language or both, and stay off
    // entirely when the reference names neither ("SI Brochure 9e", the
    // bare edition without a year — pubid#694's renderer fix).
    const phrase = this.language === "F" ? "sur le SI " : "";
    const lang = this.language === undefined ? "" : `, ${this.language}`;
    const version = this.version === undefined ? "" : ` ${this.version}`;
    const tail = this.years !== undefined ? `${this.years}${lang}` : (this.language ?? "");
    let result = `BIPM SI Brochure ${phrase}${this.edition}${version}`;
    if (this.years !== undefined || this.language !== undefined) {
      result += ` (${tail})`;
    }
    return result;
  }
}
registerType(BipmSiBrochure as unknown as IdentifierStatic);

export class BipmMep extends BipmIdentifier {
  static polymorphicName = "pubid:bipm:mep";
  static urnGenerator = BipmUrnGenerator;

  render(): string {
    const body =
      this.report_code !== undefined
        ? `Rapport ${this.report_code}`
        : `SI MEP ${this.mep_code}`;
    return this.fullContentWrap(body);
  }
}
registerType(BipmMep as unknown as IdentifierStatic);

export class BipmGuide extends BipmIdentifier {
  static polymorphicName = "pubid:bipm:guide";
  static urnGenerator = BipmUrnGenerator;

  render(): string {
    return this.fullContentWrap(`${this.group}-GD-${this.guide_kind}-${this.number}`);
  }
}
registerType(BipmGuide as unknown as IdentifierStatic);

// ---------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------

export const isObj = (v: Tree): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const s = (v: unknown): string | undefined =>
  v === undefined || v === null ? undefined : String(v);

export function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

export const normalizeGroup = (token: string): string => GROUP_ALIASES[token] ?? token;
export const normalizeLanguage = (token: string | undefined): string | undefined =>
  token === undefined ? undefined : LANGUAGE_ALIASES[token] ?? token;

