import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The ecma model — moved verbatim from the former hand entry. Four
 * printed forms (standard[-part], TR/, MEM/) with optional decimal
 * " ed<E>" and " vol<V>"; the space separator ("ECMA 6") normalizes to
 * the hyphen. URN: urn:ecma[:tr|mem]:<n>[:part-P][:ed-E][:vol-V].
 */

export type EcmaKind = "standard" | "technical-report" | "memento";

export const KIND_PREFIXES: Record<EcmaKind, string | undefined> = {
  standard: undefined,
  "technical-report": "TR",
  memento: "MEM",
};

function ecmaClass(kind: EcmaKind): IdentifierStatic {
  const prefix = KIND_PREFIXES[kind];
  class EcmaKindIdentifier extends BaseIdentifier {
    static polymorphicName = `pubid:ecma:${kind}`;
    // Ruby Pubid::Ecma declares subset_strict :part: a part-less ECMA
    // reference means "this document has none", not "any part".
    static subsetStrict = ["part"];
    static attributes = extendAttributes(BaseIdentifier, {
      number: { type: "string" },
      part: { type: "string" },
      edition: { type: "string" },
      volume: { type: "string" },
    });
    static mappings = keyValue(
      { wire: "number", to: "number" },
      { wire: "part", to: "part" },
      { wire: "edition", to: "edition" },
      { wire: "volume", to: "volume" },
    );

    declare readonly number: string;
    declare readonly part: string | undefined;
    declare readonly edition: string | undefined;
    declare readonly volume: string | undefined;

    render(): string {
      let core: string;
      if (prefix === undefined) {
        core = `ECMA-${this.number}${this.part === undefined ? "" : `-${this.part}`}`;
      } else {
        core = `ECMA ${prefix}/${this.number}`;
      }
      if (this.edition !== undefined) core += ` ed${this.edition}`;
      if (this.volume !== undefined) core += ` vol${this.volume}`;
      return core;
    }
  }
  class EcmaUrnGenerator extends BaseUrnGenerator<EcmaKindIdentifier> {
    generate(): string {
      const parts = ["urn", "ecma"];
      if (prefix !== undefined) parts.push(prefix.toLowerCase());
      parts.push(this.identifier.number);
      if (this.identifier.part !== undefined) parts.push(`part-${this.identifier.part}`);
      if (this.identifier.edition !== undefined) parts.push(`ed-${this.identifier.edition}`);
      if (this.identifier.volume !== undefined) parts.push(`vol-${this.identifier.volume}`);
      return parts.join(":");
    }
  }
  (EcmaKindIdentifier as unknown as Record<string, unknown>).urnGenerator = EcmaUrnGenerator;
  registerType(EcmaKindIdentifier as unknown as IdentifierStatic);
  return EcmaKindIdentifier as unknown as IdentifierStatic;
}

export const KIND_CLASSES: Record<EcmaKind, IdentifierStatic> = {
  standard: ecmaClass("standard"),
  "technical-report": ecmaClass("technical-report"),
  memento: ecmaClass("memento"),
};
