import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes } from "../../model/attribute.js";
import { Component, type RenderContext } from "../../model/component.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The sae model — the mirror of lib/pubid/sae/ (identifier + components).
 * SAE has a single identifier class that IS the document type: the family
 * code (AMS, AS, J, ARP, …) lives in `type.abbr`, the letters before the
 * number, with the separator the family prints between itself and the
 * number (the transferred military/industry series keep their hyphen).
 */

/**
 * The SAE document family (Components::Type). `abbr` holds the printed
 * form (AMS-QQ-A); the parser reads the hyphen-free DOI spellings and the
 * builder stores the printed one via {@linkcode SaeType.canonical}.
 */
export class SaeType extends Component {
  /** Printed abbr => the separator printed before the number. */
  static TYPES: Record<string, string> = {
    AMS: "", AS: "", J: "", ARP: "", AIR: "",
    MA: "", MAM: "", MAP: "", JA: "", MS: "",
    ARD: "", TSB: "", CMB: "", SSB: "",
    CRP: "-", USCAR: "-",
    EIA: "-", "EIA-IS": "-", "EIA-STD": "-",
    GEIA: "-", "GEIA-STD": "-", "GEIA-HB": "-", "GEIA-OP": "-",
    "GEIA-TB": "-",
    "AMS-STD": "-", "AMS-DTL": "-", "AMS-WW-T": "-",
    "AMS-QQ-A": "-", "AMS-QQ-C": "-", "AMS-QQ-N": "-",
    "AMS-QQ-P": "-", "AMS-QQ-S": "-", "AMS-QQ-W": "-",
    "AMS-PRF": "-",
    "AMS-A": "-", "AMS-B": "-", "AMS-C": "-", "AMS-D": "-", "AMS-F": "-",
    "AMS-G": "-", "AMS-H": "-", "AMS-I": "-", "AMS-L": "-", "AMS-M": "-",
    "AMS-P": "-", "AMS-R": "-", "AMS-S": "-", "AMS-T": "-", "AMS-W": "-",
  };

  /** Hyphen-free spelling => printed form. */
  static CANONICAL: Record<string, string> = Object.fromEntries(
    Object.keys(SaeType.TYPES).map((abbr) => [abbr.replaceAll("-", ""), abbr]),
  );

  /** The families whose revision is a dash number (USCAR2-6 is USCAR-2
   * Revision 6), not a letter. */
  static DASH_REVISION: ReadonlySet<string> = new Set(["USCAR"]);

  /** The families whose trailing M marks the metric edition (J174M), not
   * a revision. */
  static METRIC_SUFFIX: ReadonlySet<string> = new Set(["J", "JA"]);

  readonly abbr: string;

  constructor(attrs: Record<string, unknown>) {
    super();
    this.abbr = String(attrs["abbr"] ?? "");
  }

  /** The separator the family prints between itself and the number. */
  get separator(): string {
    return SaeType.TYPES[this.abbr] ?? "";
  }

  /** The printed form for a spelling in either hyphenation
   * (AMSQQA / AMS-QQ-A / ams-qq-a), undefined for an unknown family. */
  static canonical(spelling: string): string | undefined {
    return SaeType.CANONICAL[spelling.toUpperCase().replaceAll("-", "")];
  }

  toWire(): Record<string, unknown> {
    return { abbr: this.abbr };
  }

  render(): string | undefined {
    return this.abbr;
  }
}

/**
 * The edition date of an SAE document (Components::Date): a J report is
 * dated by year and month (J3016_202104, the April 2021 edition); a
 * reference may state the year alone (SAE J3016:2021). The wire carries
 * the integers (date.year 2021, date.month 4); the degenerate year-only
 * form flattens to the string `year` scalar (the core's FLAT_SCALAR
 * rename).
 */
export class SaeDate extends Component {
  readonly year: number | undefined;
  readonly month: number | undefined;

  constructor(attrs: Record<string, unknown>) {
    super();
    this.year = attrs["year"] === undefined || attrs["year"] === null
      ? undefined
      : Number(attrs["year"]);
    this.month = attrs["month"] === undefined || attrs["month"] === null
      ? undefined
      : Number(attrs["month"]);
  }

  present(): boolean {
    return this.year !== undefined;
  }

