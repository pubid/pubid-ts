import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { keyValue, extendAttributes, type AttributeTable, type FieldMapping } from "../../model/attribute.js";
import { Publisher } from "../../model/component.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * Port of lib/pubid/nema: the base class with the shared flat wire, the
 * single leaf type (Standard), the renderer and the URN generator
 * (pubid#863).
 */

const BASE_ATTRS: AttributeTable = {
  series: { type: "string" },
  series_separator: { type: "string", default: " ", equalityIgnored: true },
  year: { type: "string" },
  date_separator: { type: "string", default: "-", equalityIgnored: true },
  standard_keyword: { type: "string", equalityIgnored: true },
  affirmation_kind: { type: "string" },
  affirmation_year: { type: "string" },
  publisher: { type: Publisher, default: () => new Publisher({ body: "NEMA" }) },
};

const BASE_MAPPINGS: FieldMapping[] = keyValue(
  { wire: "number", to: "number" },
  { wire: "series", to: "series" },
  { wire: "series_separator", to: "series_separator" },
  { wire: "year", to: "year" },
  { wire: "date_separator", to: "date_separator" },
  { wire: "standard_keyword", to: "standard_keyword" },
  { wire: "affirmation_kind", to: "affirmation_kind" },
  { wire: "affirmation_year", to: "affirmation_year" },
  { wire: "publisher", to: "publisher" },
  { wire: "copublishers", to: "copublishers" },
);

export abstract class NemaIdentifier extends BaseIdentifier {
  static attributes = extendAttributes(BaseIdentifier, BASE_ATTRS);
  static mappings = BASE_MAPPINGS;

  declare readonly number: string | undefined;
  declare readonly series: string | undefined;
  declare readonly series_separator: string | undefined;
  declare readonly year: string | undefined;
  declare readonly date_separator: string | undefined;
  declare readonly standard_keyword: string | undefined;
  declare readonly affirmation_kind: string | undefined;
  declare readonly affirmation_year: string | undefined;
  declare readonly publisher: { body: string } | undefined;
  declare readonly copublishers: { body: string }[] | undefined;

  render(): string {
    const publisherGroup =
      this.copublishers !== undefined && this.copublishers.length > 0
        ? [...this.copublishers.map((p) => p.body), this.publisher?.body ?? "NEMA"].join("/")
        : (this.publisher?.body ?? "NEMA");
    let result = `${publisherGroup} `;
    if (this.standard_keyword !== undefined) result += "Standard ";
    if (this.series !== undefined) {
      result += `${this.series}${this.series_separator ?? " "}${this.number ?? ""}`;
    } else {
      result += this.number ?? "";
    }
    if (this.year !== undefined) result += `${this.date_separator ?? "-"}${this.year}`;
    if (this.affirmation_kind !== undefined && this.affirmation_year !== undefined) {
      result += ` (${this.affirmation_kind}${this.affirmation_year})`;
    }
    return result;
  }
}

class NemaUrnGenerator extends BaseUrnGenerator<NemaIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "nema"];
    if (id.number !== undefined) parts.push(id.number);
    if (id.year !== undefined) parts.push(id.year);
    if (id.series !== undefined) parts.push(`series.${id.series}`);
    if (id.affirmation_kind !== undefined && id.affirmation_year !== undefined) {
      parts.push(`affirm.${id.affirmation_kind}${id.affirmation_year}`);
    }
    if (id.copublishers !== undefined && id.copublishers.length > 0) {
      parts.push(`copub.${id.copublishers.map((c) => c.body.toLowerCase()).join("-")}`);
    }
    if (id.standard_keyword !== undefined) parts.push("stdword");
    parts.push("standard");
    return parts.join(":");
  }
}

export class NemaStandard extends NemaIdentifier {
  static polymorphicName = "pubid:nema:standard";
  static urnGenerator = NemaUrnGenerator;
}
registerType(NemaStandard as unknown as IdentifierStatic);
