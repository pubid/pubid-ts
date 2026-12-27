import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { keyValue, extendAttributes, type AttributeTable, type FieldMapping } from "../../model/attribute.js";
import { Publisher } from "../../model/component.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * Port of lib/pubid/asd_stan (pubid#935): the ASD-STAN designations the
 * catalogue and the asd-europe.org pages print — the prEN/EN/TR faces
 * with their P<n> provisional editions, the S-Series of IPS
 * specifications (S1000D, S2000M 3.1, SX000i, the ASD-STAN S 1000D
 * spelling), the ASD-STE100 specification and the SM-0001
 * safety-management series.
 *
 * Six leaf types share the flat wire; the class carries the type (and
 * `_type` serializes it). The prEN/EN/TR faces print a publisher token;
 * STE and SMS carry no organization token and override the publisher
 * default to "ASD".
 */

interface TypeMeta {
  key: string;
  title: string;
  short: string | null;
}

const BASE_ATTRS: AttributeTable = {
  number: { type: "string" },
  year: { type: "string" },
  date_separator: { type: "string", default: ":", equalityIgnored: true },
  provisional_edition: { type: "string" },
  corrigendum: { type: "string" },
  corrigendum_number: { type: "string" },
  corrigendum_separator: { type: "string", default: " - ", equalityIgnored: true },
  spec_letter: { type: "string" },
  publisher_prefix: { type: "string", equalityIgnored: true },
  code_separator: { type: "string", default: "", equalityIgnored: true },
  issue: { type: "string" },
  issue_marker: { type: "string", equalityIgnored: true },
  issue_separator: { type: "string", default: " ", equalityIgnored: true },
  supplement: { type: "string" },
  publisher: { type: Publisher, default: () => new Publisher({ body: "ASD-STAN" }) },
};

const BASE_MAPPINGS: FieldMapping[] = keyValue(
  { wire: "publisher", to: "publisher" },
  { wire: "number", to: "number" },
  { wire: "year", to: "year" },
  { wire: "date_separator", to: "date_separator" },
  { wire: "provisional_edition", to: "provisional_edition" },
  { wire: "corrigendum", to: "corrigendum" },
  { wire: "corrigendum_number", to: "corrigendum_number" },
  { wire: "corrigendum_separator", to: "corrigendum_separator" },
  { wire: "spec_letter", to: "spec_letter" },
  { wire: "publisher_prefix", to: "publisher_prefix" },
  { wire: "code_separator", to: "code_separator" },
  { wire: "issue", to: "issue" },
  { wire: "issue_marker", to: "issue_marker" },
  { wire: "issue_separator", to: "issue_separator" },
  { wire: "supplement", to: "supplement" },
);

/** The publisher default of the faces with no organization token
 *  (ASD-STE100, SM-0001): ASD publishes both. */
const ASD_PUBLISHER: AttributeTable = {
  publisher: { type: Publisher, default: () => new Publisher({ body: "ASD" }) },
};

/** " Issue 7", " 3.1", "-Issue 8": the separator, the optional "Issue"
 *  marker and its space, then the value (lib/pubid/asd_stan/renderer.rb). */
function issuePortion(id: AsdStanIdentifier): string {
  if (id.issue === undefined) return "";
  let result = id.issue_separator ?? " ";
  if (id.issue_marker !== undefined) result += `${id.issue_marker} `;
  result += id.issue;
  return result;
}

export abstract class AsdStanIdentifier extends BaseIdentifier {
  static attributes = extendAttributes(BaseIdentifier, BASE_ATTRS);
  static mappings = BASE_MAPPINGS;

  declare readonly number: string | undefined;
  declare readonly year: string | undefined;
  declare readonly date_separator: string | undefined;
  declare readonly provisional_edition: string | undefined;
  declare readonly corrigendum: string | undefined;
  declare readonly corrigendum_number: string | undefined;
  declare readonly corrigendum_separator: string | undefined;
  declare readonly spec_letter: string | undefined;
  declare readonly publisher_prefix: string | undefined;
  declare readonly code_separator: string | undefined;
  declare readonly issue: string | undefined;
  declare readonly issue_marker: string | undefined;
  declare readonly issue_separator: string | undefined;
  declare readonly supplement: string | undefined;
  declare readonly publisher: { body: string } | undefined;

  /** The class's type meta (Ruby `self.class.type`): the URN type key. */
  abstract typeMeta(): TypeMeta;

  /** "ASD-STAN prEN 9100:2018", "ASD-STAN prEN 4650 P3",
   *  "ASD-STAN prEN 3014 P4-Corrigendum 1", "ASD-STAN EN 9120". */
  protected renderEuropean(): string {
    let result = `${this.publisher?.body ?? "ASD-STAN"} ${this.typeMeta().short ?? ""} ${this.number ?? ""}`;
    if (this.year !== undefined) result += `${this.date_separator ?? ":"}${this.year}`;
    if (this.provisional_edition !== undefined) result += ` P${this.provisional_edition}`;
    if (this.corrigendum !== undefined) {
      result += `${this.corrigendum_separator ?? " - "}${this.corrigendum}`;
      if (this.corrigendum_number !== undefined) result += ` ${this.corrigendum_number}`;
    }
    return result;
  }

