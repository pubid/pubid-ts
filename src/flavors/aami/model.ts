import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { keyValue, extendAttributes, type AttributeTable, type FieldMapping } from "../../model/attribute.js";
import { Publisher } from "../../model/component.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * Port of lib/pubid/aami (pubid#921): the AAMI store's designations as the
 * BSI storefront resells them — "AAMI TIR30:2011 (2016)", "AAMI/IEC
 * TIR80001-2-7:2014", "AAMI HIT1000-4(PS):2020", the ANSI accreditation
 * chain "ANSI/AAMI/IEC TIR80001-1-2:2012", and the store's tails: the
 * amendment chain, the printing variant, the MOD adoption note, a named
 * corrigendum, the prose amendment annotation and the register's
 * "[HISTORICAL]" tag.
 */

/** One amendment of the store's amendment chain. */
export interface AamiAmendment {
  separator: string | undefined;
  kind: string | undefined;
  number: string | undefined;
  year: string | undefined;
  reaffirmation: string | undefined;
}

const BASE_ATTRS: AttributeTable = {
  series: { type: "string" },
  number: { type: "string" },
  year: { type: "string" },
  reaffirmation: { type: "string" },
  ps_marker: { type: "string" },
  amendments: { type: Object },
  variant: { type: "string" },
  adoption: { type: "string", equalityIgnored: true },
  corrigendum: { type: "string" },
  amendments_note: { type: "string", equalityIgnored: true },
  historical: { type: "string", equalityIgnored: true },
  publisher: { type: Publisher, default: () => new Publisher({ body: "AAMI" }) },
  copublishers: { type: Publisher, collection: true },
  accreditors: { type: Publisher, collection: true },
};

const BASE_MAPPINGS: FieldMapping[] = keyValue(
  { wire: "publisher", to: "publisher" },
  { wire: "copublishers", to: "copublishers" },
  { wire: "accreditors", to: "accreditors" },
  { wire: "series", to: "series" },
  { wire: "number", to: "number" },
  { wire: "ps_marker", to: "ps_marker" },
  { wire: "year", to: "year" },
  { wire: "reaffirmation", to: "reaffirmation" },
  { wire: "amendments", to: "amendments" },
  { wire: "variant", to: "variant" },
  { wire: "adoption", to: "adoption" },
  { wire: "corrigendum", to: "corrigendum" },
  { wire: "amendments_note", to: "amendments_note" },
  { wire: "historical", to: "historical" },
);

export abstract class AamiIdentifier extends BaseIdentifier {
  static attributes = extendAttributes(BaseIdentifier, BASE_ATTRS);
  static mappings = BASE_MAPPINGS;

  declare readonly series: string | undefined;
  declare readonly number: string | undefined;
  declare readonly year: string | undefined;
  declare readonly reaffirmation: string | undefined;
  declare readonly ps_marker: string | undefined;
  declare readonly amendments: AamiAmendment[] | undefined;
  declare readonly variant: string | undefined;
  declare readonly adoption: string | undefined;
  declare readonly corrigendum: string | undefined;
  declare readonly amendments_note: string | undefined;
  declare readonly historical: string | undefined;
  declare readonly publisher: { body: string } | undefined;
  declare readonly copublishers: { body: string }[] | undefined;
  declare readonly accreditors: { body: string }[] | undefined;

  /** Ruby ==: the amendment separator is spelling-only (the gem's
   * equality_ignored :separator), like the adoption/notes/historical facets. */
  protected override equalityHash(): Record<string, unknown> {
    const hash = super.equalityHash();
    const amendments = hash["amendments"];
    if (Array.isArray(amendments)) {
      hash["amendments"] = amendments.map((entry) => {
        if (entry === null || typeof entry !== "object") return entry;
        const stripped = { ...(entry as Record<string, unknown>) };
        delete stripped["separator"];
        return stripped;
      });
    }
    return hash;
  }

  render(): string {
    const group = [
      ...(this.accreditors ?? []).map((a) => a.body),
      this.publisher?.body ?? "AAMI",
      ...(this.copublishers ?? []).map((c) => c.body),
    ].filter((body) => body.length > 0);
    let result = `${group.join("/")} `;
    if (this.series !== undefined) result += this.series;
    if (this.number !== undefined) result += this.number;
    if (this.ps_marker !== undefined) result += `(${this.ps_marker})`;
    if (this.year !== undefined) result += `:${this.year}`;
    if (this.reaffirmation !== undefined) result += ` (${this.reaffirmation})`;
    for (const amendment of this.amendments ?? []) {
      result += `${amendment.separator ?? ""}${amendment.kind ?? ""}${amendment.number ?? ""}`;
      if (amendment.year !== undefined) result += `:${amendment.year}`;
      if (amendment.reaffirmation !== undefined) result += `/(R)${amendment.reaffirmation}`;
    }
    if (this.variant !== undefined) result += ` (${this.variant})`;
    if (this.adoption !== undefined) result += ` (${this.adoption})`;
    if (this.corrigendum !== undefined) result += ` ${this.corrigendum}`;
    if (this.amendments_note !== undefined) result += ` ${this.amendments_note}`;
    if (this.historical !== undefined) result += ` [${this.historical}]`;
    return result;
  }
}

class AamiUrnGenerator extends BaseUrnGenerator<AamiIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "aami"];
    if (id.number !== undefined) parts.push(id.number);
    if (id.year !== undefined) parts.push(id.year);
    if (id.series !== undefined) parts.push(`series.${id.series}`);
    if (id.reaffirmation !== undefined) parts.push(`reaff.${id.reaffirmation}`);
    if (id.ps_marker !== undefined) parts.push(`ps.${id.ps_marker}`);
    if (id.copublishers !== undefined && id.copublishers.length > 0) {
      parts.push(`copub.${id.copublishers.map((c) => c.body.toLowerCase()).join("-")}`);
    }
    const amendments = id.amendments ?? [];
    if (amendments.length > 0) {
      parts.push(`amd.${amendments.map((a) => `${a.kind ?? ""}${a.number ?? ""}`).join(",")}`);
      const years = amendments.map((a) => a.year).filter((y): y is string => y !== undefined);
      if (years.length > 0) parts.push(`amdyear.${years.join(",")}`);
      const reaffs = amendments
        .map((a) => a.reaffirmation)
        .filter((y): y is string => y !== undefined);
      if (reaffs.length > 0) parts.push(`amdreaff.${reaffs.join(",")}`);
    }
    if (id.variant !== undefined) parts.push(`variant.${id.variant.toLowerCase().replace(/ /g, "-")}`);
    if (id.corrigendum !== undefined) {
      parts.push(`corrig.${id.corrigendum.toLowerCase().replace(/ /g, "-")}`);
    }
    parts.push("standard");
    return parts.join(":");
  }
}

export class AamiStandard extends AamiIdentifier {
  static polymorphicName = "pubid:aami:standard";
  static urnGenerator = AamiUrnGenerator;
}
registerType(AamiStandard as unknown as IdentifierStatic);
