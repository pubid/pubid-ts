//! The jis model: the identifier classes, the URN generator and the
//! part extractor — the semantic delta the builder and both entries
//! share (the parse lane is the generated substrate,
//! pubid/pubid-grammar#164).

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

export type JisKind =
  | "japanese-industrial-standard"
  | "technical-report"
  | "technical-specification"
  | "amendment"
  | "corrigendum"
  | "explanation";

const KIND_PREFIXES: Record<string, string | undefined> = {
  "japanese-industrial-standard": undefined,
  "technical-report": "TR",
  "technical-specification": "TS",
};

export abstract class JisIdentifier extends BaseIdentifier {
  // The bare SYMBOL face (`symbol: ""`, rendered "…SYMBOL") and the
  // no-symbol face (`symbol` undefined) are distinct states of a
  // two-valued attribute — the match is absolute equality, blank-vs-blank
  // included (the gem's subset_attribute_match? override, pubid main
  // ef8f041c / 2.0.45). Declared exact-blank rather than strict: the
  // strict nil≈empty shortcut is exactly the tolerance this law rejects,
  // and the gem likewise routes :symbol before both strict and value
  // matching.
  static subsetExactBlanks = ["symbol"];
  declare readonly series: string | undefined;
  declare readonly number: number | string | undefined;
  declare readonly parts: string[] | undefined;
  declare readonly year: number | undefined;
  declare readonly language: string | undefined;
  declare readonly language_before_year: boolean | undefined;
  declare readonly all_parts: boolean | undefined;
  declare readonly reaffirmed: boolean | undefined;
  declare readonly symbol: string | undefined;
  declare readonly base: JisIdentifier | undefined;

  /** The rendered document code, e.g. "B 0205-1". */
  code(): string | undefined {
    if (this.base !== undefined) return this.base.code();
    if (this.series === undefined || this.number === undefined) return undefined;
    let result = `${this.series} ${this.number}`;
    if (this.parts !== undefined) result += this.parts.map((p) => `-${p}`).join("");
    return result;
  }

  yearWithReaffirmation(): string {
    return `${this.year}${this.reaffirmed === true ? "R" : ""}`;
  }

  /** The ":year[R]" and "(lang)" tail, in the order the source used
   *  (ruby year_and_language). */
  yearAndLanguage(): string {
    const yearPart = this.year !== undefined ? `:${this.yearWithReaffirmation()}` : "";
    const langPart = this.language !== undefined ? `(${this.language})` : "";
    return this.language_before_year === true ? langPart + yearPart : yearPart + langPart;
  }

  symbolSuffix(): string {
    if (this.symbol === undefined) return "";
    return this.symbol === "" ? " SYMBOL" : ` SYMBOL ${this.symbol}`;
  }

  supplementNotation(): string {
    return "";
  }
}

const JIS_MAPPINGS = keyValue(
  { wire: "series", to: "series" },
  { wire: "number", to: "number" },
  { wire: "parts", to: "parts" },
  { wire: "year", to: "year" },
  { wire: "language", to: "language" },
  { wire: "language_before_year", to: "language_before_year" },
  { wire: "all_parts", to: "all_parts" },
  { wire: "reaffirmed", to: "reaffirmed" },
  { wire: "symbol", to: "symbol" },
);

function jisClass(kind: JisKind): IdentifierStatic {
  const isSupplement = kind === "amendment" || kind === "corrigendum" || kind === "explanation";
  class JisKindIdentifier extends JisIdentifier {
    static polymorphicName = `pubid:jis:${kind}`;
    static attributes = isSupplement
      ? extendAttributes(BaseIdentifier, {
          base: { type: JisIdentifier as unknown as IdentifierStatic },
          number: { type: "integer" },
          year: { type: "integer" },
          reaffirmed: { type: "boolean" },
        })
      : extendAttributes(BaseIdentifier, {
          series: { type: "string" },
          number: { type: "string" },
          parts: { type: "string", collection: true },
          year: { type: "integer" },
          language: { type: "string" },
          language_before_year: { type: "boolean", equalityIgnored: true },
          all_parts: { type: "boolean", default: false },
          reaffirmed: { type: "boolean" },
          symbol: { type: "string" },
        });
    static mappings = isSupplement
      ? keyValue(
          { wire: "number", to: "number" },
          { wire: "year", to: "year" },
          { wire: "reaffirmed", to: "reaffirmed" },
          { wire: "base", to: "base" },
        )
      : JIS_MAPPINGS;

    render(): string {
      if (isSupplement) {
        const result = `${this.base?.render() ?? ""}/${this.supplementNotation()}`;
        return result + this.symbolSuffix();
      }
      const typePrefix = KIND_PREFIXES[kind];
      let result = typePrefix === undefined ? "JIS" : `JIS ${typePrefix}`;
      result += ` ${this.code()}`;
      result += this.yearAndLanguage();
      if (this.all_parts === true) result += "（規格群）";
      return result + this.symbolSuffix();
    }

    supplementNotation(): string {
      // The #745 year tail: ":YYYY[R]" when the year exists, a bare "R"
      // for a yearless reaffirmation, "" otherwise — never the dangling
      // colon the grammar rejects.
      const yearTail =
        this.year !== undefined && this.year !== null
          ? `:${this.yearWithReaffirmation()}`
          : this.reaffirmed === true
          ? "R"
          : "";
      if (kind === "amendment") return `AMD ${this.number}${yearTail}`;
      if (kind === "corrigendum") return `CORRIGENDUM ${this.number}${yearTail}`;
      if (kind === "explanation") {
        return this.number === undefined ? "EXPL" : `EXPL ${this.number}`;
      }
      return "";
    }
  }
  registerType(JisKindIdentifier as unknown as IdentifierStatic);
  return JisKindIdentifier as unknown as IdentifierStatic;
}