  render(): string {
    return this.renderEuropean();
  }
}

class AsdStanUrnGenerator extends BaseUrnGenerator<AsdStanIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "asd-stan", id.typeMeta().key, id.number ?? ""];
    if (id.year !== undefined) parts.push(id.year);
    if (id.provisional_edition !== undefined) parts.push(`p.${id.provisional_edition}`);
    if (id.corrigendum !== undefined) {
      parts.push(
        id.corrigendum_number !== undefined ? `cor.${id.corrigendum_number}` : "cor",
      );
    }
    if (id.spec_letter !== undefined) parts.push(`letter.${id.spec_letter}`);
    if (id.issue !== undefined) parts.push(`issue.${id.issue}`);
    if (id.supplement !== undefined) parts.push(`supp.${id.supplement}`);
    return parts.join(":");
  }
}

/** Identifiers::ProposedEuropeanStandard — "ASD-STAN prEN 9100:2018". */
export class AsdStanProposedEuropeanStandard extends AsdStanIdentifier {
  static polymorphicName = "pubid:asdstan:proposed-european-standard";
  static urnGenerator = AsdStanUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "pren", title: "Proposed European Standard", short: "prEN" };
  }
}

/** Identifiers::EuropeanStandard — "ASD-STAN EN 9110:2017". */
export class AsdStanEuropeanStandard extends AsdStanIdentifier {
  static polymorphicName = "pubid:asdstan:european-standard";
  static urnGenerator = AsdStanUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "en", title: "European Standard", short: "EN" };
  }
}

/** Identifiers::TechnicalReport — "ASD-STAN TR 9255 P2". */
export class AsdStanTechnicalReport extends AsdStanIdentifier {
  static polymorphicName = "pubid:asdstan:technical-report";
  static urnGenerator = AsdStanUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "tr", title: "Technical Report", short: "TR" };
  }
}

/** Identifiers::IpsSpecification — "S1000D Issue 7", "S2000M 3.1",
 *  "ASD-STAN S 1000D". */
export class AsdStanIpsSpecification extends AsdStanIdentifier {
  static polymorphicName = "pubid:asdstan:ips-specification";
  static urnGenerator = AsdStanUrnGenerator;

  typeMeta(): TypeMeta {
    return { key: "ips", title: "IPS Specification", short: null };
  }

  render(): string {
    let result = "";
    if (this.publisher_prefix !== undefined) result += `${this.publisher_prefix} `;
    result += `S${this.code_separator ?? ""}${this.number ?? ""}${this.spec_letter ?? ""}`;
    result += issuePortion(this);
    return result;
  }
}

/** Identifiers::SimplifiedTechnicalEnglish — "ASD-STE100 Issue 8". */
export class AsdStanSimplifiedTechnicalEnglish extends AsdStanIdentifier {
  static polymorphicName = "pubid:asdstan:simplified-technical-english";
  static urnGenerator = AsdStanUrnGenerator;
  static attributes = extendAttributes(AsdStanIdentifier, ASD_PUBLISHER);

  typeMeta(): TypeMeta {
    return { key: "ste", title: "Simplified Technical English", short: "ASD-STE" };
  }

  render(): string {
    return `ASD-STE${this.number ?? ""}${issuePortion(this)}`;
  }
}

/** Identifiers::SafetyManagementStandard — "SM-0001 Issue C",
 *  "SM-0001.01". */
export class AsdStanSafetyManagementStandard extends AsdStanIdentifier {
  static polymorphicName = "pubid:asdstan:safety-management-standard";
  static urnGenerator = AsdStanUrnGenerator;
  static attributes = extendAttributes(AsdStanIdentifier, ASD_PUBLISHER);

  typeMeta(): TypeMeta {
    return { key: "sms", title: "Safety Management Standard", short: "SM" };
  }

  render(): string {
    let result = `SM-${this.number ?? ""}`;
    if (this.supplement !== undefined) result += `.${this.supplement}`;
    result += issuePortion(this);
    return result;
  }
}

registerType(AsdStanProposedEuropeanStandard as unknown as IdentifierStatic);
registerType(AsdStanEuropeanStandard as unknown as IdentifierStatic);
registerType(AsdStanTechnicalReport as unknown as IdentifierStatic);
registerType(AsdStanIpsSpecification as unknown as IdentifierStatic);
registerType(AsdStanSimplifiedTechnicalEnglish as unknown as IdentifierStatic);
registerType(AsdStanSafetyManagementStandard as unknown as IdentifierStatic);
