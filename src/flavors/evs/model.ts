import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { Component, type RenderContext } from "../../model/component.js";
import { keyValue, extendAttributes, type FieldMapping } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";
import { CenIdentifier } from "../cen_cenelec/model.js";

/** The amendment words: "A" (the CEN-style face) and "AMD" (the EVS
 *  spelling, which alone takes the space separator). */
export const AMENDMENT_KINDS = ["A", "AMD"];
/** The corrigendum words: "AC" (the CEN-style face) and "COR". */
export const CORRIGENDUM_KINDS = ["AC", "COR"];
export const NATIONAL_ANNEX_KIND = "NA";

/**
 * One item of the EVS-level supplement list (pubid#826): the national
 * annex ("+NA:2010" / "/NA"), the AMD amendment, the COR corrigendum and
 * the CEN-style A/AC faces a direct ISO/IEC adoption carries itself.
 * The list renders, serializes and URN-keys in the captured order — the
 * order is identity (the shop sells chains two to seven deep and
 * interleaves the national annex among the amendments).
 *
 * Known divergence from the gem: its `equality_ignored :separator` lives
 * INSIDE the supplement. ts equality is hash-based and has no nested
 * ignore, so a supplement's separator participates in ts equality (an
 * edge case no corpus row exercises).
 */
export class EvsSupplement extends Component {
  readonly separator: string | undefined;
  readonly kind: string;
  readonly number: string | undefined;
  readonly year: string | undefined;

  constructor(attrs: Record<string, unknown>) {
    super();
    this.separator = attrs["separator"] as string | undefined;
    this.kind = attrs["kind"] as string;
    this.number = attrs["number"] as string | undefined;
    this.year = attrs["year"] as string | undefined;
  }

  get amendment(): boolean {
    return AMENDMENT_KINDS.includes(this.kind);
  }

  get corrigendum(): boolean {
    return CORRIGENDUM_KINDS.includes(this.kind);
  }

  get nationalAnnex(): boolean {
    return this.kind === NATIONAL_ANNEX_KIND;
  }

  render(_context?: RenderContext): string {
    let face = `${this.separator ?? "+"}${this.nationalAnnex ? NATIONAL_ANNEX_KIND : this.kind}`;
    if (this.number !== undefined) face += this.number;
    if (this.year !== undefined) face += `:${this.year}`;
    return face;
  }

  toWire(): Record<string, unknown> {
    const wire: Record<string, unknown> = { kind: this.kind };
    if (this.separator !== undefined) wire["separator"] = this.separator;
    if (this.number !== undefined) wire["number"] = this.number;
    if (this.year !== undefined) wire["year"] = this.year;
    return wire;
  }
}

function firstSupplementOf(
  supplements: EvsSupplement[] | undefined,
  pred: (s: EvsSupplement) => boolean,
): EvsSupplement | undefined {
  return supplements?.find(pred);
}

/**
 * Port of lib/pubid/evs: the national identifier ("EVS" / "prEVS" over a
 * CEN adoption, an ISO/IEC adoption, or a plain Estonian standard), the
 * shared supplements (the national annex, the COR/AC corrigendum, the AMD
 * amendment spelling, the trailing language code) and the URN faces
 * (urn:evs:en:…, urn:evs:iso:…, urn:evs:921:2019, urn:evs:ts:1:2019).
 */

const CEN_NAMESPACE = "urn:cen:";
const EVS_NAMESPACE = "urn:evs:";

