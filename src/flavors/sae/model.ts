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
    // The legacy lettered families and the transferred ANSI splines
    // (grammar 0.3.0, relaton-data-sae#5): not in the historical table,
    // carried with the separator their rows print (AE4L-78, B-92.1/96
    // keep the hyphen; ANSIB92.2M, ARIC758-2 print glued).
    AE4L: "-", ANSIB: "", AMSHHG: "", AMSLP: "", ARIC: "", B: "-", Z: "",
    // The wave-4 tracker families (relaton-data-sae#5): the legacy and
    // project families the SAE DOI suffixes print without a separator
    // (SAE CRB1, SAE TAHB0009, SAE SAE1001), and the joint ones whose
    // printed form keeps the punctuation (SAE ISO/SAE21434,
    // SAE IEEE/SAEAS6675, SAE IAASS-SSI-1700, SAE SS_V2X_001).
    CRB: "", CS: "", CTI: "", DMG: "", EDIB: "", EMCB: "", EQB: "",
    GEB: "", HEB: "", "HRCS-PRP": "", IA: "", "IAASS-SSI": "-", ICS: "",
    "IEEE/SAEAS": "", IEEEEIA: "", "I/S": "", "ISO/SAE": "", RB: "",
    RS: "", SAE: "", SMSOLUTIONS: "", SS_V2X: "_", STD: "", SYSB: "",
    TAHB: "", TASTD: "", TB: "",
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
    // A reaffirmation ("(R07)", "(R2022)") and a supersession
    // ("(S2024)") each name another edition, so each is identity
    // (lib/pubid/sae/identifiers/base.rb; the sae corpus round pubid#915).
    reaffirmation: { type: "string" },
    supersession: { type: "string" },
    // The 0.3.0 wire keys (grammar 0.3.0, relaton-data-sae#5): the keyed
    // supplement, the AMS material part, the appendix of the parent, the
    // part's section and the non-date underscore mark. Each prints back
    // in the grammar's own segment order through designation(). The
    // certified-power programme code is NOT one of them: it folds into
    // `number` (Builder#apply_programme_code — one bucket per certified
    // product), the way the ruby and rust ports read it.
    supplement: { type: "string" },
    supplement_revision: { type: "string" },
    material_number: { type: "string" },
    material_part: { type: "string" },
    material_part_revision: { type: "string" },
    appendix: { type: "string" },
    appendix_revision: { type: "string" },
    section: { type: "string" },
    mark: { type: "string" },
    // The wave-4 dot suffix (ISO/SAE21434.D1).
    dot_mark: { type: "string" },
  });
  static urnGenerator = SaeUrnGenerator;

  declare readonly publisher: string;
  declare readonly type: SaeType | undefined;
  declare readonly number: string;
  declare readonly part: string | undefined;
  declare readonly revision: string | undefined;
  declare readonly amendment: string | undefined;
  declare readonly date: SaeDate | undefined;
  declare readonly reaffirmation: string | undefined;
  declare readonly supersession: string | undefined;
  declare readonly supplement: string | undefined;
  declare readonly supplement_revision: string | undefined;
  declare readonly material_number: string | undefined;
  declare readonly material_part: string | undefined;
  declare readonly material_part_revision: string | undefined;
  declare readonly appendix: string | undefined;
  declare readonly appendix_revision: string | undefined;
  declare readonly section: string | undefined;
  declare readonly mark: string | undefined;
  declare readonly dot_mark: string | undefined;

  /** lutaml initializes attribute defaults on every instance (the Ruby
   * `default: -> { "SAE" }`); serialization still drops the default
   * value (to_hash carries no publisher key). */
  constructor(attrs: Record<string, unknown> = {}) {
    super(attrs);
    const target = this as unknown as Record<string, unknown>;
    if (target["publisher"] === undefined) target["publisher"] = "SAE";
  }

  /** The code after the type and its separator, without the date:
   * "4121J", "22520/45A", "5259/7A_A1", "2-6" (USCAR-2 Revision 6),
   * "1946SUP1A", "03_28PT1A", "9000-APPNDX1A", "1_13MYVIPER",
   * "4102/5SECT1", "4102/7_APXA". The segments print in the grammar's
   * designation order (number, material part, appendix, dash revision,
   * keyed supplement, revision letter, part, amendment, mark); the
   * renderer prints it after the type; the URN carries it as one
   * segment (Identifier#designation). */
  designation(): string {
    const dash = this.dashRevision();
    let code = this.number ?? "";
    if (this.revision !== undefined && dash) code += `-${this.revision}`;
    if (this.material_number !== undefined) {
      code += `_${this.material_number}PT${this.material_part ?? ""}${this.material_part_revision ?? ""}`;
    }
    if (this.appendix !== undefined) {
      code += `-APPNDX${this.appendix}${this.appendix_revision ?? ""}`;
    }
    if (this.supplement !== undefined) {
      code += `SUP${this.supplement}${this.supplement_revision ?? ""}`;
    }
    if (this.part !== undefined) {
      code += `/${this.part}`;
      if (this.section !== undefined) code += `SECT${this.section}`;
    }
    if (this.revision !== undefined && !dash) code += this.revision;
    if (this.amendment !== undefined) code += `_A${this.amendment}`;
    if (this.mark !== undefined) code += `_${this.mark}`;
    if (this.dot_mark !== undefined) code += `.${this.dot_mark}`;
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
    return result + this.dateSuffix() + this.affirmationSuffix();
  }

  /** A reaffirmation and a supersession each name another edition, so
   * they print in the marks SAE itself uses (Renderer#affirmation_suffix):
   * " (R07)" with its space, "(S2024)" without one. */
  private affirmationSuffix(): string {
    let suffix = "";
    if (this.reaffirmation !== undefined) suffix += ` (R${this.reaffirmation})`;
    if (this.supersession !== undefined) suffix += `(S${this.supersession})`;
    return suffix;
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