  /** +202104+ with a month (SAE's edition code), +2021+ without. */
  render(_context?: RenderContext): string | undefined {
    if (this.year === undefined) return undefined;
    if (this.month === undefined) return String(this.year);
    return `${String(this.year).padStart(4, "0")}${String(this.month).padStart(2, "0")}`;
  }

  toWire(): Record<string, unknown> {
    const wire: Record<string, unknown> = {};
    if (this.year !== undefined) wire["year"] = this.year;
    if (this.month !== undefined) wire["month"] = this.month;
    return wire;
  }
}

/** urn:sae:{type|std}:{designation}[:{yyyy|yyyymm}] (UrnGenerator#generate). */
class SaeUrnGenerator extends BaseUrnGenerator<SaeIdentifier> {
  generate(): string {
    const parts = ["urn", "sae"];
    // urn_type: the family lowercased, "std" without one. The type letter
    // must ride the URN (SAE J300 and SAE AS300 must not collide).
    parts.push(
      this.identifier.type !== undefined
        ? this.identifier.type.abbr.toLowerCase()
        : "std",
    );
    // urn_number: the printed code after the type and its separator.
    if (this.identifier.number !== undefined) {
      parts.push(this.identifier.designation());
    }
    // urn_year: the year, or SAE's year-and-month edition code.
    const rendered = this.identifier.date?.render();
    if (rendered !== undefined) parts.push(rendered);
    return parts.join(":");
  }
}

export class SaeIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:sae:identifier";
  static attributes = extendAttributes(BaseIdentifier, {
    // SAE overrides the base Publisher component with a plain string
    // defaulting to "SAE" (lib/pubid/sae/identifiers/base.rb).
    publisher: { type: "string", default: "SAE" },
    type: { type: SaeType },
    number: { type: "string" },
    revision: { type: "string" },
    amendment: { type: "string" },
    date: { type: SaeDate },
  });
  static urnGenerator = SaeUrnGenerator;

  declare readonly publisher: string;
  declare readonly type: SaeType | undefined;
  declare readonly number: string;
  declare readonly part: string | undefined;
  declare readonly revision: string | undefined;
  declare readonly amendment: string | undefined;
  declare readonly date: SaeDate | undefined;

  /** lutaml initializes attribute defaults on every instance (the Ruby
   * `default: -> { "SAE" }`); serialization still drops the default
   * value (to_hash carries no publisher key). */
  constructor(attrs: Record<string, unknown> = {}) {
    super(attrs);
    const target = this as unknown as Record<string, unknown>;
    if (target["publisher"] === undefined) target["publisher"] = "SAE";
  }

  /** The code after the type and its separator, without the date:
   * "4121J", "22520/45A", "5259/7A_A1", "2-6" (USCAR-2 Revision 6).
   * The renderer prints it after the type; the URN carries it as one
   * segment (Identifier#designation). */
  designation(): string {
    const dash = this.dashRevision();
    let code = this.number ?? "";
    if (this.revision !== undefined && dash) code += `-${this.revision}`;
    if (this.part !== undefined) code += `/${this.part}`;
    if (this.revision !== undefined && !dash) code += this.revision;
    if (this.amendment !== undefined) code += `_A${this.amendment}`;
    return code;
  }

  /** A numbered revision of a USCAR family (USCAR-2-6). A letter revision
   * (USCAR3A) prints glued, as in every other family. */
  dashRevision(): boolean {
    return (
      SaeType.DASH_REVISION.has(this.type?.abbr ?? "") &&
      this.revision !== undefined &&
      /^\d+$/.test(this.revision)
    );
  }

  render(): string {
    const type = this.type;
    const code = type !== undefined ? `${type.abbr}${type.separator}` : "";
    const result = [this.publisher, code + this.designation()].join(" ");
    return result + this.dateSuffix();
  }

  /** A dated edition with a month renders SAE's native edition code
   * (_YYYYMM); a year alone renders :YYYY (Renderer#date_suffix). */
  private dateSuffix(): string {
    const date = this.date;
    if (date?.year === undefined) return "";
    return `${date.month !== undefined ? "_" : ":"}${date.render()}`;
  }
}
registerType(SaeIdentifier as unknown as IdentifierStatic);