class EvsUrnGenerator extends BaseUrnGenerator<EvsIdentifier> {
  generate(): string {
    const id = this.identifier;
    const segments: string[] = [];
    if (id.draft_prefix === true) segments.push("pr");

    if (id.base) {
      const adoptedUrn = id.base.toUrn();
      if (!adoptedUrn.startsWith(CEN_NAMESPACE)) {
        throw new Error(`expected adopted CEN URN, got ${JSON.stringify(adoptedUrn)}`);
      }
      segments.push(...adoptedUrn.slice(CEN_NAMESPACE.length).split(":"));
    } else if (id instanceof EtsAdoption) {
      // The ETSI adoption keys under its own org token, the part chain
      // joined onto the number as every adoption prints it. URN
      // segments carry no spaces: the ETSI space-separated number
      // dash-joins ("300-049-1"), like the joint org below.
      segments.push("ets");
      segments.push(
        (id.part !== undefined ? `${id.number}-${id.part}` : (id.number ?? "")).replaceAll(" ", "-"),
      );
      if (id.year !== undefined) segments.push(id.year);
    } else if (id instanceof InternationalAdoption) {
      // The joint org takes the CEN copublisher spelling ("iso-iec",
      // cen_cenelec/model.ts), so the direct adoption of an ISO/IEC text
      // keys where the EN adoption of the same text does (pubid#823).
      // Multi-word org faces ("EN ISP") dash-join the same way.
      segments.push((id.intl_org ?? "").toLowerCase().replaceAll("/", "-").replaceAll(" ", "-"));
      segments.push(id.part !== undefined ? `${id.number}-${id.part}` : (id.number ?? ""));
      if (id.year !== undefined) segments.push(id.year);
    } else {
      const est = id as EstonianStandard; // instanceof narrowing via the else branch
      if (est.evs_type !== undefined) segments.push(est.evs_type.toLowerCase());
      segments.push(est.part !== undefined ? `${est.number}-${est.part}` : (est.number ?? ""));
      if (est.year !== undefined) segments.push(est.year);
    }

    for (const supplement of id.supplements ?? []) {
      if (supplement.nationalAnnex) {
        segments.push("na");
      } else {
        if (supplement.separator === "+") segments.push("plus");
        // The IS face ("EVS-EN 50131-1:2006/IS1:2009") is neither an
        // amendment nor a corrigendum — its kind is its own token.
        segments.push(
          supplement.corrigendum ? "cor" : supplement.amendment ? "amd" : supplement.kind.toLowerCase(),
        );
        if (supplement.number !== undefined) segments.push(supplement.number);
      }
      if (supplement.year !== undefined) segments.push(supplement.year);
    }
    if (id.language !== undefined) segments.push(id.language);

    return EVS_NAMESPACE + segments.join(":");
  }
}

export abstract class EvsIdentifier extends BaseIdentifier {
  declare readonly base: CenIdentifier | undefined;
  // "-", " " or "/" — preserves the printed separator ("EVS-EN" vs
  // "EVS EN", and the slash of the typed plain standard "EVS/TS 1:2025").
  declare readonly separator: string | undefined;
  declare readonly draft_prefix: boolean | undefined;
  declare readonly language: string | undefined;
  // The EVS-level supplement list, in printed order (pubid#826).
  declare readonly supplements: EvsSupplement[] | undefined;

  // The per-kind readers of the list, for the callers that read one
  // supplement of a kind (relaton's HitCollection#consolidated? reads
  // amd_separator / cor_separator). The list is the model; these name
  // the first of each kind.
  get amdSeparator(): string | undefined {
    return firstSupplementOf(this.supplements, (s) => s.amendment)?.separator;
  }

  get amdKind(): string | undefined {
    return firstSupplementOf(this.supplements, (s) => s.amendment)?.kind;
  }

  get amdNumber(): string | undefined {
    return firstSupplementOf(this.supplements, (s) => s.amendment)?.number;
  }

  get amdYear(): string | undefined {
    return firstSupplementOf(this.supplements, (s) => s.amendment)?.year;
  }

  get corSeparator(): string | undefined {
    return firstSupplementOf(this.supplements, (s) => s.corrigendum)?.separator;
  }

  get naSeparator(): string | undefined {
    return firstSupplementOf(this.supplements, (s) => s.nationalAnnex)?.separator;
  }

  get naYear(): string | undefined {
    return firstSupplementOf(this.supplements, (s) => s.nationalAnnex)?.year;
  }

