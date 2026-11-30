import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The oasis model — moved verbatim from the former hand entry. The
 * grammar strips "OASIS " and captures the slug verbatim; the builder
 * decomposes it order-independently by classifying WHOLE dash-fragments
 * (the delta in implementation.ts). `original` alone drives the human
 * form; the URN percent-encodes only the space and stray "]" of
 * malformed records.
 */

class OasisUrnGenerator extends BaseUrnGenerator<OasisIdentifier> {
  generate(): string {
    const slug = this.identifier.original.replace(/[ \]]/g, (c) => (c === " " ? "%20" : "%5D"));
    return `urn:oasis:${slug}`;
  }
}

export class OasisIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:oasis:standard";
  static attributes = extendAttributes(BaseIdentifier, {
    original: { type: "string" },
    number: { type: "string" },
    version: { type: "string" },
    stage: { type: "string" },
    part: { type: "string" },
    label: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "original", to: "original" },
    { wire: "number", to: "number" },
    { wire: "version", to: "version" },
    { wire: "stage", to: "stage" },
    { wire: "part", to: "part" },
    { wire: "label", to: "label" },
  );
  static urnGenerator = OasisUrnGenerator;

  declare readonly original: string;
  declare readonly number: string | undefined;
  declare readonly version: string | undefined;
  declare readonly stage: string | undefined;
  declare readonly part: string | undefined;
  declare readonly label: string | undefined;

  render(): string {
    return `OASIS ${this.original}`;
  }
}
registerType(OasisIdentifier as unknown as IdentifierStatic);
