import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { keyValue, extendAttributes, type AttributeTable, type FieldMapping } from "../../model/attribute.js";
import { PubidDate, Publisher } from "../../model/component.js";
import { Relation, CONSOLIDATES } from "../../model/relation.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * Port of lib/pubid/bsi: the shared base (single_identifier.rb), the
 * typed-stage registry (bsi.rb TYPED_STAGES_REGISTRY), the ~25 concrete
 * identifier classes, the renderer (renderer.rb) and the URN generator
 * (urn_generator.rb).
 */

// --- Code component (components/code.rb — wire {value}) ---------------------------

export class BsiCode {
  readonly value: string;

  constructor(attrs: Record<string, unknown>) {
    this.value = attrs["value"] as string;
  }

  render(): string {
    return this.value;
  }

  toWire(): Record<string, unknown> {
    return { value: this.value };
  }
}

// --- Typed-stage registry ----------------------------------------------------------

export interface BsiTypedStage {
  code: string;
  stageCode: string;
  typeCode: string;
  abbr: string[];
  name: string;
  harmonizedStages: string[];
}

export const TYPED_STAGES_REGISTRY: BsiTypedStage[] = [
  { code: "pubbs", stageCode: "published", typeCode: "bs", abbr: ["BS"], name: "British Standard", harmonizedStages: ["60.00", "60.60"] },
  { code: "drbs", stageCode: "draft", typeCode: "bs", abbr: ["Draft BS", "DBS"], name: "Draft British Standard", harmonizedStages: ["30.00", "30.20", "30.60", "40.00", "40.20", "40.60"] },
  { code: "pubpd", stageCode: "published", typeCode: "pd", abbr: ["PD"], name: "Published Document", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubpas", stageCode: "published", typeCode: "pas", abbr: ["PAS"], name: "Publicly Available Specification", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubna", stageCode: "published", typeCode: "na", abbr: ["NA"], name: "National Annex", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubdd", stageCode: "published", typeCode: "dd", abbr: ["DD"], name: "Draft Document", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubflex", stageCode: "published", typeCode: "flex", abbr: ["Flex", "BSI Flex"], name: "BSI Flex", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubhandbook", stageCode: "published", typeCode: "handbook", abbr: ["Handbook", "HB"], name: "BSI Handbook", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubpp", stageCode: "published", typeCode: "pp", abbr: ["PP"], name: "Published Practice", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubbip", stageCode: "published", typeCode: "bip", abbr: ["BIP"], name: "British Industrial Practice", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubaerospace", stageCode: "published", typeCode: "aerospace", abbr: ["BS A", "BS AU", "BS C", "BS M", "BS S", "BS L", "BS TA", "BS MA", "BS PL", "BS QC", "BS G", "BS HC", "BS F", "BS X", "BS B"], name: "Aerospace/Specialized British Standard", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubindex", stageCode: "published", typeCode: "index", abbr: ["Index"], name: "BSI Index", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubmethod", stageCode: "published", typeCode: "method", abbr: ["Method", "Methods"], name: "BSI Method", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubsection", stageCode: "published", typeCode: "section", abbr: ["Section"], name: "BSI Section", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubdisc", stageCode: "published", typeCode: "disc", abbr: ["DISC"], name: "DISC", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubdetailed_spec", stageCode: "published", typeCode: "detailed_specification", abbr: ["DETAILED SPEC"], name: "Detailed Specification", harmonizedStages: ["60.00", "60.60"] },
  { code: "standalone_amendment", stageCode: "published", typeCode: "amendment", abbr: ["AMD"], name: "Amendment", harmonizedStages: ["60.00", "60.60"] },
  // pubid#912 Tranche B — EP resolves to the ElectronicBook class.
  { code: "pubep", stageCode: "published", typeCode: "ep", abbr: ["EP"], name: "Electronic Publication", harmonizedStages: ["60.00", "60.60"] },
  { code: "pubts", stageCode: "published", typeCode: "ts", abbr: ["TS"], name: "Technical Specification", harmonizedStages: ["60.00", "60.60"] },
];

export const DEFAULT_TYPED_STAGE = TYPED_STAGES_REGISTRY[0]!;

export function locateStage(abbr: string): BsiTypedStage | undefined {
  const needle = abbr.trim().toUpperCase();
  return TYPED_STAGES_REGISTRY.find((s) => s.abbr.some((a) => a.toUpperCase() === needle));
}

export const TYPE_CLASSES: Record<string, IdentifierStatic> = {};

function locateTypeClass(typeCode: string): IdentifierStatic | undefined {
  return TYPE_CLASSES[typeCode];
}

/** The wrapped document's identity: walks base/adopted chains (CEN
 * adopted wrappers hold the foreign id under `adopted`) until a node
 * carries a number. */
function deepIdentity(id: unknown, seen = 0): unknown {
  if (seen > 6 || id === null || typeof id !== "object") return undefined;
  const rec = id as Record<string, unknown>;
  // Root semantics: a wrapper's own number never wins over the base
  // chain (an AMD/FRAG wrapper keys its URN off the BASE document).
  for (const key of ["base", "adopted"]) {
    const next = rec[key];
    if (next !== null && typeof next === "object") {
      const found = deepIdentity(next, seen + 1);
      if (found !== undefined) return found;
    }
  }
  // Bundled identifiers key their identity off the first member.
  const members = rec["identifiers"];
  if (Array.isArray(members) && members.length > 0) {
    return deepIdentity(members[0], seen + 1);
  }
  if (rec["number"] !== undefined) return id;
  return undefined;
}

/** Wraps a registry entry so the attribute machinery can coerce the
 * wire's typed_stage block back into the runtime state. */
export class BsiTypedStageRef {
  readonly code: string;
  readonly stageCode: string;
  readonly typeCode: string;
  readonly abbr: string[];
  readonly name: string;
  readonly harmonizedStages: string[];
  constructor(attrs: Record<string, unknown>) {
    const e = attrs as unknown as BsiTypedStage;
    this.code = e.code;
    this.stageCode = e.stageCode;
    this.typeCode = e.typeCode;
    this.abbr = e.abbr;
    this.name = e.name;
    this.harmonizedStages = e.harmonizedStages;
  }
}

/** pubid#912 Tranche B — the BSI wrappers whose gem `#publisher` delegates
 *  to the wrapped document (`base&.publisher`, or the first member for a
 *  consolidated bundle). The URN generator reads the delegated publisher
 *  so a CP-based supplement keys under `urn:bsi:cp:…`, not the wrapper's
 *  default `bs`. */
const PUBLISHER_DELEGATING_KINDS = new Set([
  "pubid:bsi:amendment",
  "pubid:bsi:corrigendum",
  "pubid:bsi:supplement-document",
  "pubid:bsi:addendum-document",
  "pubid:bsi:expert-commentary",
  "pubid:bsi:value-added-publication",
  "pubid:bsi:consolidated-identifier",
]);

function delegatedPublisher(id: unknown, seen = 0): Publisher | undefined {
  if (seen > 6 || id === null || typeof id !== "object") return undefined;
  const rec = id as Record<string, unknown>;
  for (const key of ["base", "adopted"]) {
    const next = rec[key];
    if (next !== null && typeof next === "object") {
      const found = delegatedPublisher(next, seen + 1);
      if (found !== undefined) return found;
    }
  }
  const members = rec["identifiers"];
  if (Array.isArray(members) && members.length > 0) {
    const found = delegatedPublisher(members[0], seen + 1);
    if (found !== undefined) return found;
  }
  if (rec["publisher"] instanceof Publisher) return rec["publisher"] as Publisher;
  return undefined;
}

class BsiUrnGenerator extends BaseUrnGenerator<BsiIdentifier> {
  generate(): string {
    const id = this.identifier;
    const parts = ["urn", "bsi"];

    const kind = (id.constructor as unknown as { polymorphicName?: string }).polymorphicName ?? "";
    const publisher = PUBLISHER_DELEGATING_KINDS.has(kind)
      ? (delegatedPublisher(id) ?? id.publisher)
      : id.publisher;
    if (publisher !== undefined) {
      parts.push(publisher.render("urn"));
    } else {
      parts.push("bs");
    }
    if (id.prefix !== undefined) parts.push(id.prefix.toLowerCase());
    if (id.flex_prefix !== undefined) parts.push(id.flex_prefix.toLowerCase());

    // Identity reads walk to the wrapped document when the wrapper has
    // none of its own; adopted foreign chains (CEN adopted wrappers)
    // are walked through both the `base` and `adopted` keys.
    const rootRecord = deepIdentity(id) as ({ number?: string; part?: string; subpart?: string; date?: PubidDate; year?: string } | undefined);
    const root = rootRecord;
    const urnNumber = id.number ?? (rootRecord !== undefined ? rootRecord.number : undefined);
    if (urnNumber !== undefined) {
      let number = urnNumber;
      if (id.iteration !== undefined && id.iteration !== "") {
        number += `[${id.iteration}]`;
      }
      parts.push(number);
    }

    const urnPart = id.part ?? (root !== undefined && rootRecord !== undefined && rootRecord !== (id as unknown) ? rootRecord.part : undefined);
    if (urnPart !== undefined) parts.push(`-${urnPart}`);
    const urnSubpart = id.subpart ?? (root !== undefined && rootRecord !== undefined && rootRecord !== (id as unknown) ? rootRecord.subpart : undefined);
    if (urnSubpart !== undefined) parts.push(`-${urnSubpart}`);

    if (id.second_number !== undefined) parts.push(`/${id.second_number.render()}`);

    const urnDate = id.date ?? (root !== undefined && rootRecord !== undefined && rootRecord !== (id as unknown) ? rootRecord.date : undefined);
    if (urnDate?.present()) {
      parts.push(urnDate.render("urn")!);
    } else {
      const urnYear = (id as unknown as { year?: string }).year
        ?? (root !== undefined && rootRecord !== undefined && rootRecord !== (id as unknown) ? rootRecord.year : undefined);
      if (urnYear !== undefined) parts.push(urnYear);
    }

    if (id.month !== undefined) parts.push(pad2(id.month));
    if (id.edition !== undefined) parts.push(`v${id.edition}`);
    if (id.translation_lang !== undefined) parts.push(id.translation_lang.toLowerCase());
    else if (id.translation_upper !== undefined) parts.push(id.translation_upper.toLowerCase());

    const typedStage = (id as unknown as { typedStage?: BsiTypedStage }).typedStage;
    if (typedStage !== undefined && typedStage.code !== "pubbs") {
      parts.push(typedStage.typeCode);
      parts.push(`stage.${typedStage.stageCode}`);
    }

    return parts.join(":");
  }
}

// --- The base class ----------------------------------------------------------------

export class BsiIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:bsi:identifier";
  static urnGenerator = BsiUrnGenerator;
  static attributes = extendAttributes(BaseIdentifier, {
    publisher: { type: Publisher, default: new Publisher({ body: "BS" }) },
    prefix: { type: "string" },
    flex_prefix: { type: "string" },
    number: { type: "string" },
    iteration: { type: "string" },
    part: { type: "string" },
    subpart: { type: "string" },
    // The word forms of a division inside a standard (grammar
    // feat/index-gap-wave, relaton/relaton#45): ":Group 09"
    // ("BS 4727-1:Group 09:1991") and ":Part 1" ("BS 5415:Part 1:1976")
    // spell a division in words — the id keeps its leading zeros and
    // binds under its own name so the renderer can tell ":Part 1"
    // from the "-1" part suffix.
    group_id: { type: "string" },
    part_id: { type: "string" },
    section_id: { type: "string" },
    space_separated_section: { type: "boolean", default: false },
    second_number: { type: BsiCode },
    date: { type: PubidDate },
    edition: { type: "string" },
    month: { type: "integer" },
    translation_lang: { type: "string" },
    translation_upper: { type: "string" },
    explicit_prefix: { type: "boolean", default: false },
    explicit_publisher: { type: "boolean", default: false },
    space_separated_part: { type: "boolean", default: false },
    // pubid#912 — the facets the withdrawn catalogue prints between the
    // number and the date. All are printed spellings the grammar captures
    // verbatim and the renderers replay; none is an identity-bearing
    // component (see the renderer bodies for the exact faces).
    supplement_code: { type: "string" }, // BS 1374/K:1972 -> "K"
    print_code: { type: "string" }, // BS 1006:B02:1985 -> "B02", BS 4114 CI:1967 -> "CI"
    print_code_sep: { type: "string" }, // ":" or " "
    revision: { type: "string" }, // BS 1048-(1R):1942 -> "1R"
    revision_sep: { type: "string" }, // "-" or " "
    dotted_part: { type: "boolean", default: false }, // BS 6002.2:2007
    slash_subpart: { type: "string" }, // pubid#912 Tranche B: BS 1673-5/5.1:1963 -> "/5.1"
    // The reaffirmation marker "(R2004)"/"(R12)" — the printed digits, kept
    // verbatim. Declared here because the plain BS series carries it too
    // (pubid#912); the adoption wrappers read the same attribute.
    reaffirmation_year: { type: "string" },
    typedStage: { type: BsiTypedStageRef },
  });

  /** The gem serializes the full typed-stage registry entry (type,
   * stage, typed_stage blocks) for every non-default typed stage. */
  static compactHash = (model: BaseIdentifier, hash: Record<string, unknown>): void => {
    const ts = (model as unknown as { typedStage?: BsiTypedStage }).typedStage;
    if (ts === undefined || ts.code === "pubbs") return;
    hash["type"] = { name: ts.name, abbr: ts.abbr[0], type_code: ts.typeCode };
    hash["stage"] = { name: ts.name, stage_code: ts.stageCode, harmonized_stages: ts.harmonizedStages, abbr: ts.abbr[0] };
    hash["typed_stage"] = { name: ts.name, code: ts.code, type_code: ts.typeCode, stage_code: ts.stageCode, abbr: ts.abbr, harmonized_stages: ts.harmonizedStages };
  };

  static mappings: FieldMapping[] = keyValue(
    { wire: "publisher", to: "publisher" },
    { wire: "prefix", to: "prefix" },
    { wire: "flex_prefix", to: "flex_prefix" },
    { wire: "number", to: "number" },
    { wire: "iteration", to: "iteration" },
    { wire: "part", to: "part" },
    { wire: "subpart", to: "subpart" },
    { wire: "group_id", to: "group_id" },
    { wire: "part_id", to: "part_id" },
    { wire: "section_id", to: "section_id" },
    { wire: "space_separated_section", to: "space_separated_section" },
    { wire: "second_number", to: "second_number" },
    { wire: "date", to: "date" },
    { wire: "edition", to: "edition" },
    { wire: "month", to: "month" },
    { wire: "translation_lang", to: "translation_lang" },
    { wire: "translation_upper", to: "translation_upper" },
    { wire: "explicit_prefix", to: "explicit_prefix" },
    { wire: "explicit_publisher", to: "explicit_publisher" },
    { wire: "space_separated_part", to: "space_separated_part" },
    { wire: "supplement_code", to: "supplement_code" },
    { wire: "print_code", to: "print_code" },
    { wire: "print_code_sep", to: "print_code_sep" },
    { wire: "revision", to: "revision" },
    { wire: "revision_sep", to: "revision_sep" },
    { wire: "dotted_part", to: "dotted_part" },
    { wire: "slash_subpart", to: "slash_subpart" },
    { wire: "reaffirmation_year", to: "reaffirmation_year" },
    {
      wire: "typed_stage",
      to: "typedStage",
      fromWire: (h) => {
        const code = h["typed_stage"];
        if (code === undefined || code === null || typeof code === "string") return undefined;
        const entry = (code as Record<string, unknown>)["code"];
        return TYPED_STAGES_REGISTRY.find((t) => t.code === entry);
      },
      toWire: () => undefined,
    },
    {
      // The consolidated wrapper carries only the `type` block; its
      // typed stage derives from the type_code.
      wire: "type",
      to: "typedStage",
      fromWire: (h) => {
        const t = h["type"];
        if (t === undefined || t === null || typeof t !== "object") return undefined;
        const tc = (t as Record<string, unknown>)["type_code"];
        return tc === undefined ? undefined : TYPED_STAGES_REGISTRY.find((x) => x.typeCode === tc);
      },
      toWire: () => undefined,
    },
  );

  declare readonly publisher: Publisher | undefined;
  declare readonly prefix: string | undefined;
  declare readonly flex_prefix: string | undefined;
  declare readonly number: string | undefined;
  declare readonly iteration: string | undefined;
  declare readonly part: string | undefined;
  declare readonly subpart: string | undefined;
  declare readonly group_id: string | undefined;
  declare readonly part_id: string | undefined;
  declare readonly section_id: string | undefined;
  declare readonly space_separated_section: boolean | undefined;
  declare readonly second_number: BsiCode | undefined;
  declare readonly date: PubidDate | undefined;
  declare readonly edition: string | undefined;
  declare readonly month: number | undefined;
  declare readonly translation_lang: string | undefined;
  declare readonly translation_upper: string | undefined;
  declare readonly explicit_prefix: boolean | undefined;
  declare readonly explicit_publisher: boolean | undefined;
  declare readonly space_separated_part: boolean | undefined;
  declare readonly supplement_code: string | undefined;
  declare readonly print_code: string | undefined;
  declare readonly print_code_sep: string | undefined;
  declare readonly revision: string | undefined;
  declare readonly revision_sep: string | undefined;
  declare readonly dotted_part: boolean | undefined;
  declare readonly slash_subpart: string | undefined;
  declare readonly reaffirmation_year: string | undefined;

  constructor(attrs: Record<string, unknown> = {}) {
    super(attrs);
    const self = this as unknown as Record<string, unknown>;
    if (self["publisher"] === undefined) self["publisher"] = new Publisher({ body: "BS" });
  }

  root(): BsiIdentifier {
    return this;
  }

  render(): string {
    return renderSingleIdentifier(this);
  }
}

