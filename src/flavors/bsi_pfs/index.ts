import { ParseFailed } from "../../grammar/engine.js";
import { PubidRuntime } from "../../parg/runtime.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { resolveType } from "../../model/identifier.js";
import { extendAttributes, keyValue, type FieldMapping } from "../../model/attribute.js";
import { PubidDate, Publisher } from "../../model/component.js";
import { Relation, CONSOLIDATES } from "../../model/relation.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";
import { grammarImplementation } from "../index.js";
import { TYPED_STAGES_REGISTRY, type BsiTypedStage } from "../bsi/model.js";

/**
 * The PFS-compiled bsi flavor (pubid/pubid#706 §4; the module-composition
 * proof flavor, ported here per pubid-ts#227) — one definition file, both
 * engines: the grammar runtime is the SAME baked artifact the Ruby flavor
 * runs (pubid-grammar artifacts/bsi_pfs.json, compiled from
 * definitions/bsi.pfs by the compiler with the bsi-absorption features),
 * loaded through the artifact runtime, so grammar changes land once and
 * this side cannot drift. The composition is the module library
 * (national.prefix + en.overlay over the iso/iec inners): the plain BS
 * face, the adoption wrappers with the uniform `base` slot (the adopted
 * string parses with the OWNING flavor — EN/CEN/CLC/HD/ENV/ES/CR/CWA
 * leads through the coded cen_cenelec implementation, ISO through iso,
 * IEC/CISPR through iec; an unknown lead or a rejected run is a
 * REJECTION, never a silently empty wrapper), the glued adopted edition
 * face lifted before the delegation, the typed trio
 * (PAS/PD/DD/TS designations: type/stage/typed_stage from the declared
 * registry rows, the ":stage.published" URN segment included), and the
 * marker-less consolidated bundle (each member amends THE bundle's base).
 * Nothing is hand-rolled serialization: the model is declared attributes
 * on the unified model, the trio rides the compactHash hook exactly as
 * the coded {@linkcode import("../bsi/model.js").BsiIdentifier} emits it,
 * and the render body is the definition's canonical template.
 *
 * THE LEDGER IS THE CONTRACT: the bsi corpus rows outside this
 * composition surface (603 of 1,644 — aerospace, committee documents,
 * supplements/explanatory supplements, national annexes, Expert
 * commentary, bundles, sets, value-added wrappers, detailed
 * specifications, methods, sections, DISC escalation prefix, plus the
 * declared shapes) stay REJECTED with a parse failure, never a wrong
 * class — fail-closed exactly as the gem's spec/pubid/bsi_pfs/parity_spec.rb
 * pins them. The #190 faces compose here too: the AddendumDocument
 * wrapper, the Flex designation face, the Index and TestMethod select
 * leaves, the AMD keyword suffix supplements, the reaffirmation marker
 * (on the wrapper for adoptions), the spaced adopted-chain folds and
 * CISPR TR / IWA leads, and the print/supplement-code and widened-part
 * BS faces. The parity gate (test/bsi-pfs-parity.test.ts) pins
 * byte-identity with the coded BSI flavor over the absorbed 1,040-row
 * inventory and the same rejection over every unabsorbed row.
 */

