import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The easc model — moved verbatim from the former hand entry. Cyrillic
 * surface forms ("ПМГ 03-2025") with Latin transliterations;
 * series/variant normalize to Latin canonical in the hash, the human
 * form renders Cyrillic.
 */

export type EascSeries = "PMG" | "RMG";

export const CYRILLIC_SERIES: Record<EascSeries, string> = { PMG: "ПМГ", RMG: "РМГ" };

function eascClass(series: EascSeries): IdentifierStatic {
  class EascSeriesIdentifier extends BaseIdentifier {
    static polymorphicName = `pubid:easc:${series.toLowerCase()}`;
    static attributes = extendAttributes(BaseIdentifier, {
      series: { type: "string" },
      variant: { type: "string" },
      number: { type: "string" },
      year: { type: "string" },
    });
    static mappings = keyValue(
      { wire: "series", to: "series" },
      { wire: "variant", to: "variant" },
      { wire: "number", to: "number" },
      { wire: "year", to: "year" },
    );

    declare readonly series: EascSeries;
    declare readonly variant: string | undefined;
    declare readonly number: string;
    declare readonly year: string | undefined;

    render(): string {
      let result = CYRILLIC_SERIES[series];
      if (this.variant === "V") result += " В";
      result += ` ${this.number}`;
      if (this.year !== undefined) result += `-${this.year}`;
      return result;
    }
  }
  class EascUrnGenerator extends BaseUrnGenerator<EascSeriesIdentifier> {
    generate(): string {
      const parts = ["urn", "easc", this.identifier.series.toLowerCase()];
      if (this.identifier.variant !== undefined) parts.push(this.identifier.variant.toLowerCase());
      parts.push(this.identifier.number);
      if (this.identifier.year !== undefined) parts.push(this.identifier.year);
      return parts.join(":");
    }
  }
  (EascSeriesIdentifier as unknown as Record<string, unknown>).urnGenerator = EascUrnGenerator;
  registerType(EascSeriesIdentifier as unknown as IdentifierStatic);
  return EascSeriesIdentifier as unknown as IdentifierStatic;
}

export const SERIES_CLASSES: Record<EascSeries, IdentifierStatic> = {
  PMG: eascClass("PMG"),
  RMG: eascClass("RMG"),
};
