import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";

/**
 * The omg model — moved verbatim from the former hand entry (the
 * builder mirrors Pubid::Omg; the Ruby flavor has no urn_generator, so
 * toUrn() resolves to the base template: only `part` hits a slot,
 * deriving "urn:omg:-PDF" / bare "urn:omg").
 */

export class OmgIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:omg:specification";
  static attributes = extendAttributes(BaseIdentifier, {
    acronym: { type: "string" },
    version: { type: "string" },
    part: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "acronym", to: "acronym" },
    { wire: "version", to: "version" },
    { wire: "part", to: "part" },
  );

  declare readonly acronym: string;
  declare readonly version: string | undefined;
  declare readonly part: string | undefined;

  render(): string {
    let result = `OMG ${this.acronym}`;
    if (this.version !== undefined) result += ` ${this.version}`;
    if (this.part !== undefined) result += ` ${this.part}`;
    return result;
  }
}
registerType(OmgIdentifier as unknown as IdentifierStatic);
