import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";
import { PubidDate, Language } from "../../model/component.js";

/**
 * The jcgm model — moved verbatim from the former hand entry (the
 * builder mirrors Pubid::Jcgm; five concrete classes: guide, gum-guide,
 * meeting, amendment, corrigendum; the date serializes FLAT as
 * year/month/day through the converter mapping trio (Ruby's year_to_kv
 * pattern); the ordinal suffix ("11st") is computed from the number at
 * render time; supplements hold a nested base. The typed_stage is
 * runtime-derived from the class (never serialized).
 */

export type JcgmKind = "guide" | "gum-guide" | "meeting" | "amendment" | "corrigendum";

export interface AttributeTableLike {
  [key: string]: { type: unknown; default?: unknown; collection?: boolean; initializeEmpty?: boolean };
}

export const JCGM_ATTRS: AttributeTableLike = {
  number: { type: "string" },
  part: { type: "string" },
  subpart: { type: "string" },
  date: { type: PubidDate },
  languages: { type: Language, collection: true, initializeEmpty: true },
};

// The calconnect-style converter trio: the date serializes FLAT as
// year/month/day.
export const DATE_MAPPINGS = keyValue(
  {
    wire: "year",
    to: "date",
    toWire: (m) => (m["date"] as PubidDate | undefined)?.year,
    fromWire: (h) =>
      h["year"] === undefined || h["year"] === null
        ? undefined
        : new PubidDate({
            year: String(h["year"]),
            month: h["month"] as string | undefined,
            day: h["day"] as string | undefined,
          }),
  },
  { wire: "month", to: "date", toWire: (m) => (m["date"] as PubidDate | undefined)?.month, fromWire: () => undefined },
  { wire: "day", to: "date", toWire: (m) => (m["date"] as PubidDate | undefined)?.day, fromWire: () => undefined },
);

export abstract class JcgmIdentifier extends BaseIdentifier {
  declare readonly number: string | undefined;
  declare readonly part: string | undefined;
  declare readonly subpart: string | undefined;
  declare readonly date: PubidDate | undefined;
  declare readonly languages: Language[];
  declare readonly base: JcgmIdentifier | undefined;

  /** generate_base_urn shape: urn:jcgm:<number>[:part...]:date... */
  baseUrnParts(): string[] {
    const parts = ["urn", "jcgm"];
    if (this.number !== undefined) parts.push(this.number);
    if (this.part !== undefined) parts.push(`-${this.part}`);
    if (this.subpart !== undefined) parts.push(`-${this.subpart}`);
    const rendered = this.date?.render("urn");
    if (rendered !== undefined && rendered !== "") parts.push(rendered);
    return parts;
  }

  /** The date as printed (PubidDate#to_s): "2008" / "2022-11-28". */
  protected dateToS(): string {
    return this.date?.render() ?? "";
  }

  protected languagePortion(): string {
    return this.languages.length === 0
      ? ""
      : `(${this.languages.map((l) => l.originalCode ?? l.code).join("/")})`;
  }

  /** English ordinal suffix computed from the number (11st, 12nd, 13rd…). */
  protected ordinalSuffix(): string {
    if (this.number === undefined) return "th";
    const mod = Number(this.number) % 10;
    return mod === 1 ? "st" : mod === 2 ? "nd" : mod === 3 ? "rd" : "th";
  }
}

function jcgmClass(kind: JcgmKind, attrs: AttributeTableLike, mappings: ReturnType<typeof keyValue>): IdentifierStatic {
  class JcgmKindIdentifier extends JcgmIdentifier {
    static polymorphicName = `pubid:jcgm:${kind}`;
    static attributes = extendAttributes(BaseIdentifier, attrs as never);
    static mappings = mappings;

    render(): string {
      const id = this as unknown as JcgmIdentifier;
      switch (kind) {
        case "meeting": {
          const base = `JCGM ${id.number}${this.ordinalSuffix()} Meeting`;
          const year = id.date?.year;
          return year === undefined ? base : `${base} (${year})`;
        }
        case "amendment": {
          let result = `${id.base?.render() ?? ""}/Amd`;
          if (id.number !== undefined) result += ` ${id.number}`;
          const d = this.dateToS();
          if (d !== "") result += `:${d}`;
          return result;
        }
        case "corrigendum": {
          if (id.number !== undefined) {
            const d = this.dateToS();
            return `${id.base?.render() ?? ""}/Cor ${id.number}${d === "" ? "" : `:${d}`}`;
          }
          return `${id.base?.render() ?? ""} Corrigendum`;
        }
        case "gum-guide": {
          let result = `JCGM GUM-${id.number}`;
          const d = this.dateToS();
          if (d !== "") result += `:${d}`;
          result += this.languagePortion();
          return result;
        }
        default: {
          let result = "JCGM";
          let portion = id.number ?? "";
          const d = this.dateToS();
          if (portion !== "" && d !== "") portion += `:${d}`;
          if (portion !== "") result += ` ${portion}`;
          result += this.languagePortion();
          return result;
        }
      }
    }
  }
  registerType(JcgmKindIdentifier as unknown as IdentifierStatic);
  return JcgmKindIdentifier as unknown as IdentifierStatic;
}