// --- Renderer helpers --------------------------------------------------------------

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function renderSingleIdentifier(id: BsiIdentifier): string {
  const parts: string[] = [];
  if (id.publisher !== undefined) parts.push(id.publisher.render());
  if (id.flex_prefix !== undefined) parts.push(id.flex_prefix);
  else if (id.prefix !== undefined) parts.push(id.prefix);

  if (id.number !== undefined) {
    let numberStr = id.number;
    if (id.second_number !== undefined) {
      numberStr += `/${id.second_number.render()}`;
    }
    // pubid#912 — the revision marker sits inside the number
    // (BS 1048-(1R):1942, BS 866-(1R)-1:1940).
    if (id.revision !== undefined) {
      numberStr += `${id.revision_sep ?? "-"}(${id.revision})`;
    }
    if (id.part !== undefined) {
      const separator = id.space_separated_part
        ? " "
        : id.dotted_part === true
          ? "."
          : "-";
      numberStr += `${separator}${id.part.trim()}`;
    }
    if (id.subpart !== undefined) {
      numberStr += `-${id.subpart.trim()}`;
    }
    // pubid#912 Tranche B — the slash sub-part face (BS 1673-5/5.1:1963).
    if (id.slash_subpart !== undefined) numberStr += id.slash_subpart;
    if (id.iteration !== undefined && id.iteration !== "") {
      numberStr += `[${id.iteration}]`;
    }
    // pubid#912 — the slash test-method / supplement code
    // (BS 1374/K:1972, BS 2011-2.1Z/AD:1977).
    if (id.supplement_code !== undefined) numberStr += `/${id.supplement_code}`;
    // The word forms of a division (grammar feat/index-gap-wave): the
    // ":Part 1" / ":Section 1.4" / ":Group 09" tails print after the
    // number, in the order BSI prints them ("BS 142:Part 1:Section
    // 1.4:1983"); the space spelling belongs to the Section word alone.
    if (id.part_id !== undefined) {
      numberStr += `:Part ${id.part_id}`;
    }
    if (id.section_id !== undefined) {
      numberStr += `${id.space_separated_section ? " " : ":"}Section ${id.section_id}`;
    }
    if (id.group_id !== undefined) {
      numberStr += `:Group ${id.group_id}`;
    }
    parts.push(numberStr);
  }

  let result = parts.join(" ");
  // pubid#912 — the print / edition code before the date
  // (BS 1006:B02:1985, BS 4114 CI:1967).
  if (id.print_code !== undefined) {
    result += `${id.print_code_sep ?? ":"}${id.print_code}`;
  }
  if (id.date?.present()) {
    result += `:${id.date.render()}`;
    if (id.month !== undefined) result += `-${pad2(id.month)}`;
  }
  if (id.edition !== undefined) result += ` v${id.edition}`;
  if (id.translation_lang !== undefined) result += ` (${id.translation_lang})`;
  else if (id.translation_upper !== undefined) result += ` (${id.translation_upper})`;
  // pubid#912 — the reaffirmation marker after the date
  // (BS 499-2C:1999 (R12), BS 381C SET:1996 (R2002)).
  if (id.reaffirmation_year !== undefined) result += ` (R${id.reaffirmation_year})`;
  return result;
}

