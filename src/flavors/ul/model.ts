import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { keyValue, extendAttributes, type AttributeTable, type FieldMapping } from "../../model/attribute.js";
import { Publisher } from "../../model/component.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * Port of lib/pubid/ul (pubid#930): the bare UL designation UL's own
 * catalogue and the BSI storefront print — "UL 62368-1", "UL 62368-1:2020",
 * "UL 94", "UL 746C", "UL 486A-486B", "UL 60335-2-40", and the UL Canada
 * mark the storefront resells its Canadian standards under ("ULC 125"). The
 * ANSI/UL joint designations ("ANSI/UL 4600") stay on the ansi flavor.
 */

const BASE_ATTRS: AttributeTable = {
  number: { type: "string" },
  year: { type: "string" },
  publisher: { type: Publisher, default: () => new Publisher({ body: "UL" }) },
};

const BASE_MAPPINGS: FieldMapping[] = keyValue(
  { wire: "number", to: "number" },
  { wire: "year", to: "year" },
  { wire: "publisher", to: "publisher" },
);

export abstract class UlIdentifier extends BaseIdentifier {
  static attributes = extendAttributes(BaseIdentifier, BASE_ATTRS);
  static mappings = BASE_MAPPINGS;

  declare readonly number: string | undefined;
  declare readonly year: string | undefined;
  declare readonly publisher: { body: string } | undefined;

  render(): string {
    const publisherGroup = this.publisher?.body ?? "UL";
    let result = `${publisherGroup} `;
    result += this.number ?? "";
    if (this.year !== undefined) result += `:${this.year}`;
    return result;
  }
}

class UlUrnGenerator extends BaseUrnGenerator<UlIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "ul"];
    if (id.number !== undefined) parts.push(id.number);
    if (id.year !== undefined) parts.push(id.year);
    parts.push("standard");
    return parts.join(":");
  }
}

export class UlStandard extends UlIdentifier {
  static polymorphicName = "pubid:ul:standard";
  static urnGenerator = UlUrnGenerator;
}
registerType(UlStandard as unknown as IdentifierStatic);