/** Ruby truthiness for a captured face: an absent capture is absent. */
function present(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

function strOf(value: unknown): string | undefined {
  if (!present(value)) return undefined;
  return String(value);
}

/** A raw capture leaf ({value, line, …}) yields its value; a bound scalar
 *  passes through (the run's internal captures bind only through the item
 *  row, so unbound ones arrive as raw leaves). */
function unwrap(capture: unknown): unknown {
  if (typeof capture === "object" && capture !== null && "value" in capture) {
    return (capture as Record<string, unknown>)["value"];
  }
  return capture;
}

/** The builder's present_string: a capture the grammar bound as an
 *  empty string stores as nil (to_hash drops the empty string, so
 *  from_hash would give nil and the two identifiers would not be ==). */
function presentString(value: unknown): string | undefined {
  const s = strOf(value);
  return s === undefined || s === "" ? undefined : s;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The deep terminal of the parent chain (the codec's root-first walk):
 *  a consolidated bundle roots at its first member, a wrapper at its
 *  base — and the nested coded identifiers carry their own parent
 *  columns (the CEN adoption wrapper holds the foreign document under
 *  `adopted`), so the walk follows both keys. */
function deepRoot(node: unknown, seen = 0): unknown {
  if (seen > 6 || !isRecord(node)) return node;
  const members = node["identifiers"];
  if (Array.isArray(members) && members.length > 0 && isRecord(members[0])) {
    return deepRoot(members[0], seen + 1);
  }
  for (const key of ["base", "adopted"]) {
    const next = node[key];
    if (isRecord(next)) return deepRoot(next, seen + 1);
  }
  return node;
}

/**
 * The compiled flavor's identifier base: the shared render machinery and
 * the FLAVOR-LOCAL type dispatch. The concrete classes carry the
 * scheme's canonical wire tags (pubid:bsi:…), which deliberately stay
 * OUT of the global type map — one scheme, one `_type`, one global
 * resolution (the coded class); {@linkcode fromHash} routes the tags
 * back here flavor-locally first (mirroring Ruby's flavor-base
 * polymorphic_type_map order), then falls through to the global registry
 * for the cross-flavor nested identifiers (the adopted CEN/ISO/IEC
 * document), exactly the TypeResolver order.
 */
export abstract class BsiPfsIdentifier extends BaseIdentifier {
  /** The wire tags the compiled classes answer, resolved flavor-locally. */
  static localTypeMap = new Map<string, new (attrs?: Record<string, unknown>) => BsiPfsIdentifier>();

  declare readonly publisher: Publisher | undefined;
  declare readonly number: string | undefined;
  declare readonly part: string | undefined;
  declare readonly date: PubidDate | undefined;
  declare readonly edition: string | undefined;
  declare readonly month: number | undefined;
  declare readonly supplement_code: string | undefined;
  declare readonly print_code_sep: string | undefined;
  declare readonly print_code: string | undefined;
  declare readonly reaffirmation_year: string | undefined;
  declare readonly separator: string | undefined;
  declare readonly addendum_type: string | undefined;
  declare readonly addendum_number: string | undefined;
  declare readonly addendum_year: number | undefined;
  declare readonly index_format: string | undefined;
  declare readonly issue_number: string | undefined;
  declare readonly test_series: string | undefined;
  declare readonly test_id: string | undefined;
  declare readonly type: string | undefined;
  declare readonly typedStage: BsiTypedStage | undefined;
  declare readonly base: BaseIdentifier | undefined;

  /** The alias's own from_hash: the scheme tags route HERE, the
   *  cross-flavor tags (a nested adopted document) fall through to the
   *  global registry, while nothing reaches the coded classes by way of
   *  the compiled alias (coexistence, not cutover). */
  static fromHash(hash: Record<string, unknown>): BaseIdentifier {
    const tag = typeof hash["_type"] === "string" ? hash["_type"] : undefined;
    const klass = tag !== undefined ? this.localTypeMap.get(tag) : undefined;
    if (klass === undefined && tag !== undefined) {
      const global = resolveType(tag);
      if (global !== undefined) return global.fromHash(hash);
    }
    const target = (klass ?? this) as unknown as IdentifierStatic & {
      applyMappings(data: Record<string, unknown>): Record<string, unknown>;
      inflateScalarComponents(data: Record<string, unknown>): Record<string, unknown>;
    };
    return new target(
      target.applyMappings(target.inflateScalarComponents(hash)),
    ) as unknown as BaseIdentifier;
  }

  /** The root-through walk the official URN and the identity reads use:
   *  the adoption wrapper carries no identity of its own, so its
   *  identity attributes read the ROOT document's. */
  root(): BsiPfsIdentifier {
    const terminal = deepRoot(this);
    return isRecord(terminal) && terminal instanceof BsiPfsIdentifier
      ? (terminal as BsiPfsIdentifier)
      : this;
  }

  /** An identity attribute of this identifier, or of the document it
   *  wraps (the declared root-through): #root is +self+ for a
   *  non-wrapper, so an ordinary identifier reads its own value and
   *  nothing changes. */
  identity(attr: string): unknown {
    const own = (this as unknown as Record<string, unknown>)[attr];
    if (own !== undefined && own !== null) return own;
    const root = deepRoot(this);
    return root === this ? undefined : (root as Record<string, unknown>)[attr];
  }

  /** The definition's canonical face (mirrors the generated
   *  Renderer#render_fields): the Flex face, the addendum wrapper over its
   *  base, the index / test-method select leaves, the adopted face
   *  `<publisher> <adopted>[ ED<n>]`, or the plain
   *  `<publisher> <number>[-<part>][/<supplement_code>][<print code>][:<year>]`,
   *  then the supplement run (the standalone slash chain / the consolidated
   *  plus run, the AMD keyword suffix face), then the reaffirmation marker
   *  ` (Rnn)`. */
  render(): string {
    let root: BsiPfsIdentifier = this;
    let run = "";
    let members: BsiPfsIdentifier[] | undefined;
    if (root instanceof BsiPfsConsolidatedIdentifier) {
      const [base, ...consolidated] = root.identifiers;
      members = consolidated;
      root = base ?? root;
    }
    while (root instanceof BsiPfsSupplement) {
      run = `/${root.supplementNotation()}${run}`;
      root = root.base ?? root;
    }
    if (members !== undefined) {
      for (const member of members) {
        if (member instanceof BsiPfsAmendment && member.amd_suffix_form === true) {
          const number = member.number ?? "";
          run += ` AMD${/^\d+$/.test(number) ? "" : " "}${number}`;
        } else {
          run += `+${(member as BsiPfsSupplement).supplementNotation()}`;
        }
      }
    }
    let wrapped: BsiPfsAddendumDocument | undefined;
    if (root instanceof BsiPfsAddendumDocument && root.base !== undefined) {
      wrapped = root;
      root = root.base as BsiPfsIdentifier;
    }
    const designationFace =
      root.type ?? (root.constructor as unknown as { TYPE_SHORT?: string }).TYPE_SHORT;
    const publisher =
      designationFace !== undefined && DESIGNATION_FACES.has(designationFace)
        ? designationFace
        : root.publisher !== undefined
          ? root.publisher.body
          : undefined;
    const adopted = adoptedView(root);
    const year = root.date?.year;
    const month = root.month !== undefined ? pad2(root.month) : undefined;
    const separator = wrapped !== undefined ? wrapped.separator : undefined;
    const addendumNumber = wrapped !== undefined ? wrapped.addendum_number : undefined;
    const addendumYear = wrapped !== undefined ? wrapped.addendum_year : undefined;
    const addendumType = wrapped !== undefined ? wrapped.addendum_type : undefined;
    const indexFormat =
      root.index_format !== undefined
        ? INDEX_FORMAT_FACE[root.index_format] ?? root.index_format
        : undefined;
    let head = "";
    if (publisher !== undefined && present(root.number) && present(root.edition)) {
      head = `${publisher} ${root.number} v${root.edition}`;
      if (present(year)) {
        head += `:${year}${month !== undefined ? `-${month}` : ""}`;
      }
    } else if (
      publisher !== undefined &&
      present(root.number) &&
      present(separator) &&
      present(addendumNumber) &&
      present(addendumYear)
    ) {
      head =
        `${publisher} ${root.number}` +
        `${present(root.part) ? `-${root.part}` : ""}` +
        `${present(year) ? `:${year}` : ""}` +
        `${separator}Addendum` +
        `${present(addendumType) ? ` ${addendumType}` : ""}` +
        ` ${addendumNumber}:${addendumYear}`;
    } else if (
      publisher !== undefined &&
      present(root.number) &&
      present(indexFormat) &&
      present(year)
    ) {
      head =
        `${publisher} ${root.number}${indexFormat}Index` +
        `${present(root.issue_number) ? ` Issue ${root.issue_number}` : ""}` +
        `:${year}`;
    } else if (
      publisher !== undefined &&
      present(root.number) &&
      present(root.test_series) &&
      present(root.test_id) &&
      present(year)
    ) {
      head = `${publisher} ${root.number}:${root.test_series}:${root.test_id}:${year}`;
    } else if (publisher !== undefined && adopted !== undefined) {
      head = `${publisher} ${adopted}`;
    } else if (publisher !== undefined && present(root.number)) {
      head = `${publisher} ${root.number}`;
      if (present(root.part)) head += `-${root.part}`;
      if (present(root.supplement_code)) head += `/${root.supplement_code}`;
      if (present(root.print_code_sep) && present(root.print_code)) {
        head += `${root.print_code_sep}${root.print_code}`;
      }
      if (present(year)) head += `:${year}`;
    }
    let result = head + run;
    if (present(root.reaffirmation_year)) {
      result += ` (R${root.reaffirmation_year})`;
    }
    return result;
  }
}

/** The adoption face: the adopted document, with the wrapper's own
 *  edition face after it (the declared glued ED form — the hook lifts
 *  the ordinal onto the wrapper). */
function adoptedView(root: BsiPfsIdentifier): string | undefined {
  const adopted = (root as unknown as Record<string, unknown>)["base"];
  if (!(adopted instanceof BaseIdentifier)) return undefined;
  const edition = (root as unknown as Record<string, unknown>)["edition"];
  const adoptedStr = adopted.toString();
  return present(edition) ? `${adoptedStr} ED${edition}` : adoptedStr;
}

/** The designation faces (the typed trio and the face-only designations):
 *  the token that selected the class prints where the face names the
 *  publisher (the BSI Flex type's own short included). */
const DESIGNATION_FACES = new Set(["PAS", "PD", "DD", "TS", "AMD", "BSI Flex"]);

/** Two-digit padding for the Flex month (stored as the Integer, printed
 *  and URN-encoded two digits wide). */
function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** The declared `map:`/`render:` pair of index_format: the grammar's
 *  separator capture stores the coded spelling facet, rendered back. */
const INDEX_FORMAT_MAP: Record<string, string> = { ":": "colon", " ": "space" };
const INDEX_FORMAT_FACE: Record<string, string> = { colon: ":", space: " " };

/** The typed trio the designation rows carry (the wire keys the coded
 *  flavor serializes): type {name, abbr, type_code}, stage {name,
 *  stage_code, harmonized_stages, abbr}, typed_stage {name, code,
 *  type_code, stage_code, abbr, harmonized_stages} — the same nested
 *  blocks the coded {@linkcode BsiIdentifier} compactHash emits. */
function emitTypedTrio(model: BsiPfsIdentifier, hash: Record<string, unknown>): void {
  const ts = model.typedStage;
  if (ts === undefined) return;
  hash["type"] = { name: ts.name, abbr: ts.abbr[0], type_code: ts.typeCode };
  hash["stage"] = {
    name: ts.name,
    stage_code: ts.stageCode,
    harmonized_stages: ts.harmonizedStages,
    abbr: ts.abbr[0],
  };
  hash["typed_stage"] = {
    name: ts.name,
    code: ts.code,
    type_code: ts.typeCode,
    stage_code: ts.stageCode,
    abbr: ts.abbr,
    harmonized_stages: ts.harmonizedStages,
  };
}

/**
 * The official URN: urn:bsi[:<publisher>][:<number>][:‑<part>][:-<subpart>]
 * [:<year>][:v<edition>][:<type abbr unless BS>][:stage.<code>]. A
 * wrapper reads through to its subject for the identity columns (the
 * publisher and the edition stay the wrapper's own), a supplement
 * wrapper prepends its declared chain (:amd:/:cor:), and the
 * marker-less bundle appends each member's chain directly (the
 * coded-BSI shape).
 */
class BsiPfsUrnGenerator extends BaseUrnGenerator<BsiPfsIdentifier> {
  generate(): string {
    let id: BsiPfsIdentifier = this.identifier;
    const wrapper: string[] = [];
    let members: BsiPfsIdentifier[] | undefined;
    if (id instanceof BsiPfsConsolidatedIdentifier) {
      const [base, ...consolidated] = id.identifiers;
      members = consolidated;
      id = base ?? id;
    }
    while (id instanceof BsiPfsSupplement) {
      wrapper.unshift(...wrapperSegments(id));
      id = id.base as BsiPfsIdentifier ?? id;
    }
    // The declared wrapper reads through to its base document (the
    // official URN is the base's own).
    if (id instanceof BsiPfsAddendumDocument && id.base !== undefined) {
      id = id.base as BsiPfsIdentifier;
    }
    const parts = ["urn", "bsi", ...officialSegments(id), ...wrapper];
    if (members !== undefined) {
      for (const member of members) {
        parts.push(...wrapperSegments(member as BsiPfsSupplement));
      }
    }
    return parts.join(":");
  }
}

/** The fused official segments: the wrapper's own publisher, the
 *  root-through identity columns, the wrapper's own glued edition face,
 *  the designation type abbr (the BS token never fires), and the typed
 *  trio's own stage segment (it fires for published rows too — the
 *  coded generator's own comparison: a stage_code String is never the
 *  :published Symbol, so a set typed stage always segments). */
function officialSegments(id: BsiPfsIdentifier): string[] {
  const segments: string[] = [];
  if (id.publisher !== undefined) segments.push(id.publisher.render("urn")!);
  const number = id.identity("number");
  if (present(number)) segments.push(String(number));
  const part = id.identity("part");
  if (present(part)) segments.push(`-${part}`);
  const subpart = id.identity("subpart");
  if (present(subpart)) segments.push(`-${subpart}`);
  const year = (id.identity("date") as PubidDate | undefined)?.year;
  if (present(year)) segments.push(String(year));
  if (id.month !== undefined) segments.push(pad2(id.month));
  if (present(id.edition)) segments.push(`v${id.edition}`);
  if (id.type !== undefined && id.type !== "BS") {
    segments.push(id.type.toLowerCase());
  }
  const code = id.typedStage?.stageCode;
  if (code !== undefined) segments.push(`stage.${code}`);
  return segments;
}

/** One wrapper's declared URN chain: the kind word, then the wrapper's
 *  columns (the ordinal, the year). */
function wrapperSegments(id: BsiPfsSupplement): string[] {
  let segments: unknown[];
  if (id instanceof BsiPfsAmendment) {
    segments = ["amd", id.number, id.year];
  } else if (id instanceof BsiPfsCorrigendum) {
    segments = ["cor", id.number, id.year];
  } else {
    segments = [];
  }
  return segments.map((s) => String(s ?? "")).filter((s) => s !== "");
}

// --- the compiled class family -------------------------------------------------

interface DocumentSpec {
  /** The scheme-canonical wire tag (declared in the definition). */
  tag: string;
  /** The adoption wrappers (AEN, AIS) carry the nested foreign document
   *  under the uniform `base` slot and the glued edition face. */
  adopted?: boolean;
  /** The class type's own short (the renderer's fallback when the
   *  identifier carries no type component — "BSI Flex" for the Flex
   *  face, "BS" for the Index/TestMethod faces). */
  typeShort?: string;
}

/** A declared document family: the columns the compiled builder casts,
 *  the class defaults, and the whitelist that keeps the wire flat (the
 *  `type`/`typedStage` slots never serialize raw — the trio rides the
 *  compactHash hook, exactly the coded flavor's wire). The scalar
 *  columns mirror the generated Identifier base's attribute table
 *  (print/supplement code, reaffirmation, the addendum wrapper columns,
 *  the index/test-method select columns). */
function documentClass(spec: DocumentSpec): (new (attrs?: Record<string, unknown>) => BsiPfsIdentifier) & IdentifierStatic {
  abstract class BsiPfsDocument extends BsiPfsIdentifier {
    static get polymorphicName(): string {
      return spec.tag;
    }
    static TYPE_SHORT: string | undefined = spec.typeShort;
    static get attributes() {
      return extendAttributes(BaseIdentifier, {
        publisher: { type: Publisher, default: new Publisher({ body: "BS" }) },
        number: { type: "string" },
        part: { type: "string" },
        date: { type: PubidDate },
        edition: { type: "string" },
        month: { type: "integer" },
        supplement_code: { type: "string" },
        print_code_sep: { type: "string" },
        print_code: { type: "string" },
        reaffirmation_year: { type: "string" },
        separator: { type: "string", default: ":" },
        addendum_type: { type: "string", equalityIgnored: true },
        addendum_number: { type: "string" },
        addendum_year: { type: "integer" },
        index_format: { type: "string" },
        issue_number: { type: "string" },
        test_series: { type: "string" },
        test_id: { type: "string" },
        ...(spec.adopted
          ? {
              // The nested foreign document: a complete cross-flavor
              // instance passes through untouched; a wire hash rebuilds
              // through the alias's TypeResolver order (flavor map,
              // then the global registry).
              base: { type: BsiPfsIdentifier as unknown as IdentifierStatic },
            }
          : {}),
        type: { type: "string" },
        typedStage: { type: "string" },
      });
    }
    static get mappings(): FieldMapping[] {
      return keyValue(
        { wire: "publisher", to: "publisher" },
        { wire: "number", to: "number" },
        { wire: "part", to: "part" },
        { wire: "date", to: "date" },
        { wire: "edition", to: "edition" },
        { wire: "month", to: "month" },
        { wire: "supplement_code", to: "supplement_code" },
        { wire: "print_code_sep", to: "print_code_sep" },
        { wire: "print_code", to: "print_code" },
        { wire: "reaffirmation_year", to: "reaffirmation_year" },
        { wire: "separator", to: "separator" },
        { wire: "addendum_type", to: "addendum_type" },
        { wire: "addendum_number", to: "addendum_number" },
        { wire: "addendum_year", to: "addendum_year" },
        { wire: "index_format", to: "index_format" },
        { wire: "issue_number", to: "issue_number" },
        { wire: "test_series", to: "test_series" },
        { wire: "test_id", to: "test_id" },
        ...(spec.adopted ? [{ wire: "base", to: "base" } as FieldMapping] : []),
        {
          // The typed trio's wire keys ride compactHash (the coded
          // flavor's hook); from the wire they rebuild the registry row.
          wire: "typed_stage",
          to: "typedStage",
          fromWire: (h) => {
            const trio = h["typed_stage"];
            if (trio === undefined || trio === null || typeof trio !== "object") return undefined;
            const code = (trio as Record<string, unknown>)["code"];
            return TYPED_STAGES_REGISTRY.find((t) => t.code === code);
          },
          toWire: () => undefined,
        },
        {
          wire: "type",
          to: "type",
          fromWire: (h) => {
            const trio = h["type"];
            if (trio === undefined || trio === null || typeof trio !== "object") return undefined;
            const typeCode = (trio as Record<string, unknown>)["type_code"];
            return TYPED_STAGES_REGISTRY.find((t) => t.typeCode === typeCode)?.abbr[0];
          },
          toWire: () => undefined,
        },
      );
    }
    static compactHash = (model: BaseIdentifier, hash: Record<string, unknown>): void => {
      emitTypedTrio(model as BsiPfsIdentifier, hash);
    };
    static urnGenerator = BsiPfsUrnGenerator;

    constructor(attrs: Record<string, unknown> = {}) {
      super(attrs);
      const self = this as unknown as Record<string, unknown>;
      if (self["publisher"] === undefined) self["publisher"] = new Publisher({ body: "BS" });
    }
  }
  return BsiPfsDocument as unknown as (new (
    attrs?: Record<string, unknown>,
  ) => BsiPfsIdentifier) & IdentifierStatic;
}

/** The default class (the token-free face) and the four designation
 *  tokens' classes (feature 1): the token selects the class, the
 *  designation IS the publisher, and the class default publisher is BS
 *  for every family. */
export const BsiPfsBritishStandard = documentClass({ tag: "pubid:bsi:british-standard" });
export const BsiPfsPubliclyAvailableSpecification = documentClass({
  tag: "pubid:bsi:publicly-available-specification",
});
export const BsiPfsPublishedDocument = documentClass({ tag: "pubid:bsi:published-document" });
export const BsiPfsDraftDocument = documentClass({ tag: "pubid:bsi:draft-document" });
export const BsiPfsTechnicalSpecification = documentClass({ tag: "pubid:bsi:technical-specification" });
export const BsiPfsFlex = documentClass({ tag: "pubid:bsi:flex", typeShort: "BSI Flex" });
export const BsiPfsIndex = documentClass({ tag: "pubid:bsi:index", typeShort: "BS" });
export const BsiPfsTestMethod = documentClass({ tag: "pubid:bsi:test-method", typeShort: "BS" });
export const BsiPfsAdoptedEuropeanNorm = documentClass({
  tag: "pubid:bsi:adopted-european-norm",
  adopted: true,
});
export const BsiPfsAdoptedInternationalStandard = documentClass({
  tag: "pubid:bsi:adopted-international-standard",
  adopted: true,
});

/** The declared `wrapper:` face (the AddendumDocument): the base leaf
 *  built from the same captures under the uniform `base` slot, the
 *  addendum ordinal/year/type and separator on the wrapper. The "No."
 *  word is a render-only facet (the class hook drops it from the
 *  wire), the separator defaults to ":" and drops with the default. */
export class BsiPfsAddendumDocument extends BsiPfsIdentifier {
  static get polymorphicName(): string {
    return "pubid:bsi:addendum-document";
  }
  static TYPE_SHORT = "Addendum";
  static get attributes() {
    return extendAttributes(BaseIdentifier, {
      publisher: { type: Publisher, default: new Publisher({ body: "BS" }) },
      base: { type: BsiPfsIdentifier as unknown as IdentifierStatic },
      addendum_number: { type: "string" },
      addendum_year: { type: "integer" },
      addendum_type: { type: "string", equalityIgnored: true },
      separator: { type: "string", default: ":" },
    });
  }
  static get mappings(): FieldMapping[] {
    return keyValue(
      { wire: "publisher", to: "publisher" },
      { wire: "base", to: "base" },
      { wire: "addendum_number", to: "addendum_number" },
      { wire: "addendum_year", to: "addendum_year" },
      { wire: "addendum_type", to: "addendum_type" },
      { wire: "separator", to: "separator" },
    );
  }
  /** The declared render-only facet: the wire never carries addendum_type. */
  static compactHash = (_model: BaseIdentifier, hash: Record<string, unknown>): void => {
    delete hash["addendum_type"];
  };
  static urnGenerator = BsiPfsUrnGenerator;

  declare readonly base: BsiPfsIdentifier | undefined;

  constructor(attrs: Record<string, unknown> = {}) {
    super(attrs);
    const self = this as unknown as Record<string, unknown>;
    if (self["publisher"] === undefined) self["publisher"] = new Publisher({ body: "BS" });
  }

  /** The wrapper carries no identity of its own: the base document's. */
  root(): BsiPfsIdentifier {
    return this.base !== undefined ? this.base.root() : this;
  }
}

/** The face-only standalone-AMD designation (issue #151's tier-B
 *  family): the head token selects the class and prints the face, and
 *  NOTHING serializes beyond _type — the coded StandaloneAmendment is
 *  exactly {_type, number[, part][, year]} (no publisher, no
 *  type/stage/typed_stage; the organization default keeps its slot so
 *  the canonical hash drops it). The designation face reads the class's
 *  own short (the renderer's `type&.abbr || class.type[:short]` — a
 *  face-only type carries no serialized type), and the official URN's
 *  publisher segment prints the fallback ("bs") because the column
 *  never left its default. */
export class BsiPfsStandaloneAmendment extends BsiPfsIdentifier {
  static get polymorphicName(): string {
    return "pubid:bsi:standalone-amendment";
  }
  /** The face-only designation's own short (the renderer's fallback). */
  static TYPE_SHORT = "AMD";
  static get attributes() {
    return extendAttributes(BaseIdentifier, {
      publisher: { type: Publisher, default: new Publisher({ body: "BS" }) },
      number: { type: "string" },
      part: { type: "string" },
      date: { type: PubidDate },
    });
  }
  static get mappings(): FieldMapping[] {
    return keyValue(
      { wire: "publisher", to: "publisher" },
      { wire: "number", to: "number" },
      { wire: "part", to: "part" },
      { wire: "date", to: "date" },
    );
  }
  static urnGenerator = BsiPfsUrnGenerator;

  constructor(attrs: Record<string, unknown> = {}) {
    super(attrs);
    const self = this as unknown as Record<string, unknown>;
    if (self["publisher"] === undefined) self["publisher"] = new Publisher({ body: "BS" });
  }
}

/** The supplement wrapper base: the wrapper owns its ordinal and the
 *  base identifier; every rendered face reads through. */
abstract class BsiPfsSupplement extends BsiPfsIdentifier {
  static get attributes() {
    return extendAttributes(BaseIdentifier, {
      base: { type: BsiPfsIdentifier as unknown as IdentifierStatic },
      number: { type: "string" },
      year: { type: "string" },
    });
  }
  static get mappings(): FieldMapping[] {
    return keyValue(
      { wire: "base", to: "base" },
      { wire: "number", to: "number" },
      { wire: "year", to: "year" },
    );
  }
  static urnGenerator = BsiPfsUrnGenerator;

  declare readonly base: BsiPfsIdentifier | undefined;
  declare readonly year: string | undefined;

  /** The printed notation: the kind face, the ordinal (absent for an
   *  unnumbered corrigendum) and the declared date tail. The bare
   *  notation; the render's walkers add the standalone slash and the
   *  consolidated plus themselves. */
  supplementNotation(): string {
    return (
      (this.constructor as unknown as { FACE: string }).FACE +
      (this.number ?? "") +
      (present(this.year) ? `:${this.year}` : "")
    );
  }
}

export class BsiPfsAmendment extends BsiPfsSupplement {
  /** The kind face "A" is the run's dispatch token and the notation
   *  face. */
  static get polymorphicName(): string {
    return "pubid:bsi:amendment";
  }
  static FACE = "A";
  static get attributes() {
    return extendAttributes(BsiPfsSupplement, {
      // The keyword suffix face's flag: true when the item came from the
      // " AMD" spelling (renders " AMD2" / " AMD AA", never "+A").
      amd_suffix_form: { type: "boolean", default: false },
    });
  }
  static get mappings(): FieldMapping[] {
    return keyValue(
      { wire: "base", to: "base" },
      { wire: "number", to: "number" },
      { wire: "year", to: "year" },
      { wire: "amd_suffix_form", to: "amd_suffix_form" },
    );
  }
  declare readonly amd_suffix_form: boolean | undefined;
}
export class BsiPfsCorrigendum extends BsiPfsSupplement {
  /** The kind face "C" is the run's dispatch token and the notation
   *  face. */
  static get polymorphicName(): string {
    return "pubid:bsi:corrigendum";
  }
  static FACE = "C";
}

/** The consolidated (plus-run) bundle: the base document is the first
 *  member; each member amends it, so the members carry it as their base
 *  (the coded builder's shape). The wrapper reads the base document's
 *  identity and drops the member suffixes. */
export class BsiPfsConsolidatedIdentifier extends BsiPfsIdentifier {
  static get polymorphicName(): string {
    return "pubid:bsi:consolidated-identifier";
  }
  static get attributes() {
    return extendAttributes(BaseIdentifier, {
      // The document graph (pubid#806): the chain states `consolidates`
      // toward its first member, on the additive `relations` wire key —
      // equality ignores it, render never reads it. Declared BEFORE
      // `identifiers`, the order the wire serializes (the coded engine's
      // shape — the parity fixture carries it on both engines).
      relations: { type: Relation, collection: true, initializeEmpty: true, equalityIgnored: true },
      identifiers: {
        type: BsiPfsIdentifier as unknown as IdentifierStatic,
        collection: true,
      },
    });
  }
  static get mappings(): FieldMapping[] {
    return keyValue(
      { wire: "relations", to: "relations" },
      { wire: "identifiers", to: "identifiers" },
    );
  }
  /** The declared marker-less bundle (the coded-BSI compact-hash rule):
   *  the delegated publisher leaves the wrapper's own wire entry, and
   *  the wrapper reads the base document's designation — the first
   *  member's typed trio supplies the bundle-level type block (the
   *  stage/typed_stage blocks stay the members'). */
  static compactHash = (model: BaseIdentifier, hash: Record<string, unknown>): void => {
    delete hash["publisher"];
    const first = (model as BsiPfsConsolidatedIdentifier).identifiers?.[0];
    const ts = first?.typedStage;
    if (ts !== undefined) {
      hash["type"] = { name: ts.name, abbr: ts.abbr[0], type_code: ts.typeCode };
    }
  };
  static urnGenerator = BsiPfsUrnGenerator;

  declare readonly identifiers: BsiPfsIdentifier[];

  /** Components::Relation::ConsolidatedEdge: the chain `BASE+A1+A2`
   *  folds its amendments into the first member, so the bundle
   *  consolidates that document — the coded engine's derivation, on the
   *  PFS mirror class too. */
  protected deriveRelations(): Relation[] {
    const member = this.identifiers[0];
    return member === undefined ? [] : [new Relation({ type: CONSOLIDATES, targets: [member] })];
  }

  /** The origin document: members live in `identifiers`, so the walk
   *  starts at the first member. */
  root(): BsiPfsIdentifier {
    const first = this.identifiers[0];
    return first !== undefined ? first.root() : this;
  }
}

for (const klass of [
  BsiPfsBritishStandard,
  BsiPfsPubliclyAvailableSpecification,
  BsiPfsPublishedDocument,
  BsiPfsDraftDocument,
  BsiPfsTechnicalSpecification,
  BsiPfsFlex,
  BsiPfsIndex,
  BsiPfsTestMethod,
  BsiPfsAddendumDocument,
  BsiPfsStandaloneAmendment,
  BsiPfsAdoptedEuropeanNorm,
  BsiPfsAdoptedInternationalStandard,
  BsiPfsAmendment,
  BsiPfsCorrigendum,
  BsiPfsConsolidatedIdentifier,
]) {
  BsiPfsIdentifier.localTypeMap.set(klass.polymorphicName, klass);
}

// --- the builder (the generated builder's shape) -------------------------------

/** The designation registry rows by their token (the builder's
 *  DESIGNATION_STAGES): the token that selected the class is the
 *  designation face, not a publisher — the identifier carries the
 *  stage entry's type/typed stage (the coded builder's cast). */
const DESIGNATION_STAGES = new Map<string, BsiTypedStage>(
  (
    [
      ["PAS", "pas"],
      ["PD", "pd"],
      ["DD", "dd"],
      ["TS", "ts"],
    ] as const
  )
    .map(([token, typeCode]) => [token, TYPED_STAGES_REGISTRY.find((t) => t.typeCode === typeCode)!] as const)
    .filter(([, row]) => row !== undefined),
);

/** The type each declared token selects (feature 1); the token-free
 *  type is the default class. The face-only standalone-AMD head (issue
 *  #151's tier-B family) selects its class the same way — a HEAD token,
 *  a different position from the supplement-operator spellings — and
 *  the BSI Flex head is the designation face type. */
const TYPE_TOKENS: Record<string, new (attrs?: Record<string, unknown>) => BsiPfsIdentifier> = {
  PAS: BsiPfsPubliclyAvailableSpecification,
  PD: BsiPfsPublishedDocument,
  DD: BsiPfsDraftDocument,
  TS: BsiPfsTechnicalSpecification,
  AMD: BsiPfsStandaloneAmendment,
  Flex: BsiPfsFlex,
};

/** The designation tokens (trio and face-only, plus the Flex head): the
 *  token that selected the class never lands on the publisher column —
 *  the column keeps the organization default. */
const DESIGNATION_TOKENS = new Set<string>([...DESIGNATION_STAGES.keys(), "AMD", "Flex"]);

/** The columns, as the compiled builder's cast writes them: the date
 *  carries the captured year, a designation token selects the class and
 *  carries the trio row but is not a publisher — and the face-only
 *  standalone head is not a publisher either (the organization default
 *  keeps its slot, exactly the coded column). */
function assignAttributes(flat: Record<string, unknown>): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  const year = strOf(unwrap(flat["year"]));
  if (year !== undefined) attrs["date"] = new PubidDate({ year });
  const number = strOf(unwrap(flat["number"]));
  if (number !== undefined) attrs["number"] = number;
  const part = strOf(unwrap(flat["part"]));
  if (part !== undefined) attrs["part"] = part;
  const publisher = strOf(unwrap(flat["publisher"]));
  if (publisher !== undefined && !DESIGNATION_TOKENS.has(publisher)) {
    attrs["publisher"] = new Publisher({ body: publisher });
  }
  const row = publisher !== undefined ? DESIGNATION_STAGES.get(publisher) : undefined;
  if (row !== undefined) {
    attrs["typedStage"] = row;
    attrs["type"] = row.abbr[0];
  }
  const edition = presentString(unwrap(flat["edition"]));
  if (edition !== undefined) attrs["edition"] = edition;
  if (present(flat["month"])) {
    const month = Number(strOf(unwrap(flat["month"])));
    if (Number.isSafeInteger(month)) attrs["month"] = month;
  }
  const supplementCode = presentString(unwrap(flat["supplement_code"]));
  if (supplementCode !== undefined) attrs["supplement_code"] = supplementCode;
  const printCodeSep = presentString(unwrap(flat["print_code_sep"]));
  if (printCodeSep !== undefined) attrs["print_code_sep"] = printCodeSep;
  const printCode = presentString(unwrap(flat["print_code"]));
  if (printCode !== undefined) attrs["print_code"] = printCode;
  const reaffirmation = presentString(unwrap(flat["reaffirmation_year"]));
  if (reaffirmation !== undefined) attrs["reaffirmation_year"] = reaffirmation;
  if (present(flat["index_format"])) {
    const raw = strOf(unwrap(flat["index_format"])) ?? "";
    const mapped = INDEX_FORMAT_MAP[raw];
    if (mapped === undefined) {
      throw new ParseFailed(`bsi_pfs: off-table index_format ${JSON.stringify(raw)}`, 0);
    }
    attrs["index_format"] = mapped;
  }
  const issueNumber = presentString(unwrap(flat["issue_number"]));
  if (issueNumber !== undefined) attrs["issue_number"] = issueNumber;
  const testSeries = presentString(unwrap(flat["test_series"]));
  if (testSeries !== undefined) attrs["test_series"] = testSeries;
  const testId = presentString(unwrap(flat["test_id"]));
  if (testId !== undefined) attrs["test_id"] = testId;
  return attrs;
}

/** The class each reference selects: the `select:` leaves first (a class
 *  picked by the presence of its capture — Index by index_format,
 *  TestMethod by test_id), then the publisher-position token (the
 *  designation faces), else the token-free default class. The bsi
 *  grammar declares no guide/type position. */
function locateIdentifierKlass(flat: Record<string, unknown>): new (attrs?: Record<string, unknown>) => BsiPfsIdentifier {
  if (present(flat["index_format"])) return BsiPfsIndex;
  if (present(flat["test_id"])) return BsiPfsTestMethod;
  const publisher = strOf(unwrap(flat["publisher"]));
  const selected = publisher !== undefined ? TYPE_TOKENS[publisher] : undefined;
  return selected ?? BsiPfsBritishStandard;
}

/** The spaced adopted chain spellings folded before the lead split
 *  ("BS ISO IEC 80079-34:2020", "BS EN IEC IEEE 60534-1:2016"): the
 *  owning flavor reads the slashed chain. Longest first, so a
 *  three-member chain folds before its two-member prefix does. */
const CHAIN_FOLDS: readonly (readonly [string, string])[] = [
  ["ISO IEC IEEE", "ISO/IEC/IEEE"],
  ["ISO/IEC IEEE", "ISO/IEC/IEEE"],
  ["EN IEC IEEE", "EN IEC/IEEE"],
  ["ISO IEC", "ISO/IEC"],
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The en.overlay routing: the lead token names the owning flavor — EN,
 *  CEN, CLC, HD, ENV, ES, CR and CWA leads through the coded cen_cenelec
 *  implementation (the cen inner), ISO and IWA through iso (iso.inner),
 *  IEC and CISPR (including "CISPR TR") through iec (iec.inner). An
 *  unknown lead is a rejection citing the run; a run the owning flavor
 *  rejects propagates THAT flavor's parse failure (the honest
 *  attribution). */
function parseAdopted(adoptedStr: string): BaseIdentifier {
  let run = adoptedStr;
  const cenPrefix = [...CEN_LEADS].join("|");
  for (const [spaced, slashed] of CHAIN_FOLDS) {
    const pattern = new RegExp(`^((?:${cenPrefix}) )?${escapeRegExp(spaced)}`);
    run = run.replace(pattern, (_match, prefix: string | undefined) => `${prefix ?? ""}${slashed}`);
  }
  const lead = run.split(/\s|\//, 2)[0] ?? "";
  const flavor = CEN_LEADS.has(lead)
    ? "cen_cenelec"
    : ISO_LEADS.has(lead)
      ? "iso"
      : IEC_LEADS.has(lead)
        ? "iec"
        : undefined;
  if (flavor === undefined) {
    throw new ParseFailed(
      `bsi_pfs: no owning flavor parses the run ${JSON.stringify(run)}`,
      0,
    );
  }
  const impl = grammarImplementation(flavor);
  if (impl === undefined) {
    throw new ParseFailed(`bsi_pfs: the ${flavor} implementation is unavailable`, 0);
  }
  return impl.parse(run) as unknown as BaseIdentifier;
}

const CEN_LEADS = new Set(["EN", "CEN", "CLC", "HD", "ENV", "ES", "CR", "CWA"]);
const ISO_LEADS = new Set(["ISO", "IWA"]);
const IEC_LEADS = new Set(["IEC", "CISPR"]);
const ADOPTED_EDITION_FACE = "ED";

/** The declared glued edition face, lifted from the run's tail ("BS HD
 *  IEC 60364-8-81 ED1" — the ordinal glues to the face, there is no
 *  edition space): the owning flavor drops it, the wrapper column
 *  carries it. Returns the cleaned run and the ordinal; a run with no
 *  face passes through untouched. */
function extractEdition(adoptedStr: string): [string, string | undefined] {
  const match = /\s+ED(\d+)\s*$/.exec(adoptedStr);
  if (match === null) return [adoptedStr, undefined];
  return [adoptedStr.replace(/\s+ED(\d+)\s*$/, ""), match[1]!];
}

/** The wrapper class by what the owning flavor came back with: a CEN
 *  identifier (including a CEN adoption of an ISO/IEC document) is the
 *  adopted European norm; an ISO/IEC identifier is the adopted
 *  international standard. */
function wrapperClassOf(adoptedId: BaseIdentifier): "aen" | "ais" {
  const tag = (adoptedId.constructor as unknown as { polymorphicName?: string }).polymorphicName;
  return typeof tag === "string" && tag.startsWith("pubid:cencenelec:") ? "aen" : "ais";
}

/** The adopted-base dispatch (the §4 coded escape hatch): the wrapper's
 *  attributes are the adopted document under the uniform `base` slot,
 *  the captured head token as the publisher, the lifted edition face
 *  when the run carried one, and the catalogue's reaffirmation marker
 *  (the adopted run stops before " (Rnn)", so it lands on the wrapper,
 *  never the adopted document). BSI carries no implicit adoption probe —
 *  the coded builder's adoptions are all printed. */
function adoptedBuild(flat: Record<string, unknown>): BsiPfsIdentifier {
  const adoptedStr = strOf(unwrap(flat["adopted"]))?.trim();
  if (adoptedStr === undefined || adoptedStr === "") {
    throw new ParseFailed("bsi_pfs: an adopted run captured no document", 0);
  }
  const [run, edition] = extractEdition(adoptedStr);
  const adoptedId = parseAdopted(run);
  const attrs: Record<string, unknown> = { base: adoptedId };
  const publisher = strOf(unwrap(flat["publisher"]));
  if (publisher !== undefined) attrs["publisher"] = new Publisher({ body: publisher });
  if (edition !== undefined) attrs["edition"] = edition;
  const reaffirmation = presentString(unwrap(flat["reaffirmation_year"]));
  if (reaffirmation !== undefined) attrs["reaffirmation_year"] = reaffirmation;
  return wrapperClassOf(adoptedId) === "aen"
    ? new BsiPfsAdoptedEuropeanNorm(attrs)
    : new BsiPfsAdoptedInternationalStandard(attrs);
}

/** The addendum wrapper's own columns (the declared `wrapper.columns`):
 *  kept off the base leaf, set on the wrapper. */
const ADDENDUM_WRAPPER_COLUMNS = new Set([
  "addendum_number",
  "addendum_year",
  "addendum_type",
  "separator",
]);

/** The declared `wrapper:` dispatch (the AddendumDocument): the base leaf
 *  receives every capture BUT the wrapper's own columns; the wrapper
 *  carries those plus the base under `base`. */
function addendumBuild(flat: Record<string, unknown>): BsiPfsIdentifier {
  const baseData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    if (!ADDENDUM_WRAPPER_COLUMNS.has(key)) baseData[key] = value;
  }
  const base = new (locateIdentifierKlass(baseData))(assignAttributes(baseData));
  const attrs: Record<string, unknown> = { base };
  const addendumNumber = presentString(unwrap(flat["addendum_number"]));
  if (addendumNumber !== undefined) attrs["addendum_number"] = addendumNumber;
  if (present(flat["addendum_year"])) {
    const addendumYear =
      typeof flat["addendum_year"] === "number"
        ? flat["addendum_year"]
        : Number(strOf(unwrap(flat["addendum_year"])));
    if (Number.isSafeInteger(addendumYear)) attrs["addendum_year"] = addendumYear;
  }
  const addendumType = presentString(unwrap(flat["addendum_type"]));
  if (addendumType !== undefined) attrs["addendum_type"] = addendumType;
  const separator = presentString(unwrap(flat["separator"]));
  if (separator !== undefined) attrs["separator"] = separator;
  return new BsiPfsAddendumDocument(attrs);
}

function buildBaseDocument(flat: Record<string, unknown>): BsiPfsIdentifier {
  if (present(flat["adopted"])) return adoptedBuild(flat);
  if (present(flat["addendum_number"])) return addendumBuild(flat);
  return new (locateIdentifierKlass(flat))(assignAttributes(flat));
}

/** The run's internal captures bind only through the item row, so the
 *  raw supplement item arrives as the capture map itself (or, on a
 *  doubly-nested row, as the inner map's first value — the compiled
 *  builder's own unwrap). */
function supplementItemOf(row: unknown): Record<string, unknown> {
  const inner = isRecord(row) ? row["supplement"] : undefined;
  if (!isRecord(inner)) return {};
  const values = Object.values(inner);
  // A row of capture leaves ({value, …}) IS the item; a row whose every
  // value is a nested group descends into its first group (the compiled
  // builder's own unwrap — the Slice/Hash discrimination on the Ruby
  // side, where a leaf capture never arrives as a plain group hash).
  if (values.length > 0 && values.every((v) => isRecord(v) && !("value" in v))) {
    return values[0] as Record<string, unknown>;
  }
  return inner;
}

/** The wrapper classes by kind face: the run's dispatch. */
function supplementFrom(item: Record<string, unknown>, base?: BsiPfsIdentifier): BsiPfsIdentifier {
  const kind = strOf(unwrap(item["supplement_kind"])) ?? "";
  const Wrapper =
    kind === BsiPfsAmendment.FACE
      ? BsiPfsAmendment
      : kind === BsiPfsCorrigendum.FACE
        ? BsiPfsCorrigendum
        : undefined;
  if (Wrapper === undefined) {
    throw new ParseFailed(`BSI: unknown supplement kind ${kind}`, 0);
  }
  const attrs: Record<string, unknown> = {};
  if (base !== undefined) attrs["base"] = base;
  const number = presentString(unwrap(item["supplement_number"]));
  if (number !== undefined) attrs["number"] = number;
  const year = presentString(unwrap(item["supplements_year"]));
  if (year !== undefined) attrs["year"] = year;
  // The keyword suffix face's flag ("BS 7671 AMD2"): the member carries
  // the coded amd_suffix_form flag.
  if (present(unwrap(item["supplements_suffix"]))) attrs["amd_suffix_form"] = true;
  return new Wrapper(attrs);
}

/** The declared wrapper shapes: the slash run folds into the standalone
 *  wrapper chain, the plus run — and the AMD keyword suffix run — into
 *  the marker-less consolidated bundle whose members each carry the
 *  bundle's base document. */
function wrapSupplements(base: BsiPfsIdentifier, flat: Record<string, unknown>): BsiPfsIdentifier {
  const rows = Array.isArray(flat["supplements"])
    ? flat["supplements"]
    : present(flat["supplements"])
      ? [flat["supplements"]]
      : [];
  if (rows.length === 0) return base;
  const items = rows.map(supplementItemOf);
  if (
    items.some(
      (item) => present(item["supplements_plus"]) || present(item["supplements_suffix"]),
    )
  ) {
    const members = items.map((item) => supplementFrom(item, base));
    return new BsiPfsConsolidatedIdentifier({ identifiers: [base, ...members] });
  }
  return supplementFrom(items[0]!, base);
}

export function buildBsiPfsIdentifier(flat: Record<string, unknown>): BsiPfsIdentifier {
  return wrapSupplements(buildBaseDocument(flat), flat);
}

/**
 * The artifact's declared bindings carry the parsed faces: the flat
 * columns land on the model fields, the adopted run dispatches through
 * the hook (the same fold the Ruby builder performs), and the
 * supplement run folds into the synthesized wrapper chain (standalone)
 * or the consolidated bundle (plus).
 */
let cachedRuntime: ReturnType<typeof PubidRuntime.load> | undefined;

export function bsiPfsGrammarImplementation(): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      cachedRuntime ??= PubidRuntime.load("bsi_pfs");
      const bound = cachedRuntime.parseAndBind(input);
      if (bound === null || typeof bound !== "object") {
        throw new ParseFailed("bsi_pfs: the artifact rejected the input", 0);
      }
      return buildBsiPfsIdentifier(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