function renderNumberWithParts(id: BsiIdentifier): string {
  let numberStr = id.number ?? "";
  if (id.second_number !== undefined) numberStr += `/${id.second_number.render()}`;
  if (id.part !== undefined) numberStr += `-${id.part.trim()}`;
  if (id.subpart !== undefined) numberStr += `-${id.subpart.trim()}`;
  return numberStr;
}

// --- The URN generator -------------------------------------------------------------

// --- Concrete classes --------------------------------------------------------------

interface TypeSpec {
  kind: string;
  typeCode?: string;
  typeAbbr?: string;
  rootKind?: "base" | "first";
}

function bsiClass(spec: TypeSpec, render: (id: BsiIdentifier) => string): IdentifierStatic {
  class BsiConcrete extends BsiIdentifier {
    static polymorphicName = `pubid:bsi:${spec.kind}`;
    static urnGenerator = BsiUrnGenerator;

    render(): string {
      return render(this);
    }
  }
  void spec;
  registerType(BsiConcrete as unknown as IdentifierStatic);
  const klass = BsiConcrete as unknown as IdentifierStatic;
  if (spec.typeCode !== undefined) TYPE_CLASSES[spec.typeCode] = klass;
  return klass;
}

function renderWithTypeAbbr(abbr: string) {
  return (id: BsiIdentifier): string => {
    let result = [abbr, id.number !== undefined ? renderNumberWithParts(id) : ""]
      .filter((s) => s !== "").join(" ");
    if (id.date?.present()) {
      result += `:${id.date.render()}`;
      if (id.month !== undefined) result += `-${pad2(id.month)}`;
    }
    if (id.edition !== undefined) result += ` v${id.edition}`;
    if (id.translation_lang !== undefined) result += ` (${id.translation_lang})`;
    else if (id.translation_upper !== undefined) result += ` (${id.translation_upper})`;
    return result;
  };
}

