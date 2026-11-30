import { BaseIdentifier, registerType, registerTypeAlias } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";
import { ParseFailed } from "../../grammar/engine.js";

/**
 * The iho model — moved verbatim from the former hand entry. Five
 * series classes (S/P/M/B/C), the S-158 product family (pubid#774),
 * the pre-rename B/C decode-only seams and the S-158 alias
 * unification on the deserialization path.
 */

// The B/C wire types are the honest names (gem fe2b8b1f — the clean
// rename, no alias kept on the emission side): `bibliographic` misnamed
// the B Bathymetric series, `circular-letter` misnamed the C Capacity
// Building series (C-13 is the Manual on Hydrography, not a circular
// letter). `capacity_building` keeps the underscore spelling — the
// domain term, the type key's own shape (the kebab derivation would
// give "capacity-building"; the gem's polymorphic_name pin).
export type IhoKind = "standard" | "publication" | "miscellaneous" | "bathymetric" | "capacity_building";

export const KIND_LETTERS: Record<IhoKind, string> = {
  standard: "S",
  publication: "P",
  miscellaneous: "M",
  bathymetric: "B",
  capacity_building: "C",
};

// The pre-rename B/C wire names decode onto the renamed canonical ones
// (gem c3ff8636 — the decode-only seams, removable once relaton-data-iho
// is re-crawled). Never emitted: the emission side writes the renamed
// polymorphic names.
const IHO_LEGACY_TYPE_RETAG: Record<string, IhoKind> = {
  "pubid:iho:bibliographic": "bathymetric",
  "pubid:iho:circular-letter": "capacity_building",
};

/**
 * The pre-rename B/C `_type` retag on the deserialization path (the
 * gem's normalize_legacy_type, c3ff8636). A stored row carrying a
 * legacy wire name (`pubid:iho:bibliographic`,
 * `pubid:iho:circular-letter`) re-tags onto the renamed canonical one,
 * so a decoded legacy row reads and compares as the renamed type
 * (equality compares `_type`; routing alone — the registry alias —
 * would leave the legacy tag inside the rebuilt identifier). Pure
 * function: a hash without a legacy `_type` passes through untouched.
 * Removable once relaton-data-iho is re-crawled.
 */
function normalizeLegacyType(data: Record<string, unknown>): Record<string, unknown> {
  const canonical = IHO_LEGACY_TYPE_RETAG[String(data["_type"])];
  if (canonical === undefined) return data;
  return { ...data, _type: `pubid:iho:${canonical}` };
}

/**
 * The S-158 alias unification on the deserialization path (the gem's
 * Builder.normalize_checks_alias, pubid#774). A hash carrying the
 * draft-era part model on the standard family — a series reference
 * ("S-102") or the bare member number ("102") riding number 158 with
 * no product — rebinding onto product; the edition/year that
 * followed the part face are the BASE ones. Pure function: returns the
 * hash untouched when it carries no draft-era part face, a normalized
 * copy otherwise. The face is not restored (the canonical colon form).
 */
function normalizeChecksAlias(data: Record<string, unknown>): Record<string, unknown> {
  const part = data["part"];
  const number = data["number"];
  const typeKey = data["_type"];
  if (
    typeof part !== "string" ||
    number !== "158" ||
    data["product"] !== undefined ||
    (typeKey !== undefined && !String(typeKey).endsWith("standard"))
  ) {
    return data;
  }
  const seriesRef = /^([SPMBC])-(\d+)$/.exec(part);
  const digits =
    seriesRef !== null ? seriesRef[2] : /^\d+$/.test(part) ? part : undefined;
  if (digits === undefined) return data;
  const out = { ...data };
  const edition = out["part_edition"];
  const year = out["part_year"];
  if (out["edition"] !== undefined && edition !== undefined) {
    throw new ParseFailed(
      `IHO: duplicate edition: the base edition and the member edition ${String(edition)} cannot both ride S-158:${digits}`,
      0,
    );
  }
  delete out["part"];
  delete out["part_edition"];
  delete out["part_year"];
  out["product"] = digits;
  if (out["edition"] === undefined && edition !== undefined) out["edition"] = edition;
  if (out["year"] === undefined && year !== undefined) out["year"] = year;
  return out;
}

