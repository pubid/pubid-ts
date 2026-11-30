import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The iana model — moved verbatim from the former hand entry. Registry
 * slugs; the top-level slug is stored as `number`, the optional
 * sub-slug under the `sub_registry` wire name. URN:
 * urn:iana:<slug>[:<sub-slug>] (the Ruby flavor's own urn_generator,
 * mirrored as a template subclass).
 */

class IanaUrnGenerator extends BaseUrnGenerator<IanaIdentifier> {
  generate(): string {
    const parts = ["urn", "iana", this.identifier.number];
    if (this.identifier.sub_registry !== undefined) parts.push(this.identifier.sub_registry);
    return parts.join(":");
  }
}

export class IanaIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:iana:registry";
  static attributes = extendAttributes(BaseIdentifier, {
    number: { type: "string" },
    sub_registry: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "number", to: "number" },
    { wire: "sub_registry", to: "sub_registry" },
  );
  static urnGenerator = IanaUrnGenerator;

  declare readonly number: string;
  declare readonly sub_registry: string | undefined;

  render(): string {
    return this.sub_registry === undefined
      ? `IANA ${this.number}`
      : `IANA ${this.number}/${this.sub_registry}`;
  }
}

registerType(IanaIdentifier as unknown as IdentifierStatic);