export const BritishStandardClass = bsiClass({ kind: "british-standard", typeCode: "bs" }, (id) => renderSingleIdentifier(id));
export const DraftDocumentClass = bsiClass({ kind: "draft-document", typeCode: "dd" }, renderWithTypeAbbr("DD"));
export const PublishedDocumentClass = bsiClass({ kind: "published-document", typeCode: "pd" }, renderWithTypeAbbr("PD"));
export const PubliclyAvailableSpecificationClass = bsiClass({ kind: "publicly-available-specification", typeCode: "pas" }, renderWithTypeAbbr("PAS"));
export const TechnicalSpecificationClass = bsiClass({ kind: "technical-specification", typeCode: "ts" }, renderWithTypeAbbr("TS"));
export const ElectronicBookClass = bsiClass({ kind: "electronic-book", typeCode: "ep" }, (id) => {
  let result = ["EP", id.number !== undefined ? renderNumberWithParts(id) : ""]
    .filter((s) => s !== "").join(" ");
  if (id.date?.present()) result += `:${id.date.render()}`;
  if (id.edition !== undefined) result += ` Version ${id.edition}`;
  return result;
});
export const AerospaceStandardClass = bsiClass({ kind: "aerospace-standard", typeCode: "aerospace" }, (id) => {
  const parts = ["BS"];
  if (id.prefix !== undefined) parts.push(id.prefix);
  if (id.number !== undefined) {
    let numberStr = id.number;
    if (id.part !== undefined) {
      // pubid#912 — the CECC two-number series prints the second number
      // after a space (BS CECC 30201 001:1981).
      numberStr += `${id.space_separated_part === true ? " " : "-"}${id.part}`;
    }
    if (id.subpart !== undefined) numberStr += `-${id.subpart}`;
    parts.push(numberStr);
  }
  let result = parts.join(" ");
  if (id.edition !== undefined && /^[a-zA-Z]$/.test(id.edition)) result += id.edition;
  // pubid#912 — the print / edition code before the date
  // (BS AU 159 CV:1974).
  if (id.print_code !== undefined) result += `${id.print_code_sep ?? ":"}${id.print_code}`;
  if (id.date?.present()) {
    result += `:${id.date.render()}`;
    if (id.month !== undefined) result += `-${pad2(id.month)}`;
  }
  if (id.edition !== undefined && !/^[a-zA-Z]$/.test(id.edition)) result += ` v${id.edition}`;
  if (id.translation_lang !== undefined) result += ` (${id.translation_lang})`;
  else if (id.translation_upper !== undefined) result += ` (${id.translation_upper})`;
  // pubid#912 — the reaffirmation marker after the date
  // (BS 381C SET:1996 (R2002)).
  if (id.reaffirmation_year !== undefined) result += ` (R${id.reaffirmation_year})`;
  return result;
});
export const FlexClass = bsiClass({ kind: "flex", typeCode: "flex" }, (id) => {
  const parts = ["BSI Flex"];
  if (id.number !== undefined) parts.push(renderNumberWithParts(id));
  let result = parts.join(" ");
  if (id.edition !== undefined) result += ` v${id.edition}`;
  if (id.date?.present()) {
    result += `:${id.date.render()}`;
    if (id.month !== undefined) result += `-${pad2(id.month)}`;
  }
  return result;
});

registerType(BsiIdentifier as unknown as IdentifierStatic);

// --- Suffix-type classes -------------------------------------------------------------

class ConsolidatedUrnGenerator extends BaseUrnGenerator<BsiIdentifier> {
  generate(): string {
    return consolidatedUrn(this.identifier as unknown as ConsolidatedLike) ?? "";
  }
}

