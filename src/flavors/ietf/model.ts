import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";
import { ParseFailed } from "../../grammar/engine.js";

/**
 * The ietf model — moved verbatim from the former hand entry. Three
 * flat families keyed by leading token: RFC, the BCP/STD/FYI sub-series
 * (series derived from the class, never stored — `_type` already
 * carries it), and Internet-Drafts (slug including "draft-" in
 * `number`, optional trailing two-digit `version`). URNs:
 * urn:ietf:rfc:n / urn:ietf:{bcp|std|fyi}:n / urn:ietf:id:draft-slug[:v].
 */

export abstract class IetfIdentifier extends BaseIdentifier {
  declare readonly number: string | undefined;

  /** Fail loudly on a nil number rather than keying the index under "". */
  requireNumber(): string {
    if (this.number === undefined || this.number === "") {
      throw new ParseFailed(`Cannot render ${this.constructor.polymorphicName} with an empty number`, 0);
    }
    return this.number;
  }
}

class IetfUrnGenerator extends BaseUrnGenerator<IetfIdentifier> {
  generate(): string {
    const id = this.identifier as IetfIdentifier;
    if (id instanceof IetfRfc) return `urn:ietf:rfc:${id.requireNumber()}`;
    if (id instanceof IetfInternetDraft) {
      const base = `urn:ietf:id:${id.requireNumber()}`;
      return id.version === undefined ? base : `${base}:${id.version}`;
    }
    if (id instanceof IetfSubseriesBase) {
      return `urn:ietf:${id.seriesToken().toLowerCase()}:${id.requireNumber()}`;
    }
    throw new ParseFailed("IETF: not a concrete identifier", 0);
  }
}

export abstract class IetfSubseriesBase extends IetfIdentifier {
  static attributes = extendAttributes(BaseIdentifier, {
    number: { type: "string" },
  });
  static mappings = keyValue({ wire: "number", to: "number" });
  static urnGenerator = IetfUrnGenerator;

  abstract seriesToken(): string;

  render(): string {
    return `${this.seriesToken()} ${this.requireNumber()}`;
  }
}

export class IetfRfc extends IetfIdentifier {
  static polymorphicName = "pubid:ietf:rfc";
  static attributes = extendAttributes(BaseIdentifier, {
    number: { type: "string" },
  });
  static mappings = keyValue({ wire: "number", to: "number" });
  static urnGenerator = IetfUrnGenerator;

  render(): string {
    return `RFC ${this.requireNumber()}`;
  }
}
registerType(IetfRfc as unknown as IdentifierStatic);

function subseriesClass(kind: "bcp" | "std" | "fyi", token: string): new (a?: Record<string, unknown>) => IetfSubseriesBase {
  class IetfSubseriesKind extends IetfSubseriesBase {
    static polymorphicName = `pubid:ietf:${kind}`;
    seriesToken(): string {
      return token;
    }
  }
  registerType(IetfSubseriesKind as unknown as IdentifierStatic);
  return IetfSubseriesKind as unknown as new (a?: Record<string, unknown>) => IetfSubseriesBase;
}

export const SUBSERIES_CLASSES = {
  bcp: subseriesClass("bcp", "BCP"),
  std: subseriesClass("std", "STD"),
  fyi: subseriesClass("fyi", "FYI"),
};

export class IetfInternetDraft extends IetfIdentifier {
  static polymorphicName = "pubid:ietf:internet-draft";
  static attributes = extendAttributes(BaseIdentifier, {
    number: { type: "string" },
    version: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "number", to: "number" },
    { wire: "version", to: "version" },
  );
  static urnGenerator = IetfUrnGenerator;

  declare readonly version: string | undefined;

  render(): string {
    const number = this.requireNumber();
    return this.version === undefined ? number : `${number}-${this.version}`;
  }
}
registerType(IetfInternetDraft as unknown as IdentifierStatic);

export const SUBSERIES_TOKENS: Record<string, keyof typeof SUBSERIES_CLASSES> = {
  BCP: "bcp",
  STD: "std",
  FYI: "fyi",
};