export const KIND_CLASSES: Record<JisKind, IdentifierStatic> = {
  "japanese-industrial-standard": jisClass("japanese-industrial-standard"),
  "technical-report": jisClass("technical-report"),
  "technical-specification": jisClass("technical-specification"),
  amendment: jisClass("amendment"),
  corrigendum: jisClass("corrigendum"),
  explanation: jisClass("explanation"),
};

export type WesKind =
  | "welding-engineering-standard"
  | "welding-engineering-technical-report"
  | "welding-engineering-technical-specification";

const WES_TYPE_PREFIXES: Record<string, string | undefined> = {
  "welding-engineering-standard": undefined,
  "welding-engineering-technical-report": "TR",
  "welding-engineering-technical-specification": "TS",
};

// WES 7700-1:2019 — JSA sells Welding Engineering Standards next to JIS,
// so they parse through the JIS flavor, but the id carries no series
// letter and no JIS prefix ("WES" is the root of the designation). The
// TR/TS type token after the root picks the WES TR / WES TS classes
// (pubid#716): "WES TR 2032" is not "WES 2032" and not "TR Z 2032".
function wesClass(kind: WesKind): IdentifierStatic {
  class JisWesIdentifier extends JisIdentifier {
    static polymorphicName = `pubid:jis:${kind}`;
    static attributes = extendAttributes(BaseIdentifier, {
      number: { type: "string" },
      parts: { type: "string", collection: true },
      year: { type: "integer" },
      language: { type: "string" },
      language_before_year: { type: "boolean", equalityIgnored: true },
      all_parts: { type: "boolean", default: false },
      reaffirmed: { type: "boolean" },
      symbol: { type: "string" },
    });
    static mappings = keyValue(
      { wire: "number", to: "number" },
      { wire: "parts", to: "parts" },
      { wire: "year", to: "year" },
      { wire: "language", to: "language" },
      { wire: "language_before_year", to: "language_before_year" },
      { wire: "all_parts", to: "all_parts" },
      { wire: "reaffirmed", to: "reaffirmed" },
      { wire: "symbol", to: "symbol" },
    );

    code(): string | undefined {
      if (this.base !== undefined) return this.base.code();
      const prefix = WES_TYPE_PREFIXES[kind];
      const root = prefix === undefined ? "WES" : `WES ${prefix}`;
      let result = `${root} ${this.number}`;
      if (this.parts !== undefined) result += this.parts.map((p) => `-${p}`).join("");
      return result;
    }

    render(): string {
      let result = this.code() ?? "";
      result += this.yearAndLanguage();
      if (this.all_parts === true) result += "（規格群）";
      return result + this.symbolSuffix();
    }
  }
  registerType(JisWesIdentifier as unknown as IdentifierStatic);
  return JisWesIdentifier as unknown as IdentifierStatic;
}

export const WES_CLASSES: Record<WesKind, IdentifierStatic> = {
  "welding-engineering-standard": wesClass("welding-engineering-standard"),
  "welding-engineering-technical-report": wesClass("welding-engineering-technical-report"),
  "welding-engineering-technical-specification": wesClass("welding-engineering-technical-specification"),
};

class JisUrnGenerator extends BaseUrnGenerator<JisIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "jis"];
    const code = id.code();
    if (code !== undefined) parts.push(code);
    if (id.year !== undefined) parts.push(String(id.year));
    if (id.language !== undefined) parts.push(id.language.toLowerCase());
    if (id.all_parts === true) parts.push("all");
    const notation = id.supplementNotation();
    if (id.base !== undefined && notation !== "") {
      parts.push(notation.toLowerCase());
    }
    return parts.join(":");
  }
}
for (const klass of [...Object.values(KIND_CLASSES), ...Object.values(WES_CLASSES)]) {
  (klass as unknown as Record<string, unknown>).urnGenerator = JisUrnGenerator;
}

export function isObj(v: Tree): v is TreeObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function extractParts(raw: Tree): string[] {
  if (Array.isArray(raw)) {
    return raw.map((p) => (isObj(p) ? String(p["part"]) : String(p)));
  }
  if (isObj(raw) && raw["part"] !== undefined) return [String(raw["part"])];
  return [];
}