function bsiClassWith(spec: TypeSpec, extraAttrs: AttributeTable, render: (id: never) => string): IdentifierStatic {
  // 'base' wrappers root through their base document; 'first' through
  // the first member of their identifiers collection.
  const rootKind = spec.rootKind;
  class BsiConcrete extends BsiIdentifier {
    static polymorphicName = `pubid:bsi:${spec.kind}`;
    static urnGenerator = spec.kind === "consolidated-identifier" ? ConsolidatedUrnGenerator : BsiUrnGenerator;
    static attributes = extendAttributes(BsiIdentifier, extraAttrs);
    static mappings: FieldMapping[] = [
      ...BsiIdentifier.mappings,
      ...Object.keys(extraAttrs).map((k) => ({ wire: k, to: k })) as FieldMapping[],
    ];

    root(): BsiIdentifier {
      if (rootKind === "base") {
        return (this as unknown as { base?: BsiIdentifier }).base?.root() ?? this;
      }
      if (rootKind === "first") {
        const first = (this as unknown as { identifiers?: BsiIdentifier[] }).identifiers?.[0];
        return first !== undefined ? first.root() : this;
      }
      return this;
    }

    /** Components::Relation::ConsolidatedEdge (pubid#806), on the
     *  consolidated bundle only: the chain `BASE+A1+A2` folds its
     *  amendments into the first member, so the bundle consolidates that
     *  document. */
    protected deriveRelations(): Relation[] {
      if (rootKind !== "first") return [];
      const member = (this as unknown as { identifiers?: BsiIdentifier[] }).identifiers?.[0];
      return member === undefined ? [] : [new Relation({ type: CONSOLIDATES, targets: [member] })];
    }

    render(): string {
      return render(this as never);
    }
  }
  registerType(BsiConcrete as unknown as IdentifierStatic);
  const klass = BsiConcrete as unknown as IdentifierStatic;
  if (spec.typeCode !== undefined) TYPE_CLASSES[spec.typeCode] = klass;
  return klass;
}



interface IndexLike extends BsiIdentifier {
  issue_number: string | undefined;
  index_format: string | undefined;
}

export const IndexClass = bsiClassWith(
  { kind: "index", typeCode: "index" },
  { issue_number: { type: "string" }, index_format: { type: "string" } },
  (id: IndexLike) => {
    const parts: string[] = [];
    if (id.publisher !== undefined) parts.push(id.publisher.render());
    if (id.number !== undefined) parts.push(id.number);
    let result = parts.join(" ");
    if (id.issue_number !== undefined) {
      result += ` Index Issue ${id.issue_number}`;
    } else if (id.index_format === "colon") {
      result += ":Index";
    } else {
      result += " Index";
    }
    if (id.date?.present()) result += `:${id.date.render()}`;
    return result;
  },
);

export const SupplementaryIndexClass = bsiClassWith(
  { kind: "supplementary-index" },
  {},
  (id: BsiIdentifier) => {
    let result = ["BS", id.number !== undefined ? renderNumberWithParts(id) : ""]
      .filter((x) => x !== "").join(" ");
    if (id.date?.present()) {
      result += ` Supplementary Index:${id.date.render()}`;
      if (id.month !== undefined) result += `-${pad2(id.month)}`;
    }
    return result;
  },
);

export const ExplanatorySupplementClass = bsiClassWith(
  { kind: "explanatory-supplement" },
  {},
  (id: BsiIdentifier) => {
    let result = ["BS", id.number !== undefined ? renderNumberWithParts(id) : ""]
      .filter((x) => x !== "").join(" ");
    if (id.date?.present()) {
      result += `:Explanatory Supplement:${id.date.render()}`;
      if (id.month !== undefined) result += `-${pad2(id.month)}`;
    }
    return result;
  },
);

interface MethodLike extends BsiIdentifier {
  method_code: string | undefined;
  method_to: string | undefined;
  method_and: string | undefined;
  is_plural: boolean | undefined;
}

export const MethodClass = bsiClassWith(
  { kind: "method", typeCode: "method" },
  { method_code: { type: "string" }, method_to: { type: "string" }, method_and: { type: "string" }, is_plural: { type: "boolean" } },
  (id: MethodLike) => {
    const parts: string[] = [];
    if (id.publisher !== undefined) parts.push(id.publisher.render());
    if (id.number !== undefined) {
      parts.push(id.part !== undefined ? `${id.number}-${id.part}` : id.number);
    }
    let result = parts.join(" ");
    if (id.method_to !== undefined) {
      result += `:Methods ${id.method_code} to ${id.method_to}`;
    } else if (id.method_and !== undefined) {
      result += `:Methods ${id.method_code} and ${id.method_and}`;
    } else {
      result += `:${id.is_plural ? "Methods" : "Method"} ${id.method_code}`;
    }
    if (id.date?.present()) result += `:${id.date.render()}`;
    return result;
  },
);

interface TestMethodLike extends BsiIdentifier {
  test_series: string | undefined;
  test_id: string | undefined;
}

export const TestMethodClass = bsiClassWith(
  { kind: "test-method", typeCode: "test_method" },
  { test_series: { type: "string" }, test_id: { type: "string" } },
  (id: TestMethodLike) => {
    let result = ["BS", id.number ?? ""].join(" ");
    if (id.test_series !== undefined && id.test_id !== undefined) {
      result += `:${id.test_series}:${id.test_id}`;
    }
    if (id.date?.present()) result += `:${id.date.render()}`;
    return result;
  },
);

interface SectionLike extends BsiIdentifier {
  section_id: string | undefined;
  section_format: string | undefined;
  chapter_id: string | undefined;
}

export const SectionClass = bsiClassWith(
  { kind: "section", typeCode: "section" },
  { section_id: { type: "string" }, section_format: { type: "string" }, chapter_id: { type: "string" } },
  (id: SectionLike) => {
    const parts: string[] = [];
    if (id.publisher !== undefined) parts.push(id.publisher.render());
    if (id.number !== undefined) parts.push(id.number);
    let result = parts.join(" ");
    result += id.section_format === "colon"
      ? `:Section ${id.section_id}`
      : ` Section ${id.section_id}`;
    // pubid#912 Tranche B — the Chapter suffix (BS 1133 Section 7 Chapter 7.5:1981).
    if (id.chapter_id !== undefined) result += ` Chapter ${id.chapter_id}`;
    if (id.date?.present()) result += `:${id.date.render()}`;
    return result;
  },
);

interface DetailedSpecLike extends BsiIdentifier {
  spec_code: BsiCode | undefined;
}

export const DetailedSpecificationClass = bsiClassWith(
  { kind: "detailed-specification", typeCode: "detailed_specification" },
  { spec_code: { type: BsiCode } },
  (id: DetailedSpecLike) => {
    let result = ["BS", id.number ?? ""].join(" ");
    if (id.spec_code !== undefined) result += ` ${id.spec_code.render()}`;
    if (id.date?.present()) result += `:${id.date.render()}`;
    return result;
  },
);

export const DiscClass = bsiClassWith(
  { kind: "disc", typeCode: "disc" },
  {},
  (id: BsiIdentifier) => {
    let numberStr = id.number ?? "";
    if (id.part !== undefined) numberStr += `-${id.part.trim()}`;
    let result = ["DISC", numberStr !== "" ? `PD ${numberStr}` : ""].filter((x) => x !== "").join(" ");
    if (id.date?.present()) result += `:${id.date.render()}`;
    return result;
  },
);

interface StandaloneAmdLike extends BsiIdentifier {
  corrigendum: boolean | undefined;
  parenthesized: boolean | undefined;
}

