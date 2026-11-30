import {
  BaseIdentifier,
  registerType,
} from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The IALA model: 880 corpus rows. Typed prefixes (S/R/G/M/C/GA/L/X/P
 * plus the legacy A session letter, which routes to GeneralAssembly —
 * there is no Advice type, pubid#734), class-driven zero-padding (4 for
 * S/R/G/M/C, 2+2 dotted for GA, verbatim for the rest), "Ed 2.0" and
 * ":ed2.0" edition forms, (F) languages, and Annex wrappers. URN is the
 * MRN form: urn:mrn:iala:pub:<lower-code>[:ed<n>][:<lang>].
 *
 * The S-100-family product specifications (pubid#777, grammar#146): the
 * IHO-granted S-201..S-299 range hyphenated ("S-201"), the dotted x.y.z
 * edition on the BARE designation face ("S-201 2.0.0", iala.int's own
 * citation form) with "Ed 2.0.0" and the compact ":ed2.0.0" as
 * normalizing aliases; the hundreds digit is fixed to 2 by the grant and
 * S-200 is excluded, so WMO's S-4xx and IHO's S-1xx never parse here.
 * The annex wrapper rides the same class (the S-201 package's
 * sub-numbered letters "ANNEX B2" widen the shared letter rule to an
 * optional trailing digit); the annex edition face follows the base's
 * family (bare for S-100, "Ed" for the legacy series).
 *
 * The codeless slug publications (gem #772, relaton#604): iala.int
 * reports/proceedings with no code, named by their product-URL slug
 * ("IALA arctic-seminar-report (E)").
 */

export class IalaIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:iala:identifier";
  static attributes = extendAttributes(BaseIdentifier, {
    publisher: { type: "string", default: "IALA" },
    number: { type: "string" },
    edition: { type: "string" },
    language: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "number", to: "number" },
    { wire: "edition", to: "edition" },
    { wire: "language", to: "language" },
  );

  declare readonly number: string | undefined;
  declare readonly edition: string | undefined;
  declare readonly language: string | undefined;

  /** Single-letter type code (S, R, GA, …). */
  typeLetter(): string | undefined {
    return (this.constructor as unknown as { typeLetter?: string }).typeLetter;
  }

  render(): string {
    let rendered = `IALA ${this.typeLetter() ?? ""}${this.number ?? ""}`;
    if (this.edition !== undefined) rendered += ` Ed ${this.edition}`;
    if (this.language !== undefined) rendered += ` (${this.language})`;
    return rendered;
  }
}

export class IalaUrnGenerator extends BaseUrnGenerator<IalaIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts: string[] = ["urn:mrn:iala:pub"];
    if (id instanceof IalaAnnex) {
      parts.push(this.baseCode(id.base!));
      parts.push(id.letter !== undefined ? `annex-${id.letter.toLowerCase()}` : "annex");
    } else {
      parts.push(this.baseCode(id));
    }
    if (id.edition !== undefined) parts.push(`ed${id.edition}`);
    if (id.language !== undefined) parts.push(id.language.toLowerCase());
    return parts.join(":");
  }

  // The lowercase document identifier in IALA's managed namespace
  // (G1143 §5.1.3): the legacy series codes join letter and number
  // ("s1070"), the S-100-family codes hyphenate ("s-201").
  private baseCode(base: IalaIdentifier): string {
    if (base instanceof IalaProductSpecification) return `s-${base.number}`;
    return `${base.typeLetter()?.toLowerCase()}${base.number}`;
  }
}

/** Class-driven canonical padding (number_width / dotted_segment_width). */
export interface IalaTypeSpec {
  kind: string;
  letter: string;
  numberWidth?: number;
  dottedSegmentWidth?: number;
  /**
   * Additional type letters that route to this class — the Ruby
   * `type_letter_aliases` DSL (GeneralAssembly aliases the legacy "A"
   * session letter; there is no Advice type, pubid#734).
   */
  typeLetterAliases?: string[];
}

const IALA_TYPES: IalaTypeSpec[] = [
  { kind: "standard", letter: "S", numberWidth: 4 },
  { kind: "recommendation", letter: "R", numberWidth: 4 },
  { kind: "guideline", letter: "G", numberWidth: 4 },
  { kind: "manual", letter: "M", numberWidth: 4 },
  { kind: "model-course", letter: "C", numberWidth: 4 },
  // The A letter is GeneralAssembly's legacy session form, not a
  // separate series: all 11 A-shaped primary docidentifiers in
  // relaton-data-iala (A12-01, A13-01 through A13-04) are GA
  // resolutions, the covers read "GA Resolution A12-01", and no
  // Advice-series document exists in the catalogue (pubid#734).
  { kind: "general-assembly", letter: "GA", numberWidth: 2, dottedSegmentWidth: 2, typeLetterAliases: ["A"] },
  { kind: "letter", letter: "L" },
  { kind: "report", letter: "X" },
  { kind: "resolution", letter: "P" },
];