function ihoClass(kind: IhoKind): IdentifierStatic {
  const letter = KIND_LETTERS[kind];
  class IhoKindIdentifier extends BaseIdentifier {
    static polymorphicName = `pubid:iho:${kind}`;

    /** The deserialization path applies the same S-158 alias unification
     *  the parse path applies (the gem's Builder.normalize_checks_alias):
     *  a stored row or a legacy URN carrying the draft-era part model
     *  (part: "S-102", part_edition: "0.2.0") decodes to the product
     *  identity, so no construction path yields the two-identity disease
     *  of issue #775. The spelling face is NOT restored — a deserialized
     *  identifier renders the canonical colon designator. */
    static fromHash(hash: Record<string, unknown>): BaseIdentifier {
      return super.fromHash(normalizeChecksAlias(normalizeLegacyType(hash)));
    }

    static attributes = extendAttributes(BaseIdentifier, {
      number: { type: "string" },
      // The S-158 family facet (pubid#774): the S-100 product number
      // whose validation checks this publication specifies. The colon
      // designator form "S-158:102" is the primary face; the legacy
      // draft-era part spellings bind the SAME identity.
      product: { type: "string" },
      // The face the input spelled product with: undefined = the
      // primary colon face ("S-158:102"), otherwise the draft-era part
      // value as written ("S-102" of "Part S-102"/"S-158-S-102", "102"
      // of "Part 102") — it prints in the Part slot verbatim.
      // Spelling-only: outside the mappings whitelist it never
      // serializes, and equality skips it — render keeps the input
      // spelling, equality/URN use the canonical shape. URN
      // deserialization restores no face (the canonical colon form).
      product_face: { type: "string", equalityIgnored: true },
      part: { type: "string" },
      part_edition: { type: "string" },
      part_year: { type: "string" },
      annex: { type: "string" },
      annex_edition: { type: "string" },
      annex_year: { type: "string" },
      appendix: { type: "string" },
      appendix_subnumber: { type: "string" },
      appendix_edition: { type: "string" },
      appendix_year: { type: "string" },
      supplement: { type: "string" },
      supplement_edition: { type: "string" },
      supplement_year: { type: "string" },
      edition: { type: "string" },
      year: { type: "string" },
      volume: { type: "string" },
      volume_edition: { type: "string" },
      volume_year: { type: "string" },
      issue: { type: "string" },
      // The S-4 loose-leaf spec citation (issue #691): spec is the leaf
      // number, the dotted sub and the parenthesized variant its
      // children. The citation letter rides `part`; the spelled section
      // is resolve-only (never an atom).
      spec: { type: "string" },
      spec_sub: { type: "string" },
      spec_variant: { type: "string" },
    });
    static mappings = keyValue(
      { wire: "number", to: "number" },
      { wire: "product", to: "product" },
      { wire: "part", to: "part" },
      { wire: "part_edition", to: "part_edition" },
      { wire: "part_year", to: "part_year" },
      { wire: "annex", to: "annex" },
      { wire: "annex_edition", to: "annex_edition" },
      { wire: "annex_year", to: "annex_year" },
      { wire: "appendix", to: "appendix" },
      { wire: "appendix_subnumber", to: "appendix_subnumber" },
      { wire: "appendix_edition", to: "appendix_edition" },
      { wire: "appendix_year", to: "appendix_year" },
      { wire: "supplement", to: "supplement" },
      { wire: "supplement_edition", to: "supplement_edition" },
      { wire: "supplement_year", to: "supplement_year" },
      { wire: "edition", to: "edition" },
      { wire: "year", to: "year" },
      { wire: "volume", to: "volume" },
      { wire: "volume_edition", to: "volume_edition" },
      { wire: "volume_year", to: "volume_year" },
      { wire: "issue", to: "issue" },
      { wire: "spec", to: "spec" },
      { wire: "spec_sub", to: "spec_sub" },
      { wire: "spec_variant", to: "spec_variant" },
    );

    declare readonly number: string;
    declare readonly product: string | undefined;
    declare readonly product_face: string | undefined;
    declare readonly part: string | undefined;
    declare readonly part_edition: string | undefined;
    declare readonly part_year: string | undefined;
    declare readonly annex: string | undefined;
    declare readonly annex_edition: string | undefined;
    declare readonly annex_year: string | undefined;
    declare readonly appendix: string | undefined;
    declare readonly appendix_subnumber: string | undefined;
    declare readonly appendix_edition: string | undefined;
    declare readonly appendix_year: string | undefined;
    declare readonly supplement: string | undefined;
    declare readonly supplement_edition: string | undefined;
    declare readonly supplement_year: string | undefined;
    declare readonly edition: string | undefined;
    declare readonly year: string | undefined;
    declare readonly volume: string | undefined;
    declare readonly volume_edition: string | undefined;
    declare readonly volume_year: string | undefined;
    declare readonly issue: string | undefined;
    declare readonly spec: string | undefined;
    declare readonly spec_sub: string | undefined;
    declare readonly spec_variant: string | undefined;

    render(): string {
      let result = `IHO ${letter}-${this.number}`;
      // The S-158 product face: the primary colon form rides the code
      // ("S-158:102"); the draft-era part face keeps its spelling and
      // prints in the Part slot — after the edition ("S-158 0.2.0
      // Part S-102"). The compact face renders expanded (the S-5A law).
      if (this.product !== undefined && this.product_face === undefined) {
        result += `:${this.product}`;
      }
      if (this.edition !== undefined) result += ` ${this.edition}`;
      if (this.supplement !== undefined) {
        result += ` Sup ${this.supplement}`;
        if (this.supplement_edition !== undefined) result += ` ${this.supplement_edition}`;
        if (this.supplement_year !== undefined) result += ` (${this.supplement_year})`;
      }
      if (this.spec !== undefined) {
        // The S-4 citation face replaces the Part face (same
        // containment slot: the citation letter IS the part):
        // "B-401", "B-122.1", "B-521(I)".
        result += ` ${this.part}-${this.spec}`;
        if (this.spec_sub !== undefined) result += `.${this.spec_sub}`;
        if (this.spec_variant !== undefined) result += `(${this.spec_variant})`;
      } else if (this.product_face !== undefined) {
        // The draft-era member face prints in the Part slot, the part
        // value as written ("Part S-102", "Part 102").
        result += ` Part ${this.product_face}`;
      } else if (this.part !== undefined) {
        result += ` Part ${this.part}`;
        if (this.part_edition !== undefined) result += ` ${this.part_edition}`;
        if (this.part_year !== undefined) result += ` (${this.part_year})`;
      }
      if (this.annex !== undefined) {
        result += ` Annex ${this.annex}`;
        if (this.annex_edition !== undefined) result += ` ${this.annex_edition}`;
        if (this.annex_year !== undefined) result += ` (${this.annex_year})`;
      }
      if (this.appendix !== undefined) {
        result += ` Appendix ${this.appendix}`;
        if (this.appendix_subnumber !== undefined) result += `-${this.appendix_subnumber}`;
        if (this.appendix_edition !== undefined) result += ` ${this.appendix_edition}`;
        if (this.appendix_year !== undefined) result += ` (${this.appendix_year})`;
      }
      if (this.volume !== undefined) {
        result += ` Vol. ${this.volume}`;
        if (this.issue !== undefined) result += ` (${this.issue})`;
        if (this.volume_edition !== undefined) result += ` ${this.volume_edition}`;
        if (this.volume_year !== undefined) result += ` (${this.volume_year})`;
      }
      // The base year qualifier prints last, parenthesized ("IHO
      // S-100 1.0.0 Part A (2024)").
      if (this.year !== undefined) result += ` (${this.year})`;
      return result;
    }
  }
  class IhoUrnGenerator extends BaseUrnGenerator<IhoKindIdentifier> {
    // The guidance publication type per series letter (the gem's
    // MRN_TYPES) — the five S-11 Part C Ed 1.0.0 section 1.2 groups
    // onto the guidance's five codes: S = Standards and Specifications
    // -> spec, P = the periodic publications -> per, M = Miscellaneous
    // (Base Regulatory Publications) -> reg, B = Bathymetric
    // Publications -> bathy, C = Capacity Building Publications -> cb.
    static MRN_TYPES: Record<string, string> = {
      S: "spec", P: "per", M: "reg", B: "bathy", C: "cb",
    };

    generate(): string {
      const mrnType = IhoUrnGenerator.MRN_TYPES[letter];
      if (mrnType === undefined) {
        throw new Error(`IHO: series ${letter} carries no MRN guidance type code`);
      }
      const id = this.identifier;
      // The IHO MRN guidance (S-100WG4, the gem's generate_mrn): the
      // publications namespace urn:mrn:iho:pub:, the type token, the
      // name segment, the bare dotted edition, then the trailing
      // marker atoms in containment order.
      const parts = ["urn:mrn:iho:pub", mrnType, this.mrnName(id)];
      if (id.edition !== undefined) parts.push(id.edition);
      if (id.year !== undefined) parts.push(`year-${id.year}`);
      if (id.supplement !== undefined) {
        parts.push(`sup-${id.supplement}`);
        if (id.supplement_edition !== undefined) parts.push(`ed-${id.supplement_edition}`);
        if (id.supplement_year !== undefined) parts.push(`year-${id.supplement_year}`);
      }
      if (id.part !== undefined) {
        parts.push(`part-${id.part}`);
        if (id.part_edition !== undefined) parts.push(`ed-${id.part_edition}`);
        if (id.part_year !== undefined) parts.push(`year-${id.part_year}`);
      }
      // The S-4 spec citation: a child of its part (the citation letter
      // rides the part- atom); the SECTION is NOT emitted — derivable
      // from the spec's hundreds digit.
      if (id.spec !== undefined) {
        parts.push(`spec-${id.spec}`);
        if (id.spec_sub !== undefined) parts.push(`specsub-${id.spec_sub}`);
        if (id.spec_variant !== undefined) parts.push(`specvar-${id.spec_variant}`);
      }
      if (id.annex !== undefined) {
        parts.push(`annex-${id.annex}`);
        if (id.annex_edition !== undefined) parts.push(`ed-${id.annex_edition}`);
        if (id.annex_year !== undefined) parts.push(`year-${id.annex_year}`);
      }
      if (id.appendix !== undefined) {
        // The subnumber hyphen-joins its appendix (one compound
        // segment, RFC 3986-safe).
        let segment = `appendix-${id.appendix}`;
        if (id.appendix_subnumber !== undefined) segment += `-${id.appendix_subnumber}`;
        parts.push(segment);
        if (id.appendix_edition !== undefined) parts.push(`ed-${id.appendix_edition}`);
        if (id.appendix_year !== undefined) parts.push(`year-${id.appendix_year}`);
      }
      if (id.volume !== undefined) {
        parts.push(`vol-${id.volume}`);
        if (id.issue !== undefined) parts.push(`issue-${id.issue}`);
        if (id.volume_edition !== undefined) parts.push(`ed-${id.volume_edition}`);
        if (id.volume_year !== undefined) parts.push(`year-${id.volume_year}`);
      }
      return parts.join(":");
    }

    /** The lowercase name form: sNNN, the S-158 member joining
     *  hyphenated (s158-102) so the edition stays in its canonical 4th
     *  position. */
    private mrnName(id: IhoKindIdentifier): string {
      let name = `${letter.toLowerCase()}${id.number}`;
      if (id.product !== undefined) name += `-${id.product}`;
      return name;
    }
  }
  (IhoKindIdentifier as unknown as Record<string, unknown>).urnGenerator = IhoUrnGenerator;
  registerType(IhoKindIdentifier as unknown as IdentifierStatic);
  return IhoKindIdentifier as unknown as IdentifierStatic;
}

export const KIND_CLASSES: Record<IhoKind, IdentifierStatic> = {
  standard: ihoClass("standard"),
  publication: ihoClass("publication"),
  miscellaneous: ihoClass("miscellaneous"),
  bathymetric: ihoClass("bathymetric"),
  capacity_building: ihoClass("capacity_building"),
};

// The pre-rename B/C wire names route onto the renamed classes (the
// gem's polymorphic_type_map merge): Pubid.from_hash-equivalent dispatch
// resolves a legacy `_type` row to the renamed class. Decode-only, never
// emitted — the emission side writes the renamed polymorphic names.
// Removable once relaton-data-iho is re-crawled.
for (const [legacyName, kind] of Object.entries(IHO_LEGACY_TYPE_RETAG)) {
  registerTypeAlias(legacyName, KIND_CLASSES[kind]);
}

export const LETTER_TO_CLASS = new Map<string, IdentifierStatic>(
  (Object.keys(KIND_LETTERS) as IhoKind[]).map((kind) => [KIND_LETTERS[kind], KIND_CLASSES[kind]]),
);