export const StandaloneAmendmentClass = bsiClassWith(
  { kind: "standalone-amendment", typeCode: "amendment" },
  { corrigendum: { type: "boolean", default: false }, parenthesized: { type: "boolean", default: false } },
  (id: StandaloneAmdLike) => {
    const base = id.corrigendum
      ? `AMD Corrigendum ${id.number}`
      : `AMD ${id.number}`;
    return id.parenthesized ? `(${base})` : base;
  },
);

interface CommitteeDocumentLike extends BsiIdentifier {
  dc_tail: string | undefined;
  dc_prefix: string | undefined;
}

export const CommitteeDocumentClass = bsiClassWith(
  { kind: "committee-document", typeCode: "committee_document" },
  { dc_tail: { type: "string" }, dc_prefix: { type: "string" } },
  (id: CommitteeDocumentLike) => {
    const datePart = id.date?.present() ? `${id.date.render()!.slice(-2)}/` : "";
    const tail = id.dc_tail === "DC" ? "DC" : id.dc_prefix !== undefined ? "" : " DC";
    return `${id.dc_prefix ?? ""}${datePart}${id.number ?? ""}${tail}`;
  },
);

// --- Wrapper classes ----------------------------------------------------------------

interface SupplementLike extends BsiIdentifier {
  base: BsiIdentifier | undefined;
  year: string | undefined;
  separator: string | undefined;
  amd_suffix_form: boolean | undefined;
}

export class Amendment extends BsiIdentifier {
  static polymorphicName = "pubid:bsi:amendment";
  static urnGenerator = BsiUrnGenerator;
  static attributes = extendAttributes(BsiIdentifier, {
    base: { type: BsiIdentifier as unknown as IdentifierStatic },
    year: { type: "string" },
    separator: { type: "string", default: "+" },
    amd_suffix_form: { type: "boolean", default: false },
  });
  static mappings: FieldMapping[] = [
    ...BsiIdentifier.mappings.filter((m) => m.wire !== "publisher" && m.wire !== "date"),
    { wire: "base", to: "base" },
    { wire: "year", to: "year" },
    { wire: "separator", to: "separator" },
    { wire: "amd_suffix_form", to: "amd_suffix_form" },
  ];

  declare readonly base: BsiIdentifier | undefined;
  declare readonly year: string | undefined;
  declare readonly separator: string | undefined;
  declare readonly amd_suffix_form: boolean | undefined;

  root(): BsiIdentifier {
    return this.base?.root() ?? this;
  }

  render(): string {
    const base = this.base?.toHuman() ?? "";
    if (this.amd_suffix_form) {
      const suffix = this.number !== undefined && /^[A-Z]+$/.test(this.number)
        ? ` AMD ${this.number}`
        : ` AMD${this.number ?? ""}`;
      return base === "" ? suffix.trimStart() : `${base}${suffix}`;
    }
    let compact = `${this.separator ?? "+"}A${this.number ?? ""}`;
    if (this.year !== undefined) compact += `:${this.year}`;
    return `${base}${compact}`;
  }
}
registerType(Amendment as unknown as IdentifierStatic);

export class Corrigendum extends BsiIdentifier {
  static polymorphicName = "pubid:bsi:corrigendum";
  static urnGenerator = BsiUrnGenerator;
  static attributes = extendAttributes(BsiIdentifier, {
    base: { type: BsiIdentifier as unknown as IdentifierStatic },
    year: { type: "string" },
    separator: { type: "string", default: "+" },
  });
  static mappings: FieldMapping[] = [
    ...BsiIdentifier.mappings.filter((m) => m.wire !== "publisher" && m.wire !== "date"),
    { wire: "base", to: "base" },
    { wire: "year", to: "year" },
    { wire: "separator", to: "separator" },
  ];

  declare readonly base: BsiIdentifier | undefined;
  declare readonly year: string | undefined;
  declare readonly separator: string | undefined;

  root(): BsiIdentifier {
    return this.base?.root() ?? this;
  }

  render(): string {
    let result = this.base?.toHuman() ?? "";
    result += `${this.separator ?? "+"}C`;
    if (this.number !== undefined) result += this.number;
    if (this.year !== undefined) result += `:${this.year}`;
    return result;
  }
}
registerType(Corrigendum as unknown as IdentifierStatic);

interface SuppDocLike extends BsiIdentifier {
  base: BsiIdentifier | undefined;
  supplement_number: string | undefined;
  supplement_year: number | undefined;
  supplement_type: string | undefined;
  reverse_format: boolean | undefined;
  separator: string | undefined;
  supplement_word: string | undefined;
}

export const SupplementDocumentClass = bsiClassWith(
  { kind: "supplement-document", rootKind: "base" },
  {
    base: { type: BsiIdentifier as unknown as IdentifierStatic },
    supplement_number: { type: "string" },
    supplement_year: { type: "integer" },
    supplement_type: { type: "string", default: "No." },
    reverse_format: { type: "boolean", default: false },
    separator: { type: "string", default: ":" },
    // pubid#912 — the word BSI prints in place of "Supplement" for a
    // division-level document ("BS 2782 Introduction:1975", "BS 1000:Auxiliaries:1974",
    // "BS 5012 Division XVII:1923", "BS 4657:Test Chart 2"). The free-text
    // ordinal ("Auxiliaries I(e)-1", "Test Chart 2") rides `supplement_number`.
    supplement_word: { type: "string" },
  },
  (id: SuppDocLike) => {
    const baseStr = id.base?.toHuman() ?? "";
    // pubid#912 — the word-form division supplement. The ordinal, the
    // iteration bracket and the year are each optional, and the separator
    // is the printed ":" or " ".
    if (id.supplement_word !== undefined && id.supplement_word !== "") {
      let str = `${baseStr}${id.separator ?? ":"}${id.supplement_word}`;
      if (id.supplement_number !== undefined && id.supplement_number !== "") {
        str += ` ${id.supplement_number}`;
      }
      if (id.iteration !== undefined && id.iteration !== "") {
        str += ` [${id.iteration}]`;
      }
      if (id.supplement_year !== undefined) str += `:${id.supplement_year}`;
      return str;
    }
    if (id.reverse_format) {
      const no = id.supplement_type === "No." ? "No. " : "";
      return `Supplement ${no}${id.supplement_number} (${id.supplement_year}) to ${baseStr}`;
    }
    // pubid#912: the number-less Supplement face (BS 499-1:Supplement:1992)
    // prints no ordinal at all.
    const ordinal = id.supplement_number ?? "";
    const word = id.supplement_type === "No." ? "Supplement No." : "Supplement";
    const head = ordinal === "" ? word : `${word} ${ordinal}`;
    return `${baseStr}${id.separator ?? ":"}${head}:${id.supplement_year}`;
  },
);

interface AddendumDocLike extends BsiIdentifier {
  base: BsiIdentifier | undefined;
  addendum_number: string | undefined;
  addendum_year: number | undefined;
  addendum_type: string | undefined;
  separator: string | undefined;
}

