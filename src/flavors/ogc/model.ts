import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The ogc model — moved verbatim from the former hand entry.
 * "<yy>-<nnn>[<revision>]" with no publisher token in the printed
 * form; strings preserve zero padding; the revision normalizes to
 * lower case. URN: urn:ogc:<year>:<number>[:<revision>] (the Ruby
 * flavor's generator).
 */

class OgcUrnGenerator extends BaseUrnGenerator<OgcIdentifier> {
  generate(): string {
    const parts = ["urn", "ogc", this.identifier.year, this.identifier.number];
    if (this.identifier.revision !== undefined) parts.push(this.identifier.revision);
    return parts.join(":");
  }
}

export class OgcIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:ogc:document";
  static attributes = extendAttributes(BaseIdentifier, {
    year: { type: "string" },
    number: { type: "string" },
    revision: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "year", to: "year" },
    { wire: "number", to: "number" },
    { wire: "revision", to: "revision" },
  );
  static urnGenerator = OgcUrnGenerator;

  declare readonly year: string;
  declare readonly number: string;
  declare readonly revision: string | undefined;

  render(): string {
    return `${this.year}-${this.number}${this.revision ?? ""}`;
  }
}
registerType(OgcIdentifier as unknown as IdentifierStatic);
