import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";
import { PubidDate } from "../../model/component.js";

/**
 * The calconnect model — moved verbatim from the former hand entry.
 * Port of lib/pubid/calconnect/ on the unified model — the flavor that
 * motivated it. Shape: CC[/<series>] <number>[:<date>]. The publication
 * date is a PubidDate serialized FLAT as year/month/day through three
 * converter mappings (Ruby's `map "year", with: {to: :year_to_kv}` trio);
 * a partial (date-less) reference simply has no date attribute. URN:
 * urn:calconnect[:<series>]:<number>[:<full date>].
 */

class CalconnectUrnGenerator extends BaseUrnGenerator<CalconnectIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "calconnect"];
    if (id.series !== undefined) parts.push(id.series);
    parts.push(id.number);
    const date = id.date?.render();
    if (date !== undefined && date !== "") parts.push(date);
    return parts.join(":");
  }
}

export class CalconnectIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:calconnect:standard";
  static attributes = extendAttributes(BaseIdentifier, {
    series: { type: "string" },
    number: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "series", to: "series" },
    { wire: "number", to: "number" },
    {
      wire: "year",
      to: "date",
      toWire: (m) => (m["date"] as PubidDate | undefined)?.year,
      fromWire: (h) =>
        h["year"] === undefined || h["year"] === null
          ? undefined
          : new PubidDate({
              year: String(h["year"]),
              month: h["month"] as string | undefined,
              day: h["day"] as string | undefined,
            }),
    },
    { wire: "month", to: "date", toWire: (m) => (m["date"] as PubidDate | undefined)?.month, fromWire: () => undefined },
    { wire: "day", to: "date", toWire: (m) => (m["date"] as PubidDate | undefined)?.day, fromWire: () => undefined },
  );
  static urnGenerator = CalconnectUrnGenerator;

  declare readonly series: string | undefined;
  declare readonly number: string;
  declare readonly date: PubidDate | undefined;

  render(): string {
    const prefix = this.series === undefined ? "CC " : `CC/${this.series} `;
    const date = this.date?.render();
    return `${prefix}${this.number}${date === undefined || date === "" ? "" : `:${date}`}`;
  }
}
registerType(CalconnectIdentifier as unknown as IdentifierStatic);