  /** True when a "+" supplement is printed: the full standard plus its
   *  supplements, as against the supplement alone. */
  get consolidated(): boolean {
    return (this.supplements ?? []).some((s) => s.separator === "+");
  }

  /** "EVS" + separator + the shape's body + the supplements + the language. */
  render(): string {
    let result = (this.draft_prefix === true ? "pr" : "") + "EVS" + (this.separator ?? "-");
    result += this.body();
    for (const supplement of this.supplements ?? []) {
      result += supplement.render();
    }
    if (this.language !== undefined) result += ` ${this.language}`;
    return result;
  }

  protected abstract body(): string;
}

const SHARED_ATTRIBUTES = {
  draft_prefix: { type: "boolean" as const, default: false },
  language: { type: "string" as const },
  supplements: { type: EvsSupplement, collection: true },
};

const SHARED_MAPPINGS: FieldMapping[] = [
  { wire: "draft_prefix", to: "draft_prefix" },
  { wire: "language", to: "language" },
  { wire: "supplements", to: "supplements" },
];

export class NationalAdoption extends EvsIdentifier {
  static polymorphicName = "pubid:evs:national-adoption";
  static urnGenerator = EvsUrnGenerator;
  static attributes = extendAttributes(EvsIdentifier, {
    base: { type: CenIdentifier as unknown as IdentifierStatic },
    separator: { type: "string", default: "-" },
    ...SHARED_ATTRIBUTES,
  });
  static mappings: FieldMapping[] = keyValue(
    { wire: "base", to: "base" },
    { wire: "separator", to: "separator" },
    ...SHARED_MAPPINGS,
  );

  protected body(): string {
    return this.base?.toHuman() ?? "";
  }
}

export class InternationalAdoption extends EvsIdentifier {
  declare readonly intl_org: string | undefined;
  declare readonly number: string | undefined;
  declare readonly part: string | undefined;
  declare readonly year: string | undefined;
  static polymorphicName = "pubid:evs:international-adoption";
  static urnGenerator = EvsUrnGenerator;
  static attributes = extendAttributes(EvsIdentifier, {
    number: { type: "string" },
    part: { type: "string" },
    intl_org: { type: "string" },
    year: { type: "string" },
    language: { type: "string" as const },
    draft_prefix: { type: "boolean" as const, default: false },
    supplements: { type: EvsSupplement, collection: true },
  });
  static mappings: FieldMapping[] = keyValue(
    { wire: "number", to: "number" },
    { wire: "part", to: "part" },
    { wire: "intl_org", to: "intl_org" },
    { wire: "year", to: "year" },
    { wire: "draft_prefix", to: "draft_prefix" },
    { wire: "language", to: "language" },
    { wire: "supplements", to: "supplements" },
  );

  protected body(): string {
    let org = `${this.intl_org} ${this.number}`;
    if (this.part !== undefined) org += `-${this.part}`;
    if (this.year !== undefined) org += `:${this.year}`;
    return org;
  }
}

/** The EVS adoption of an ETSI European Telecommunications Standard
 * ("EVS-ETS 300 049-1 ed.1:1994"; grammar 0.6.0, relaton-data-evs#5).
 * The ETS designation is its own printed face — the space-separated
 * number, the part chain, an amendment BEFORE the edition (it belongs
 * to the ETS document, not to the EVS chain) and the ETSI edition
 * ordinal — so it takes a class of its own beside the
 * InternationalAdoption, whose surface has no slot for the edition or
 * the designation-internal amendment. */
