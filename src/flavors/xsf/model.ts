import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The xsf model — moved verbatim from the former hand entry. XEP
 * numbers, plus the two named documents ("XEP README", "XEP xxxx") kept
 * verbatim. URN: urn:xsf:xep:<number> (the Ruby flavor's own
 * generator).
 */

class XsfUrnGenerator extends BaseUrnGenerator<XsfIdentifier> {
  generate(): string {
    return ["urn", "xsf", "xep", this.identifier.number].join(":");
  }
}

export class XsfIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:xsf:xep";
  static attributes = extendAttributes(BaseIdentifier, {
    number: { type: "string" },
  });
  static mappings = keyValue({ wire: "number", to: "number" });
  static urnGenerator = XsfUrnGenerator;

  declare readonly number: string;

  render(): string {
    return `XEP ${this.number}`;
  }
}

registerType(XsfIdentifier as unknown as IdentifierStatic);
