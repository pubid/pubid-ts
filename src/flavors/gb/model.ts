import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseBuilder } from "../../model/builder.js";
import { PubidDate, Publisher } from "../../model/component.js";

/**
 * The gb model — moved verbatim from the former hand entry. The series
 * code lives in the inherited `publisher` (a Publisher, flattened to
 * its body scalar via the class's flat-scalar entry — the CEN
 * precedent); mandate is split out of an inline /T|/Z; date flattens to
 * `year` (shared rule). No Ruby urn_generator: the BASE template
 * derives urn:gb:<publisher>:<number>[:-part][:year] with the publisher
 * lowercased.
 */

export class GbIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:gb:standard";
  static attributes = extendAttributes(BaseIdentifier, {
    publisher: { type: Publisher },
    mandate: { type: "string" },
    number: { type: "string" },
    part: { type: "string" },
  });
  static mappings = keyValue(
    {
      wire: "publisher",
      to: "publisher",
      // The flat wire form is the Publisher's body scalar; rebuild the
      // component on deserialize (lutaml coerces it on the Ruby side).
      fromWire: (hash) => {
        const value = hash["publisher"];
        return typeof value === "string" ? new Publisher({ body: value }) : value;
      },
    },
    { wire: "mandate", to: "mandate" },
    { wire: "number", to: "number" },
    { wire: "part", to: "part" },
    { wire: "date", to: "date" },
  );
  // GB's flat-scalar entry: the Publisher serializes as its body scalar.
  static flatScalarComponents = { publisher: "publisher" };
  static flatScalarFields = { publisher: "body" };

  declare readonly publisher: Publisher;
  declare readonly mandate: string | undefined;
  declare readonly number: string;
  declare readonly part: string | undefined;
  declare readonly date: PubidDate | undefined;

  render(): string {
    let code = this.publisher.body;
    if (this.mandate !== undefined && !code.includes("/")) code += `/${this.mandate}`;
    let numberPortion = this.number;
    if (this.part !== undefined) numberPortion += `.${this.part}`;
    if (this.date !== undefined && this.date.year !== undefined) numberPortion += `-${this.date.year}`;
    return `${code} ${numberPortion}`;
  }
}
registerType(GbIdentifier as unknown as IdentifierStatic);

// The document a member names: without its part and its edition (the
// attributes an all-parts reference ignores).
function gbDocumentOf(member: GbIdentifier): GbIdentifier {
  const r = member as unknown as Record<string, unknown>;
  return new GbIdentifier({
    publisher: r["publisher"],
    mandate: r["mandate"],
    number: r["number"],
  });
}

// "GB/T 5606 (all parts)" names every part of one document: the wrapper
// holds the member identifiers (gem #433 - the mark is a class, not a
// flag), renders the document plus the suffix, and URNs as the document.
export class GbAllPartsIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:gb:all-parts";
  static get attributes() {
    return extendAttributes(BaseIdentifier, {
      identifiers: { type: GbIdentifier as unknown as IdentifierStatic, collection: true },
    });
  }
  static get mappings() {
    return [{ wire: "identifiers", to: "identifiers" } as never];
  }

  declare readonly identifiers: GbIdentifier[];

  render(): string {
    const first = this.identifiers[0];
    return `${first === undefined ? "" : gbDocumentOf(first).render()} (all parts)`;
  }

  toUrn(): string {
    const first = this.identifiers[0];
    return gbDocumentOf(first!).toUrn();
  }
}
registerType(GbAllPartsIdentifier as unknown as IdentifierStatic);
