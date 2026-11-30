//! The etsi model — the classes and registries of the coded ETSI
//! flavor (the port of lib/pubid/etsi/ on the unified model), split out
//! of the former single-file index so the semantic delta
//! (implementation.ts) can import the model without a cycle while the
//! node entry keeps the module path `flavors/etsi/index.js`.
//! "ETSI TYPE CODE[-parts][/A…/C…] [V…|ed.N] (YYYY-MM)". Compact
//! serialization: number/parts/minor flat, Version flattens to a scalar
//! + is_edition flag (omitted when false), Date to year/month. The
//! publisher constant is never serialized. Supplements carry only their
//! ordinal and the nested base; their URN is the BASE's URN — Ruby's
//! generator string-matches "SupplementIdentifier" on the class NAME,
//! which "Amendment" doesn't contain, so supplements fall through to
//! the base branch (corpus-recorded behavior, mirrored exactly).

import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";
import { Component, PubidDate } from "../../model/component.js";
import type { Tree, TreeObject } from "../../grammar/engine.js";

export const TYPES = ["I-ETS", "TCRTR", "GTS", "ETR", "ETS", "TBR", "NET", "EN", "ES", "EG", "TS", "GR", "GS", "SR", "TR"] as const;

/** ETSI Version component: "V1.2.3" or "ed.1". */
export class EtsiVersion extends Component {
  readonly version: string;
  readonly is_edition: boolean;

  constructor(attrs: Record<string, unknown>) {
    super();
    this.version = attrs["version"] as string;
    this.is_edition = (attrs["is_edition"] as boolean | undefined) ?? false;
  }

  render(): string {
    return this.is_edition ? `ed.${this.version}` : `V${this.version}`;
  }

  toWire(): Record<string, unknown> {
    return { version: this.version, is_edition: this.is_edition };
  }

  protected fieldIsDefaulted(name: string, value: unknown): boolean {
    return name === "is_edition" && value === false;
  }
}

export abstract class EtsiIdentifier extends BaseIdentifier {
  declare readonly type: string | undefined;
  declare readonly number: string | undefined;
  declare readonly minor: string | undefined;
  declare readonly parts: string[] | undefined;
  declare readonly version: EtsiVersion | undefined;
  declare readonly date: PubidDate | undefined;
  declare readonly base: EtsiIdentifier | undefined;

  /** Components::Code#to_s: number, minor after a space, parts dashed. */
  code(): string | undefined {
    if (this.number === undefined) return undefined;
    let result = this.number;
    if (this.minor !== undefined) result += ` ${this.minor}`;
    if (this.parts !== undefined) result += this.parts.map((p) => `-${p}`).join("");
    return result;
  }

  supplementNotation(): string {
    return "";
  }

  actualBase(): EtsiIdentifier {
    let current = this.base ?? this;
    while (current.base !== undefined) current = current.base;
    return current;
  }
}

// Version and Date flatten through converter mappings (Ruby's with: hooks).
const ETSI_MAPPINGS = keyValue(
  { wire: "type", to: "type" },
  { wire: "number", to: "number" },
  { wire: "parts", to: "parts" },
  { wire: "minor", to: "minor" },
  {
    wire: "version",
    to: "version",
    toWire: (m) => (m["version"] as EtsiVersion | undefined)?.version,
    fromWire: (h) =>
      h["version"] === undefined || h["version"] === null
        ? undefined
        : new EtsiVersion({ version: String(h["version"]), is_edition: h["is_edition"] === true }),
  },
  {
    wire: "is_edition",
    to: "version",
    toWire: (m) => ((m["version"] as EtsiVersion | undefined)?.is_edition ? true : undefined),
    fromWire: () => undefined,
  },
  {
    wire: "year",
    to: "date",
    toWire: (m) => (m["date"] as PubidDate | undefined)?.year,
    fromWire: (h) =>
      h["year"] === undefined || h["year"] === null
        ? undefined
        : new PubidDate({ year: String(h["year"]), month: h["month"] as string | undefined }),
  },
  { wire: "month", to: "date", toWire: (m) => (m["date"] as PubidDate | undefined)?.month, fromWire: () => undefined },
);

function etsiClass(kind: "etsi-standard" | "amendment" | "corrigendum"): IdentifierStatic {
  const isStandard = kind === "etsi-standard";
  class EtsiKindIdentifier extends EtsiIdentifier {
    static polymorphicName = `pubid:etsi:${kind}`;
    static attributes = isStandard
      ? extendAttributes(BaseIdentifier, {
          type: { type: "string" },
          number: { type: "string" },
          minor: { type: "string" },
          parts: { type: "string", collection: true, initializeEmpty: true },
          version: { type: EtsiVersion },
        })
      : extendAttributes(BaseIdentifier, {
          base: { type: EtsiIdentifier as unknown as IdentifierStatic },
          number: { type: "integer" },
        });
    static mappings = isStandard
      ? ETSI_MAPPINGS
      : keyValue(
          { wire: "number", to: "number" },
          { wire: "base", to: "base" },
        );

    render(): string {
      if (isStandard) {
        let result = `ETSI ${this.type} ${this.code()}`;
        if (this.version !== undefined) result += ` ${this.version.render()}`;
        const d = this.date?.render();
        if (d !== undefined && d !== "") result += ` (${d})`;
        return result;
      }
      // render_supplement: the innermost base code plus the chain of
      // notations ("/A1/C2"), innermost first.
      const notations: string[] = [];
      const collect = (id: EtsiIdentifier): void => {
        if (id.base !== undefined) {
          notations.unshift(`/${id.supplementNotation()}`);
          collect(id.base);
        }
      };
      collect(this as unknown as EtsiIdentifier);
      const actualBase = this.actualBase();
      let result = `ETSI ${actualBase.type} ${actualBase.code()}${notations.join("")}`;
      if (actualBase.version !== undefined) result += ` ${actualBase.version.render()}`;
      const d = actualBase.date?.render();
      if (d !== undefined && d !== "") result += ` (${d})`;
      return result;
    }

    supplementNotation(): string {
      const prefix = kind === "corrigendum" ? "C" : "A";
      return `${prefix}${(this as unknown as { number?: number }).number ?? ""}`;
    }

  }
  registerType(EtsiKindIdentifier as unknown as IdentifierStatic);
  return EtsiKindIdentifier as unknown as IdentifierStatic;
}

export const KIND_CLASSES = {
  "etsi-standard": etsiClass("etsi-standard"),
  amendment: etsiClass("amendment"),
  corrigendum: etsiClass("corrigendum"),
} as const;

export class EtsiUrnGenerator extends BaseUrnGenerator<EtsiIdentifier> {
  generate(): string {
    // Ruby's generator string-matches "SupplementIdentifier" on the
    // class NAME; "Amendment"/"Corrigendum" don't contain it, so every
    // supplement produces the BASE urn — mirrored exactly. The base's
    // type/code/version/date delegate transitively down a supplement
    // chain, i.e. they are the innermost standard's.
    const id = (this.identifier as unknown as EtsiIdentifier).actualBase();
    const parts = ["urn", "etsi"];
    if (id.type !== undefined) parts.push(id.type.toLowerCase());
    const code = id.code();
    if (code !== undefined) parts.push(code);
    if (id.version !== undefined) parts.push(id.version.render().toLowerCase());
    const d = id.date?.render();
    if (d !== undefined && d !== "") parts.push(d);
    return parts.join(":");
  }
}
for (const klass of Object.values(KIND_CLASSES)) {
  (klass as unknown as Record<string, unknown>).urnGenerator = EtsiUrnGenerator;
}

export function isObj(v: Tree): v is TreeObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
