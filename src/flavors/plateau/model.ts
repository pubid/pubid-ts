import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The plateau model — moved verbatim from the former hand entry.
 * 1:1 port of lib/pubid/plateau/ on the unified model. Handbook/
 * Technical Report with INTEGER number/annex, 第X.Y版 editions, legacy
 * Latin forms. URN: urn:plateau:handbook|tr:<nn>[:<aa>] with %02d
 * padding.
 */

export type PlateauKind = "handbook" | "technical-report";

export const KIND_TYPES: Record<PlateauKind, string> = {
  handbook: "pubid:plateau:handbook",
  "technical-report": "pubid:plateau:technical-report",
};

const pad2 = (n: number): string => String(n).padStart(2, "0");

function plateauClass(kind: PlateauKind): IdentifierStatic {
  const isHandbook = kind === "handbook";
  class PlateauKindIdentifier extends BaseIdentifier {
    static polymorphicName = KIND_TYPES[kind];
    static attributes = extendAttributes(BaseIdentifier, {
      number: { type: "integer" },
      annex: { type: "integer" },
      edition: { type: "string" },
      // The volume label MLIT prints after the edition: "本編" (the main
      // volume alone) or "本編＋付録" (main volume and appendix, one
      // PDF). A nil volume means the publication has no volume label:
      // "#00 第5.0版" does not subsume "#00 第5.0版 本編＋付録".
      volume: { type: "string" },
    });
    static mappings = keyValue(
      { wire: "number", to: "number" },
      { wire: "edition", to: "edition" },
      { wire: "annex", to: "annex" },
      { wire: "volume", to: "volume" },
    );

    declare readonly number: number;
    declare readonly annex: number | undefined;
    declare readonly edition: string | undefined;
    declare readonly volume: string | undefined;

    render(): string {
      let result = `PLATEAU ${isHandbook ? "Handbook" : "Technical Report"} #${pad2(this.number)}`;
      if (this.annex !== undefined) result += `-${this.annex}`;
      if (isHandbook && this.edition !== undefined) result += ` 第${this.edition}版`;
      if (this.volume !== undefined) result += ` ${this.volume}`;
      return result;
    }
  }
  class PlateauUrnGenerator extends BaseUrnGenerator<InstanceType<IdentifierStatic>> {
    generate(): string {
      const id = this.identifier as unknown as { number: number; annex?: number };
      const parts = ["urn", "plateau", isHandbook ? "handbook" : "tr", pad2(id.number)];
      if (id.annex !== undefined) parts.push(pad2(id.annex));
      return parts.join(":");
    }
  }
  (PlateauKindIdentifier as unknown as Record<string, unknown>).urnGenerator = PlateauUrnGenerator;
  registerType(PlateauKindIdentifier as unknown as IdentifierStatic);
  return PlateauKindIdentifier as unknown as IdentifierStatic;
}

export const KIND_CLASSES: Record<PlateauKind, IdentifierStatic> = {
  handbook: plateauClass("handbook"),
  "technical-report": plateauClass("technical-report"),
};
