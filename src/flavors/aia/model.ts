import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { keyValue, extendAttributes, type AttributeTable, type FieldMapping } from "../../model/attribute.js";
import { Publisher } from "../../model/component.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * Port of lib/pubid/aia (pubid#936): the AIA (Aerospace Industries
 * Association) designations aia-aerospace.org and the monthly NAS/NASM
 * mailing memoranda print — the National Aerospace Standards (NAS
 * program), the converted MIL-specs (NASM/NAM), the metric NA prefix, the
 * MS military standards the program administers, and the association's own
 * publications (AIA R-017, AIA-07500-001, SGC-1).
 *
 * Four leaf types share the flat wire; the series token drives the type
 * dispatch, so the tree needs no separate type marker.
 */

interface TypeMeta {
  key: string;
  title: string;
  short: string | null;
}

const BASE_ATTRS: AttributeTable = {
  series: { type: "string" },
  series_separator: { type: "string", default: "", equalityIgnored: true },
  number: { type: "string" },
  dash_number: { type: "string" },
  style: { type: "string" },
  range_end: { type: "string" },
  revision: { type: "string" },
  revision_marker: { type: "string", default: " Rev ", equalityIgnored: true },
  report_series: { type: "string" },
  publisher: { type: Publisher, default: () => new Publisher({ body: "AIA" }) },
  copublishers: { type: Publisher, collection: true },
};

const BASE_MAPPINGS: FieldMapping[] = keyValue(
  { wire: "publisher", to: "publisher" },
  { wire: "copublishers", to: "copublishers" },
  { wire: "series", to: "series" },
  { wire: "series_separator", to: "series_separator" },
  { wire: "number", to: "number" },
  { wire: "dash_number", to: "dash_number" },
  { wire: "style", to: "style" },
  { wire: "range_end", to: "range_end" },
  { wire: "revision", to: "revision" },
  { wire: "revision_marker", to: "revision_marker" },
  { wire: "report_series", to: "report_series" },
);

/** "AIA/" when the standard is co-published ("AIA/NAS 979"). */
function copublisherPortion(id: AiaIdentifier): string {
  const group = (id.copublishers ?? []).map((c) => c.body).filter((body) => body !== "");
  return group.length === 0 ? "" : `${group.join("/")}/`;
}

export abstract class AiaIdentifier extends BaseIdentifier {
  static attributes = extendAttributes(BaseIdentifier, BASE_ATTRS);
  static mappings = BASE_MAPPINGS;

  declare readonly series: string | undefined;
  declare readonly series_separator: string | undefined;
  declare readonly number: string | undefined;
  declare readonly dash_number: string | undefined;
  declare readonly style: string | undefined;
  declare readonly range_end: string | undefined;
  declare readonly revision: string | undefined;
  declare readonly revision_marker: string | undefined;
  declare readonly report_series: string | undefined;
  declare readonly publisher: { body: string } | undefined;
  declare readonly copublishers: { body: string }[] | undefined;

  /** The class's type meta (Ruby `self.class.type`): the URN type key. */
  abstract typeMeta(): TypeMeta;

  /** "NAS 1149", "NAS9300-003", "NASM21143/2", "NAS1121-NAS1128",
   *  "MS 24665RevA", "AIA/NAS 979". */
  protected renderStandard(): string {
    let result = copublisherPortion(this);
    result += `${this.series ?? ""}${this.series_separator ?? ""}${this.number ?? ""}`;
    if (this.dash_number !== undefined) result += `-${this.dash_number}`;
    if (this.style !== undefined) result += `/${this.style}`;
    if (this.range_end !== undefined) result += `-${this.range_end}`;
    if (this.revision !== undefined) result += `${this.revision_marker ?? " Rev "}${this.revision}`;
    return result;
  }

  render(): string {
    return this.renderStandard();
  }
}

class AiaUrnGenerator extends BaseUrnGenerator<AiaIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "aia", id.typeMeta().key, id.number ?? ""];
    if (id.series !== undefined) parts.push(`series.${id.series}`);
    if (id.dash_number !== undefined) parts.push(`dash.${id.dash_number}`);
    if (id.style !== undefined) parts.push(`style.${id.style}`);
    if (id.range_end !== undefined) parts.push(`range.${id.range_end}`);
    if (id.revision !== undefined) parts.push(`rev.${id.revision}`);
    if (id.report_series !== undefined) parts.push(`rseries.${id.report_series}`);
    const copublishers = id.copublishers ?? [];
    if (copublishers.length > 0) {
      parts.push(`copub.${copublishers.map((c) => c.body).join("-")}`);
    }
    return parts.join(":");
  }
}

/** Identifiers::PartStandard — the NAS/NASM/NAM/NA part standards and
 *  their joint face. */
export class AiaPartStandard extends AiaIdentifier {
  static polymorphicName = "pubid:aia:part-standard";
  static urnGenerator = AiaUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "part", title: "National Aerospace Standard", short: "NAS" };
  }
}

/** Identifiers::MilitaryStandard — the MS standards administered under
 *  the NAS program. */
export class AiaMilitaryStandard extends AiaIdentifier {
  static polymorphicName = "pubid:aia:military-standard";
  static urnGenerator = AiaUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "ms", title: "Military Standard", short: "MS" };
  }
}

/** Identifiers::Report — "AIA R-017". */
export class AiaReport extends AiaIdentifier {
  static polymorphicName = "pubid:aia:report";
  static urnGenerator = AiaUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "report", title: "AIA Report", short: "R" };
  }

  render(): string {
    return `AIA ${this.report_series ?? ""}-${this.number ?? ""}`;
  }
}

/** Identifiers::Specification — "AIA-07500-001", "SGC-1". */
export class AiaSpecification extends AiaIdentifier {
  static polymorphicName = "pubid:aia:specification";
  static urnGenerator = AiaUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "spec", title: "AIA Specification", short: "AIA" };
  }

  render(): string {
    let result = `${this.series ?? ""}-${this.number ?? ""}`;
    if (this.dash_number !== undefined) result += `-${this.dash_number}`;
    return result;
  }
}

registerType(AiaPartStandard as unknown as IdentifierStatic);
registerType(AiaMilitaryStandard as unknown as IdentifierStatic);
registerType(AiaReport as unknown as IdentifierStatic);
registerType(AiaSpecification as unknown as IdentifierStatic);