export const AddendumDocumentClass = bsiClassWith(
  { kind: "addendum-document", rootKind: "base" },
  {
    base: { type: BsiIdentifier as unknown as IdentifierStatic },
    addendum_number: { type: "string" },
    addendum_year: { type: "integer" },
    addendum_type: { type: "string", default: "No." },
    separator: { type: "string", default: ":" },
  },
  (id: AddendumDocLike) => {
    const baseStr = id.base?.toHuman() ?? "";
    const baseHasYear = /:(\d{4})$/.test(baseStr);
    const sep = id.separator === ":"
      ? ":"
      : baseHasYear && !/\d{4}:/.test(baseStr)
        ? " "
        : id.separator ?? ":";
    const no = id.addendum_type === "" ? "" : ` ${id.addendum_type}`;
    // The gem's render_addendum_document joins single spaces: base,
    // separator, "Addendum", the " No." type word, one space, the
    // number, and the ":year" tail only when the year exists.
    return `${baseStr}${sep}Addendum${no} ${id.addendum_number}${
      id.addendum_year !== undefined ? `:${id.addendum_year}` : ""
    }`;
  },
);

interface BundledLike extends BsiIdentifier {
  identifiers: BsiIdentifier[];
  separators: string[] | undefined;
  common_year: PubidDate | undefined;
  bundle_type: string | undefined;
}

export const BundledIdentifierClass = bsiClassWith(
  { kind: "bundled-identifier", rootKind: "first" },
  {
    identifiers: { type: BsiIdentifier as unknown as IdentifierStatic, collection: true },
    separators: { type: "string", collection: true },
    common_year: { type: PubidDate },
    bundle_type: { type: "string" },
  },
  (id: BundledLike) => {
    if (id.identifiers === undefined || id.identifiers.length === 0) return "";
    if (id.bundle_type !== undefined) {
      const baseId = id.identifiers[0]!;
      // pubid#912: the word-form part expression joins with the word the
      // catalogue printed ("Parts 1 to 3", "Parts 1 & 2", "Parts 1 and 2"),
      // which the builder stores in `separators`; " and " is the default.
      const partsList = id.identifiers.slice(1)
        .map((idd, i) => {
          const token = (idd as unknown as { part?: string }).part ?? idd.toHuman();
          return i === 0 ? token : `${id.separators?.[i - 1] ?? " and "}${token}`;
        })
        .join("");
      let result = `${baseId.toHuman().replace(/:.*$/, "")}:${id.bundle_type} ${partsList}`;
      if (id.common_year?.present()) result += `:${id.common_year.render()}`;
      return result;
    }
    const parts: string[] = [];
    id.identifiers.forEach((idd, i) => {
      const self = idd as unknown as Record<string, unknown>;
      if (i === 0 || self["explicit_publisher"] === true) {
        parts.push(idd.toHuman());
      } else if (self["explicit_prefix"] === true) {
        let abbrev = "";
        const prefix = self["prefix"] as string | undefined;
        if (prefix !== undefined && prefix !== "") abbrev = prefix;
        if (idd.number !== undefined) {
          abbrev += abbrev === "" ? "" : " ";
          abbrev += idd.number;
        }
        if (idd.part !== undefined) abbrev += `-${idd.part}`;
        parts.push(abbrev);
      } else {
        let abbrev = idd.number ?? "";
        if (idd.part !== undefined) abbrev += `-${idd.part}`;
        parts.push(abbrev);
      }
      if (i < id.identifiers.length - 1) {
        parts.push(id.separators?.[i] ?? " and ");
      }
    });
    let result = parts.join("");
    if (id.common_year?.present() && !result.endsWith(`:${id.common_year.render()}`)) {
      result += `:${id.common_year.render()}`;
    }
    return result;
  },
);

interface SetLike extends BsiIdentifier {
  identifiers: BsiIdentifier[];
}

export const SetClass = bsiClassWith(
  { kind: "set", rootKind: "first" },
  {
    identifiers: { type: BsiIdentifier as unknown as IdentifierStatic, collection: true },
    separators: { type: "string", collection: true },
  },
  (id: SetLike) => (id.identifiers ?? []).map((i) => i.toHuman()).join(" + "),
);

interface ExpertCommentaryLike extends BsiIdentifier {
  base: BsiIdentifier | undefined;
  format: string | undefined;
  topic: string | undefined;
}

export const ExpertCommentaryClass = bsiClassWith(
  { kind: "expert-commentary", rootKind: "base" },
  {
    base: { type: BsiIdentifier as unknown as IdentifierStatic },
    format: { type: "string" },
    topic: { type: "string" },
  },
  (id: ExpertCommentaryLike) => {
    let baseStr = id.base?.toHuman() ?? "";
    baseStr = baseStr.replace(/ (Expert Commentary|ExComm(\s*\(.*\))?)$/, "");
    if (id.format === "full") return `${baseStr} Expert Commentary`;
    if (id.format === "abbr_with_topic") return `${baseStr} ExComm (${id.topic})`;
    return `${baseStr} ExComm`;
  },
);

interface VapLike extends BsiIdentifier {
  base: BsiIdentifier | undefined;
  format: string | undefined;
}

export const ValueAddedPublicationClass = (() => {
  const klass = bsiClassWith(
    { kind: "value-added-publication", rootKind: "base" },
    {
      base: { type: BsiIdentifier as unknown as IdentifierStatic },
      format: { type: "string" },
    },
    (id: VapLike) => {
      const baseStr = id.base?.toHuman() ?? "";
      if (id.format === "TC") return `${baseStr} - TC`;
      if (id.format === "PDF") return `${baseStr} PDF`;
      if (id.format === "BOOK") return `${baseStr} BOOK`;
      return baseStr;
    },
  );
  // #number/#year/#date delegate to base (value_added_publication.rb),
  // so the wrapper's wire carries them.
  (klass as unknown as { compactHash: unknown }).compactHash = (model: BaseIdentifier, hash: Record<string, unknown>) => {
    const base = (model as unknown as { base?: BsiIdentifier }).base;
    if (base === undefined) return;
    if (base.number !== undefined) hash["number"] = base.number;
    if (base.date?.present()) hash["year"] = base.date.render();
  };
  return klass;
})();

interface NaLike extends BsiIdentifier {
  base: BsiIdentifier | undefined;
  na_supplements: BsiIdentifier[];
}

export const NationalAnnexClass = bsiClassWith(
  { kind: "national-annex", typeCode: "na", rootKind: "base" },
  {
    na_supplements: { type: BsiIdentifier as unknown as IdentifierStatic, collection: true },
    base: { type: BsiIdentifier as unknown as IdentifierStatic },
  },
  (id: NaLike) => {
    let result = "NA";
    for (const supp of id.na_supplements ?? []) {
      const self = supp as unknown as Record<string, unknown>;
      if (supp instanceof Amendment) {
        result += `+A${self["number"]}:${self["year"]}`;
      } else if (supp instanceof Corrigendum) {
        result += `+C${self["number"]}:${self["year"]}`;
      }
    }
    result += " to ";
    result += id.base !== undefined ? id.base.toHuman() : renderSingleIdentifier(id);
    return result;
  },
);