const TYPE_SPECS = new Map<string, IalaTypeSpec>(
  IALA_TYPES.flatMap((t) => [[t.letter, t] as [string, IalaTypeSpec]]
    .concat((t.typeLetterAliases ?? []).map((a) => [a, t] as [string, IalaTypeSpec]))),
);

function ialaClass(spec: IalaTypeSpec): IdentifierStatic {
  class IalaTypeIdentifier extends IalaIdentifier {
    static polymorphicName = `pubid:iala:${spec.kind}`;
    static urnGenerator = IalaUrnGenerator;
    static typeLetter = spec.letter;
    static typeLetterAliases: string[] = spec.typeLetterAliases ?? [];
  }
  if (spec.typeLetterAliases !== undefined) {
    // The legacy A-session letter renders for dashed numbers (A12-01);
    // dotted numbers carry the canonical GA letter. Derived from the
    // number shape, no extra attribute is stored — mirrors the Ruby
    // GeneralAssembly#type_letter override (pubid#734).
    IalaTypeIdentifier.prototype.typeLetter = function (this: IalaIdentifier) {
      return (this.number ?? "").includes("-")
        ? spec.typeLetterAliases![0]
        : (this.constructor as unknown as { typeLetter: string }).typeLetter;
    };
  }
  registerType(IalaTypeIdentifier as unknown as IdentifierStatic);
  return IalaTypeIdentifier as unknown as IdentifierStatic;
}

const KIND_CLASSES = new Map<string, IdentifierStatic>(
  IALA_TYPES.flatMap((spec) => {
    const klass = ialaClass(spec);
    return [[spec.letter, klass] as [string, IdentifierStatic]]
      .concat((spec.typeLetterAliases ?? []).map((a) => [a, klass] as [string, IdentifierStatic]));
  }),
);

export class IalaAnnex extends IalaIdentifier {
  static polymorphicName = "pubid:iala:annex";
  static attributes = extendAttributes(IalaIdentifier, {
    base: { type: IalaIdentifier as unknown as IdentifierStatic },
    annex_form: { type: "string" },
    letter: { type: "string" },
  });
  // The inherited block merges with the annex's own maps (lutaml
  // semantics): number/edition/language + base/annex_form/letter.
  static mappings = keyValue(
    { wire: "number", to: "number" },
    { wire: "edition", to: "edition" },
    { wire: "language", to: "language" },
    { wire: "base", to: "base" },
    { wire: "annex_form", to: "annex_form" },
    { wire: "letter", to: "letter" },
  );
  static urnGenerator = IalaUrnGenerator;

  declare readonly base: IalaIdentifier | undefined;
  declare readonly annex_form: string | undefined;
  declare readonly letter: string | undefined;

  typeLetter(): string | undefined {
    return undefined;
  }

  render(): string {
    const baseStr = this.base?.toHuman() ?? "";
    const s100Base = this.base instanceof IalaProductSpecification;
    let rendered = `${baseStr} ${this.annex_form ?? ""}`;
    if (this.letter !== undefined) rendered += ` ${this.letter}`;
    if (this.edition !== undefined) {
      // The edition face follows the base's family: bare for an
      // S-100-family base ("S-201 Annex A 1.0.0"), "Ed" for the legacy
      // series ("G1128 ANNEX A Ed 1.6").
      rendered += s100Base ? ` ${this.edition}` : ` Ed ${this.edition}`;
    }
    if (this.language !== undefined) rendered += ` (${this.language})`;
    return rendered;
  }
}
registerType(IalaAnnex as unknown as IdentifierStatic);

/**
 * The S-100-family product specification — the IHO-granted S-201..S-299
 * range (pubid#777). The hyphenated code face is rendered by the
 * renderer/URN generator directly; there is no type letter (an "S"
 * short would collide with Standard's). The canonical face is bare —
 * the designation carries no publisher token (the WMO S-100 rule).
 */
export class IalaProductSpecification extends IalaIdentifier {
  static polymorphicName = "pubid:iala:product-specification";
  static urnGenerator = IalaUrnGenerator;

  typeLetter(): string | undefined {
    return undefined;
  }

  render(): string {
    let rendered = `S-${this.number ?? ""}`;
    if (this.edition !== undefined) rendered += ` ${this.edition}`;
    if (this.language !== undefined) rendered += ` (${this.language})`;
    return rendered;
  }
}
registerType(IalaProductSpecification as unknown as IdentifierStatic);

/**
 * The codeless slug publication (gem #772): iala.int reports and
 * proceedings with no code, named by their product-URL slug. The slug
 * is held in the inherited `number` attribute — the index key — and no
 * padding applies. There is no type letter: "IALA <slug>".
 */
export class IalaPublication extends IalaIdentifier {
  static polymorphicName = "pubid:iala:publication";
  static urnGenerator = IalaUrnGenerator;

  typeLetter(): string | undefined {
    return undefined;
  }

  // IALA assigns no MRN to a codeless publication, so it has no
  // official URN (the gem's Publication#to_urn → nil); to_pubid_urn
  // still names it.
  toUrn(): string {
    return undefined as unknown as string;
  }
}
registerType(IalaPublication as unknown as IdentifierStatic);

export { TYPE_SPECS, KIND_CLASSES };