export const KIND_CLASSES: Record<JcgmKind, IdentifierStatic> = {
  guide: jcgmClass("guide", JCGM_ATTRS, keyValue({ wire: "number", to: "number" }, { wire: "part", to: "part" }, { wire: "subpart", to: "subpart" }, ...DATE_MAPPINGS, { wire: "languages", to: "languages" })),
  "gum-guide": jcgmClass("gum-guide", JCGM_ATTRS, keyValue({ wire: "number", to: "number" }, { wire: "part", to: "part" }, { wire: "subpart", to: "subpart" }, ...DATE_MAPPINGS, { wire: "languages", to: "languages" })),
  meeting: jcgmClass("meeting", JCGM_ATTRS, keyValue({ wire: "number", to: "number" }, ...DATE_MAPPINGS)),
  amendment: jcgmClass("amendment", { ...JCGM_ATTRS, base: { type: undefined as unknown } }, keyValue({ wire: "number", to: "number" }, ...DATE_MAPPINGS, { wire: "base", to: "base" })),
  corrigendum: jcgmClass("corrigendum", { ...JCGM_ATTRS, base: { type: undefined as unknown } }, keyValue({ wire: "number", to: "number" }, ...DATE_MAPPINGS, { wire: "base", to: "base" })),
};
// base attr needs the abstract self-type for polymorphic coercion.
(KIND_CLASSES["amendment"].attributes as unknown as Record<string, unknown>)["base"] = { type: JcgmIdentifier };
(KIND_CLASSES["corrigendum"].attributes as unknown as Record<string, unknown>)["base"] = { type: JcgmIdentifier };

export class JcgmUrnGenerator extends BaseUrnGenerator<JcgmIdentifier> {
  generate(): string {
    const kind = this.identifier.constructor.polymorphicName.slice("pubid:jcgm:".length);
    if (kind === "meeting") {
      const parts = ["urn", "jcgm", "meeting"];
      if (this.identifier.number) parts.push(this.identifier.number);
      const year = this.identifier.date?.year;
      if (year !== undefined) parts.push(year);
      return parts.join(":");
    }
    if (kind === "amendment" || kind === "corrigendum") {
      const base = this.identifier.base;
      if (!base) return "urn:jcgm:unknown";
      const parts = [...base.baseUrnParts()];
      parts.push(kind);
      if (this.identifier.number) parts.push(this.identifier.number);
      const rendered = this.identifier.date?.render("urn");
      if (rendered !== undefined && rendered !== "") parts.push(rendered);
      return parts.join(":");
    }
    // generate_base_urn: GUM guides carry the "gum.N" number form;
    // guide/gum_guide type codes are implied and never appended.
    if (kind === "gum-guide" && this.identifier.number !== undefined) {
      const parts = ["urn", "jcgm", `gum.${this.identifier.number}`];
      const rendered = this.identifier.date?.render("urn");
      if (rendered !== undefined && rendered !== "") parts.push(rendered);
      if (this.identifier.languages.length > 0) {
        parts.push(this.identifier.languages.map((l) => l.code).join(","));
      }
      return parts.join(":");
    }
    const parts = [...this.identifier.baseUrnParts()];
    if (this.identifier.languages.length > 0) {
      parts.push(this.identifier.languages.map((l) => l.code).join(","));
    }
    return parts.join(":");
  }
}
for (const klass of Object.values(KIND_CLASSES)) {
  (klass as unknown as Record<string, unknown>).urnGenerator = JcgmUrnGenerator;
}