export class EtsAdoption extends EvsIdentifier {
  declare readonly number: string | undefined;
  declare readonly part: string | undefined;
  declare readonly edition: string | undefined;
  declare readonly amendment: EvsSupplement | undefined;
  declare readonly year: string | undefined;
  static polymorphicName = "pubid:evs:ets-adoption";
  static urnGenerator = EvsUrnGenerator;
  static attributes = extendAttributes(EvsIdentifier, {
    number: { type: "string" },
    part: { type: "string" },
    edition: { type: "string" },
    amendment: { type: EvsSupplement },
    year: { type: "string" },
    language: { type: "string" as const },
    draft_prefix: { type: "boolean" as const, default: false },
    supplements: { type: EvsSupplement, collection: true },
  });
  static mappings: FieldMapping[] = keyValue(
    { wire: "number", to: "number" },
    { wire: "part", to: "part" },
    { wire: "edition", to: "edition" },
    { wire: "amendment", to: "amendment" },
    { wire: "year", to: "year" },
    { wire: "draft_prefix", to: "draft_prefix" },
    { wire: "language", to: "language" },
    { wire: "supplements", to: "supplements" },
  );

  protected body(): string {
    let body = `ETS ${this.number ?? ""}`;
    if (this.part !== undefined) body += `-${this.part}`;
    if (this.amendment !== undefined) body += this.amendment.render();
    if (this.edition !== undefined) body += ` ed.${this.edition}`;
    if (this.year !== undefined) body += `:${this.year}`;
    return body;
  }
}

export class EstonianStandard extends EvsIdentifier {
  declare readonly number: string | undefined;
  declare readonly part: string | undefined;
  declare readonly year: string | undefined;
  declare readonly evs_type: string | undefined;
  static polymorphicName = "pubid:evs:estonian-standard";
  static urnGenerator = EvsUrnGenerator;
  static attributes = extendAttributes(EvsIdentifier, {
    number: { type: "string" },
    // The home-grown series published in parts ("EVS 1991-4:2003",
    // "EVS 1992-1-1:2003" — grammar 0.6.0, relaton-data-evs#5); the
    // part chain is the CEN spine's spelling, one capture.
    part: { type: "string" },
    separator: { type: "string", default: "-" },
    language: { type: "string" as const },
    year: { type: "string" },
    evs_type: { type: "string" as const },
    draft_prefix: { type: "boolean" as const, default: false },
    supplements: { type: EvsSupplement, collection: true },
  });
  static mappings: FieldMapping[] = keyValue(
    { wire: "number", to: "number" },
    { wire: "part", to: "part" },
    { wire: "separator", to: "separator" },
    { wire: "language", to: "language" },
    { wire: "year", to: "year" },
    { wire: "evs_type", to: "evs_type" },
    { wire: "supplements", to: "supplements" },
  );

  protected body(): string {
    let plain = this.evs_type !== undefined ? `${this.evs_type} ` : "";
    plain += this.number ?? "";
    if (this.part !== undefined) plain += `-${this.part}`;
    if (this.year !== undefined) plain += `:${this.year}`;
    return plain;
  }
}

/** The Estonian word-designated companion publication: "EVS 18001
 * Rakendusjuhised" (Guidelines for Implementation of EVS 18001). */
export class Guidelines extends EvsIdentifier {
  declare readonly number: string | undefined;
  declare readonly evs_word: string | undefined;
  static polymorphicName = "pubid:evs:guidelines";
  static urnGenerator = EvsUrnGenerator;
  static attributes = extendAttributes(EvsIdentifier, {
    number: { type: "string" },
    evs_word: { type: "string" },
    separator: { type: "string", default: "-" },
    language: { type: "string" as const },
    draft_prefix: { type: "boolean" as const, default: false },
    supplements: { type: EvsSupplement, collection: true },
  });
  static mappings: FieldMapping[] = keyValue(
    { wire: "number", to: "number" },
    { wire: "evs_word", to: "evs_word" },
    { wire: "separator", to: "separator" },
    { wire: "language", to: "language" },
    { wire: "supplements", to: "supplements" },
  );

  protected body(): string {
    return `${this.number ?? ""} ${this.evs_word ?? ""}`;
  }
}

registerType(Guidelines as unknown as IdentifierStatic);
registerType(NationalAdoption as unknown as IdentifierStatic);
registerType(InternationalAdoption as unknown as IdentifierStatic);
registerType(EtsAdoption as unknown as IdentifierStatic);
registerType(EstonianStandard as unknown as IdentifierStatic);