interface AdoptedLike extends BsiIdentifier {
  base: BsiIdentifier | undefined;
  edition: string | undefined;
  translation_lang: string | undefined;
  translation_upper: string | undefined;
  translation_suffix_type: string | undefined;
  reaffirmation_year: string | undefined;
  expert_commentary: boolean | undefined;
  expert_commentary_topic: string | undefined;
}

function renderAdopted(id: AdoptedLike): string {
  const prefix = id.publisher !== undefined ? id.publisher.render() : "BS";
  let result = prefix;
  if (id.base !== undefined) result += ` ${id.base.toHuman()}`;
  if (id.edition !== undefined) result += ` ED${id.edition}`;
  if (id.reaffirmation_year !== undefined) result += ` (R${id.reaffirmation_year})`;
  if (id.translation_lang !== undefined) {
    result += id.translation_suffix_type === "version"
      ? ` (${id.translation_lang} version)`
      : id.translation_suffix_type === "Translation"
        ? ` (${id.translation_lang} Translation)`
        : ` (${id.translation_lang})`;
  } else if (id.translation_upper !== undefined) {
    result += id.translation_suffix_type === "Translation"
      ? ` (${id.translation_upper} Translation)`
      : ` (${id.translation_upper})`;
  }
  if (id.expert_commentary !== undefined && id.expert_commentary) {
    result += id.expert_commentary_topic !== undefined
      ? ` ExComm (${id.expert_commentary_topic})`
      : " ExComm";
  }
  return result;
}

const adoptedAttrs: AttributeTable = {
  base: { type: BsiIdentifier as unknown as IdentifierStatic },
  edition: { type: "string" },
  translation_lang: { type: "string" },
  translation_upper: { type: "string" },
  translation_suffix_type: { type: "string" },
  // `reaffirmation_year` is declared on the BSI base (pubid#912) so the
  // plain BS series carries the same "(Rnn)" marker; the wrapper inherits it.
  expert_commentary: { type: "boolean" },
  expert_commentary_topic: { type: "string" },
};

export const AdoptedEuropeanNormClass = bsiClassWith(
  { kind: "adopted-european-norm", rootKind: "base" }, adoptedAttrs, renderAdopted);
export const AdoptedInternationalStandardClass = bsiClassWith(
  { kind: "adopted-international-standard", rootKind: "base" }, adoptedAttrs, renderAdopted);

interface ConsolidatedLike extends BsiIdentifier {
  identifiers: BsiIdentifier[];
}

export const ConsolidatedIdentifierClass = bsiClassWith(
  { kind: "consolidated-identifier", rootKind: "first" },
  {
    // The document graph (pubid#806): the chain states `consolidates`
    // toward its first member, on the additive `relations` wire key —
    // equality ignores it, render never reads it. Declared BEFORE
    // `identifiers`, the order the wire serializes.
    relations: { type: Relation, collection: true, initializeEmpty: true, equalityIgnored: true },
    identifiers: { type: BsiIdentifier as unknown as IdentifierStatic, collection: true },
  },
  (id: ConsolidatedLike) => {
    const [baseId, ...supplements] = id.identifiers ?? [];
    if (baseId === undefined) return "";
    let result = baseId.toHuman()
      .replace(/ ExComm \(.*?\)$/, "")
      .replace(/ ExComm$/, "")
      .replace(/ - TC$/, "")
      .replace(/ PDF$/, "")
      .replace(/ \([A-Z][a-z]+\)$/, "");
    for (const supp of supplements) {
      if (supp instanceof Amendment) {
        if (supp.amd_suffix_form) {
          result += supp.number !== undefined && /^[A-Z]+$/.test(supp.number)
            ? ` AMD ${supp.number}`
            : ` AMD${supp.number ?? ""}`;
        } else {
          result += `${supp.separator ?? "+"}A${supp.number ?? ""}`;
          if (supp.year !== undefined) result += `:${supp.year}`;
        }
      } else if (supp instanceof Corrigendum) {
        result += `${supp.separator ?? "+"}C`;
        if (supp.number !== undefined) result += supp.number;
        if (supp.year !== undefined) result += `:${supp.year}`;
      } else {
        result += supp.toHuman();
      }
    }
    const baseSelf = baseId as unknown as Record<string, unknown>;
    if (baseSelf["expert_commentary"] !== undefined) {
      result += baseSelf["expert_commentary_topic"] !== undefined
        ? ` ExComm (${baseSelf["expert_commentary_topic"]})`
        : " ExComm";
    }
    if (baseSelf["tracked_changes"] !== undefined) result += " - TC";
    const tl = baseSelf["translation_lang"] as string | undefined;
    if (tl !== undefined) {
      const tsType = baseSelf["translation_suffix_type"] as string | undefined;
      result += tsType === "version"
        ? ` (${tl} version)`
        : tsType === "Translation"
          ? ` (${tl} Translation)`
          : ` (${tl})`;
    } else {
      const tu = baseSelf["translation_upper"] as string | undefined;
      if (tu !== undefined) {
        const tsType = baseSelf["translation_suffix_type"] as string | undefined;
        result += tsType === "Translation" ? ` (${tu} Translation)` : ` (${tu})`;
      }
    }
    const ry = baseSelf["reaffirmation_year"] as string | undefined;
    if (ry !== undefined) result += ` (R${ry})`;
    return result;
  },
);

// The gem serializes only the `type` block onto the consolidated
// wrapper (the members carry their own full typed-stage trio). This
// override is installed at load time, NOT inside the render closure: a
// fromHash -> toHash of a not-yet-rendered consolidated id must
// serialize identically (the pubid-scheme URN's canonical gate,
// pubid-ts#161, depends on it).
(ConsolidatedIdentifierClass as unknown as { compactHash: unknown }).compactHash =
  (model: BaseIdentifier, hash: Record<string, unknown>): void => {
    const ts = (model as unknown as { typedStage?: BsiTypedStage }).typedStage;
    if (ts === undefined || ts.code === "pubbs") return;
    hash["type"] = { name: ts.name, abbr: ts.abbr[0], type_code: ts.typeCode };
  };

// ConsolidatedIdentifier#to_urn override (renderer.rb class method):
// base URN plus per-supplement segments.
export function consolidatedUrn(id: ConsolidatedLike): string | undefined {
  const [base, ...supplements] = id.identifiers ?? [];
  if (base === undefined) return undefined;
  let urn = base.toUrn();
  if (urn === undefined) return undefined;
  for (const supp of supplements) {
    if (supp instanceof Amendment) {
      urn += `:amd:${supp.number ?? ""}`;
      if (supp.year !== undefined) urn += `:${supp.year}`;
    } else if (supp instanceof Corrigendum) {
      urn += `:cor:${supp.number ?? ""}`;
      if (supp.year !== undefined) urn += `:${supp.year}`;
    }
  }
  return urn;
}

