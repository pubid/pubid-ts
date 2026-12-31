//! The iso semantic delta over the generated substrate (the terminal
//! migration of docs/CODEGEN-RETIREMENT.md wave 4): the input peels
//! (the update codes, the Cyrillic table, the DAD pattern), the flat
//! wire adapter, the builder dispatch and the URN ingestion. Pure — no
//! `node:*` module, no engine import — so both entries (the node barrel
//! over the wasm artifact runtime, the worker entry over the pure-TS
//! worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared FLAT wire — the position-scoped capture map the adapter
//! re-nests into the builder's tree (the supplement layers
//! supp_*, supp2_*, supp3_* peel into base wrappers, the bundle items
//! bs1_*, bs2_*, bs3_* into base_document + supplements, the directives
//! supplement dsupp_* into the layer over the DIR base).

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier } from "../../model/identifier.js";
import { PubidDate, Language, Iteration } from "../../model/component.js";
import {
  IsoBundledIdentifier,
  IsoConsolidatedIdentifier,
  IsoDirectives,
  IsoDirectivesSupplement,
  IsoEdition,
  IsoIdentifier,
  IsoPublisher,
  IsoSingleIdentifier,
  IsoSupplementIdentifier,
  IsoTcDocument,
  isoClassForType,
  locateStage,
  publishedStage,
  type TypedStageState,
} from "./model.js";
import { ISO_TYPED_STAGES, type IsoTypedStage } from "./stages.generated.js";

/**
 * Port of lib/pubid/iso/{builder,normalizer}.rb. Class dispatch follows
 * the Ruby Builder: joint → Combined (unreachable by the corpus),
 * supplements-bundle → BundledIdentifier, tc_type → TcDocument, else
 * locate_type(typed_stage.type_code) with the DIR/SUP special cases.
 */

const isObj = (v: Tree): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const s = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const str = Array.isArray(v) ? v.join("") : String(v);
  return str.length > 0 ? str : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

// --- Normalizer (lib/pubid/iso/normalizer.rb) --------------------------------

const DAD_PATTERN = /^(.+?)\/(F?DAD)\s+(\d+)(?::(\d{4}))?$/;

// The catalogue product/form spellings (relaton-data-bsi#2,
// pubid-grammar#226): curated enumerated exceptions mirroring
// CATALOGUE_FOLDS in lib/pubid/iso/normalizer.rb.
const CATALOGUE_FOLDS: Record<string, string> = {
  "ISO/IEC 55002 Advanced Access": "ISO/IEC 55002",
  "ISO/IEC 55001 Advanced Access": "ISO/IEC 55001",
  "Advanced Access ISO/IEC 20000-1": "ISO/IEC 20000-1",
  "ISO 10303-108:2005 CD-ROM Ed 1": "ISO 10303-108:2005",
  "ISO/IEC 27001:2022 - SME": "ISO/IEC 27001:2022",
  "ISO/IEC T0-4:2010 Ed 1": "ISO/IEC TR 0-4:2010",
  "ISO/IEC T2:2012 ED1": "ISO/IEC TR 2:2012",
  "ISO 22301 Features and benefits-2016": "ISO 22301",
  "ISO 9001:2000 Insight Guidance CD": "ISO 9001:2000",
};

// ---- The reseller print tails (pubid#918) -----------------------------------

// "(R07)" / "(R2004)" reaffirmation tail, with the edition it can follow
// or be followed by ("ISO 10086-1:2000 (R05) Ed 1", "ISO 15605:2000
// Ed 1 (R10)", "ISO/IEC GUIDE28:2004 (R10)Ed 2"). The digits are the
// printed ones, kept verbatim (the BSI precedent).
const REAFFIRMATION_PATTERN =
  /^(?<base>.+?)\s*\(R(?<year>\d{2}|\d{4})\)\s*(?<tail>(?:Ed\.?|ED|Edition)\s*\d+)?\s*$/;

// The consolidated-amendment tail: "+A1:2017" (the reseller's
// abbreviation of the IEC "+AMD1:2017" convention), one or more layers;
// "+AMD1:2017" and "+C1:2018" are accepted beside it.
const CONSOLIDATED_PATTERN =
  /^(?<base>.+?)(?<tail>(?:\+[AC](?:MD|OR)?\s*\d+(?::\d{4})?)+)$/;

// The reseller's space-attached supplement chain with a parenthesised
// month/year: "ISO/IEC 14443-2 AMD 1 CORR 1 (11/07)" and "ISO/IEC Guide
// 98-3 SUPP1 (11/08)". The chain tokens map onto the grammar's
// supplement abbreviations (AMD -> Amd, CORR -> Cor, SUPP -> Suppl) and
// the half-date onto the month+year date the grammar already reads.
const HALF_DATE_CHAIN_PATTERN =
  /^(?<base>.+?)\s+(?<chain>(?:(?:AMD|CORR|COR|SUPP|SUP|ADD)\s*\d+\s*)+)\((?<month>0[1-9]|1[0-2])\/(?<year>\d{2})\)\s*$/i;

const CHAIN_TOKENS: Record<string, string> = {
  AMD: "Amd",  CORR: "Cor",
  COR: "Cor",
  SUPP: "Suppl",
  SUP: "Suppl",
  ADD: "Add",
};

const UPDATE_CODE_LINES: Record<string, string> = {
  "ISO/R 657/IV": "ISO/R 657-4:1969",
  "ISO/IEC/IEEE 8802-22.2:2015/Amd.2:2017(E)": "ISO/IEC/IEEE 8802-22:2015/Amd.2:2017(E)",
  "ISO/TR 17716.2": "ISO/TR 17716",
  "ISO/TR 17716.2(E)": "ISO/TR 17716(E)",
};

const UPDATE_CODE_REGEXES: [RegExp, string][] = [
  [/^(ISO[\w/]*) DIS (TR|TS|PAS|ISP) /, "$1 D$2 "],
  [/^(ISO[\w/]*) FDIS (TR|TS|PAS|ISP) /, "$1 FD$2 "],
  [/DIS Amd /, "DAM "],
  [/FDIS Amd /, "FDAM "],
  [/DIS Cor /, "DCOR "],
  [/FDIS Cor /, "FDCOR "],
  [/DIS Suppl /, "DSuppl "],
  [/DIS Add /, "DAD "],
];

const CYRILLIC_MAP: [string, string][] = [
  ["Руководства", "GUIDE"],
  ["Руководство", "GUIDE"],
  ["ИСО/МЭК", "ISO/IEC"],
  ["ИСО/ОПМС", "ISO/FDIS"],
  ["ИСО/ПМС", "ISO/DIS"],
  ["ИСО/ТО", "ISO/TR"],
  ["ИСО/ТС", "ISO/TS"],
  ["ИСО", "ISO"],
  ["МЭК", "IEC"],
  ["ТО", "TR"],
  ["ТС", "TS"],
  ["ОПМС", "FDIS"],
  ["ПМС", "DIS"],
];

function normalizeCyrillic(input: string): string {
  if (!/[а-яА-Я]/.test(input)) return input;
  let normalized = input.replace(/\s*#\s*.*$/, "");
  for (const [from, to] of CYRILLIC_MAP) {
    normalized = normalized.split(from).join(to);
  }
  return normalized.trim();
}

function applyUpdateCodes(input: string): string {
  const line = UPDATE_CODE_LINES[input];
  if (line !== undefined) return line;
  let out = input;
  for (const [pattern, replacement] of UPDATE_CODE_REGEXES) {
    // The Ruby table keys the supplement-position regexes with a "//"
    // prefix marking "after the first /"; apply those only past a slash.
    out = out.replace(pattern, replacement);
  }
  return out;
}

// --- The flat-wire adapter ----------------------------------------------------
//
// The artifact binds one flat string per declared capture; the builder
// reads the nested tree the grammar's shapes produce. The adapter
// re-nests: the supplement layers peel into base wrappers (the LAST
// layer is the outermost identifier — "/Amd 1:2007/Cor 1:2008" builds
// Cor over Amd over the base), the bundle items into
// base_document + supplements, the directives supplement into the layer
// over the DIR base. Everything else passes through verbatim.

const LAYER_PREFIXES = ["supp3_", "supp2_", "supp_", "isor_supp_"] as const;

function supplementLayer(d: TreeObject, prefix: string): TreeObject | undefined {
  const layer: TreeObject = {};
  const pairs: [string, string][] = [
    ["type_with_stage", `${prefix}type_with_stage`],
    ["number_with_part", `${prefix}number_with_part`],
    ["number", `${prefix}number`],
    ["stage_iteration", `${prefix}stage_iteration`],
    ["date", `${prefix}date`],
    ["undated_marker", `${prefix}undated_marker`],
    ["edition", `${prefix}edition`],
    ["languages", `${prefix}languages`],
    ["all_parts", `${prefix}all_parts`],
  ];
  for (const [to, from] of pairs) {
    const value = d[from];
    if (value !== undefined && value !== null && value !== "") layer[to] = value;
  }
  return Object.keys(layer).length > 0 ? layer : undefined;
}

export function artifactWireToTree(d: TreeObject): TreeObject {
  // The bare fields: everything except the position-scoped layer
  // captures and the preprocess mirror (publisher_name rides the
  // publisher_names lookup table; the builder never reads it).
  const bare: TreeObject = {};
  for (const [key, value] of Object.entries(d)) {
    if (key === "publisher_name") continue;
    if (LAYER_PREFIXES.some((p) => key.startsWith(p))) continue;
    if (/^(dsupp_|bs[123]_|idf_)/.test(key)) continue;
    bare[key] = value;
  }

  // The flat copublishers span ("/IEC/IEEE") splits into the
  // {copublisher} array the builder reads; the empty match drops.
  const copub = bare["copublishers"];
  if (typeof copub === "string") {
    if (copub === "") {
      delete bare["copublishers"];
    } else {
      bare["copublishers"] = (copub as string)
        .split("/")
        .filter((c) => c !== "")
        .map((c) => ({ copublisher: c }));
    }
  }

  // The bundled members (" + " faces) ride bs1_*/bs2_*/bs3_*: the base
  // document keeps the plain names, each stamp builds its own
  // supplement tree (publisher rides the supplement_publisher slot on
  // the DIR-SUP leaf).
  const stamps: TreeObject[] = [];
  for (const n of [1, 2, 3]) {
    const publisher = d[`bs${n}_publisher`];
    if (publisher === undefined || publisher === "") break;
    const stamp: TreeObject = {
      publisher,
      type_with_stage: d[`bs${n}_type_with_stage`],
    };
    if (d[`bs${n}_date`] !== undefined) stamp["date"] = d[`bs${n}_date`];
    if (d[`bs${n}_undated_marker`] !== undefined) stamp["undated_marker"] = d[`bs${n}_undated_marker`];
    stamps.push(stamp);
  }

  // The directives supplement layer (the non-bundled "DIR x IEC SUP"
  // face): the layer's fields ride the top of the wrapper tree the
  // builder reads, the DIR document nests under base.
  if (d["dsupp_publisher"] !== undefined || d["dsupp_type_with_stage"] !== undefined) {
    const layer: TreeObject = {};
    for (const [to, from] of [
      ["type_with_stage", "dsupp_type_with_stage"],
      ["publisher", "dsupp_publisher"],
      ["date", "dsupp_date"],
      ["undated_marker", "dsupp_undated_marker"],
      ["edition", "dsupp_edition"],
      ["languages", "dsupp_languages"],
      ["all_parts", "dsupp_all_parts"],
    ] as [string, string][]) {
      const value = d[from];
      if (value !== undefined && value !== "") layer[to] = value;
    }
    if (stamps.length > 0) throw new ParseFailed("ISO: bundled directives supplement wire", 0);
    return { ...layer, base: bare };
  }

  if (stamps.length > 0) {
    return { base_document: bare, supplements: stamps.map((st) => ({ supplement: st })) };
  }

  // The outermost layer's own third part rides the TOP-LEVEL names
  // (edition/languages/all_parts) when the outermost is the first
  // layer; deeper layers carry their own supp2_*/supp3_* names.
  const topThird: TreeObject = {};
  for (const key of ["edition", "languages", "all_parts"] as const) {
    if (bare[key] !== undefined) {
      topThird[key] = bare[key];
      delete bare[key];
    }
  }
  // The supplement base's own edition captures as base_edition in the
  // artifact wire; the builder reads the base tree's "edition".
  if (bare["base_edition"] !== undefined) {
    bare["edition"] = bare["base_edition"];
    delete bare["base_edition"];
  }

  const l1 = supplementLayer(d, "supp_");
  const l2 = supplementLayer(d, "supp2_");
  const l3 = supplementLayer(d, "supp3_");
  const isor = supplementLayer(d, "isor_supp_");

  if (l3 !== undefined) {
    return { ...l3, base: { ...(l2 ?? {}), base: { ...(l1 ?? {}), base: bare } } };
  }
  if (l2 !== undefined) {
    return { ...l2, base: { ...(l1 ?? {}), base: bare } };
  }
  if (l1 !== undefined) {
    return { ...l1, ...topThird, base: bare };
  }
  if (isor !== undefined) {
    return { ...isor, ...topThird, base: bare };
  }
  return { ...bare, ...topThird };
}

// --- Builder -------------------------------------------------------------------

function parseLanguages(raw: Tree): Language[] {
  const str = s(raw);
  if (str === undefined) return [];
  return str
    .split(",")
    .flatMap((chunk) => chunk.split("/"))
    .map((token) => token.trim())
    .filter((token) => token !== "")
    .map((original) => {
      const code = original.length === 1 ? (Language.CHAR_MAP[original] ?? original.toLowerCase()) : original;
      return new Language({ code, originalCode: original });
    });
}

interface ParsedNumber {
  number: string | undefined;
  part: string | undefined;
  subpart: string | undefined;
  date: PubidDate | undefined;
}

/**
 * Builder#parse_number_with_part: em/en dashes, slashes and spaces
 * normalize to "-", then number[-part[-subpart]]; a 4-digit 1900-2099
 * part is a legacy year, not a part.
 */
function parseNumberWithPart(raw: string | undefined): ParsedNumber {
  const value = s(raw)?.replace(/[‑‐/]/g, "-").replace(/ /g, "-");
  if (value === undefined) return { number: undefined, part: undefined, subpart: undefined, date: undefined };
  const segments = value.split("-").filter((seg) => seg !== "");
  const [number, part, ...rest] = segments;
  const result: ParsedNumber = { number, part, subpart: rest.length > 0 ? rest.join("-") : undefined, date: undefined };
  if (part !== undefined && /^\d{4}$/.test(part)) {
    const yearValue = Number(part);
    if (yearValue >= 1900 && yearValue <= 2099 && rest.length === 0) {
      result.part = undefined;
      result.date = new PubidDate({ year: part });
    }
  }
  return result;
}

function parseDate(tree: Tree | undefined): PubidDate | undefined {
  if (tree === undefined || !isObj(tree)) return undefined;
  const flat = flatten(tree);
  const year = s(flat["year"]);
  if (year === undefined) return undefined;
  return new PubidDate({
    year,
    month: s(flat["month"]),
    day: s(flat["day"]),
  });
}

function parseEdition(raw: Tree | undefined): IsoEdition | undefined {
  const text = s(raw);
  if (text === undefined) return undefined;
  const number = /\d+/.exec(text)?.[0];
  return new IsoEdition({ ...(number !== undefined ? { number } : {}), original_text: text });
}

function typeStateFromToken(token: string | undefined, fallbackTypeKey: string): TypedStageState | undefined {
  const abbr = s(token);
  if (abbr === undefined) return undefined;
  const entry = locateStage(abbr);
  if (entry === undefined) return undefined;
  return { entry, originalAbbr: abbr };
}

/** The ballot-family stage codes (the DAM family); the no-number rule
 * fills Amendment 1 for a ballot face with no number anywhere. */
const BALLOT_STAGE_CODES = ["pdam", "damd", "fdamd", "fpdam"];

class IsoBuilder {
  build(data: Tree): BaseIdentifier {
    const tree = flatten(data);
    if (tree["joint_identifier"] !== undefined) {
      // The joint ISO|IDF face ("ISO 5537|IDF 26"): the artifact grammar
      // parses the twin structurally and the ISO side builds; the twin
      // stays unread until the Combined model ports (the artifact wins —
      // the codegen differential pins this agreement).
      const joint = flatten(tree["joint_identifier"] as Tree);
      return this.build(joint["base"] as Tree);
    }
    if (tree["supplements"] !== undefined) return this.buildBundled(tree);
    // Bare TC reference (pubid-iso#285): tc_type is absent by
    // construction; sc_type is the route's required segment and cannot
    // appear on a standard identifier. Canonicalizes the publisher to ISO.
    if (tree["tc_type"] === undefined && tree["sc_type"] !== undefined && tree["tc_number"] !== undefined) {
      tree["tc_type"] = "TC";
      return this.buildTc(tree);
    }
    if (tree["tc_type"] !== undefined) return this.buildTc(tree);
    return this.buildStandard(tree);
  }

  private publisherOf(tree: TreeObject): IsoPublisher | undefined {
    const primary = s(tree["publisher"]);
    const copubTree = tree["copublishers"];
    const copublishers: string[] = [];
    if (Array.isArray(copubTree)) {
      for (const entry of copubTree) {
        if (isObj(entry)) {
          const cp = s(entry["copublisher"]);
          if (cp !== undefined) copublishers.push(cp);
        }
      }
    } else if (copubTree !== undefined) {
      const cp = s(flatten(copubTree as Tree)["copublisher"]);
      if (cp !== undefined) copublishers.push(cp);
    }
    if (primary === undefined && copublishers.length === 0) return undefined;
    return new IsoPublisher({ publisher: primary ?? "ISO", copublisher: copublishers });
  }

  private baseAttrs(tree: TreeObject): Record<string, unknown> {
    const attrs: Record<string, unknown> = {};
    const numberWithPart = tree["number_with_part"] !== undefined ? flatten(tree["number_with_part"] as Tree) : {};
    const rawNumber = s(numberWithPart["number"]) ?? s(tree["number"]);
    const parsed = parseNumberWithPart(s(tree["number_with_part"]) ?? s(tree["number"]));
    if (parsed.number !== undefined || rawNumber !== undefined) {
      if (parsed.number !== undefined) attrs["number"] = parsed.number;
      if (parsed.part !== undefined) attrs["part"] = parsed.part;
      if (parsed.subpart !== undefined) attrs["subpart"] = parsed.subpart;
      if (parsed.date !== undefined) attrs["date"] = parsed.date;
    }
    const date = parseDate(tree["date"]) ?? parseDate(tree["base"] !== undefined ? undefined : undefined);
    if (tree["date"] !== undefined) {
      if (isObj(tree["date"])) {
        const flat = flatten(tree["date"] as Tree);
        const year = s(flat["year"]);
        if (year !== undefined) {
          attrs["date"] = new PubidDate({ year, month: s(flat["month"]), day: s(flat["day"]) });
        }
      } else {
        const dateStr = s(tree["date"]);
        if (dateStr !== undefined) {
          const [year, month, day] = dateStr.split("-");
          if (year !== undefined && year !== "") {
            attrs["date"] = new PubidDate({ year, month, day });
          }
        }
      }
    }
    if (tree["undated_marker"] !== undefined) {
      attrs["date"] = new PubidDate({ undated: true });
    }
    const edition = parseEdition(tree["edition"]);
    if (edition !== undefined) attrs["edition"] = edition;
    const languages = parseLanguages(tree["languages"]);
    if (languages.length > 0) attrs["languages"] = languages;
    if (tree["all_parts"] !== undefined) attrs["all_parts"] = true;
    if (tree["stage_iteration"] !== undefined) {
      attrs["stage_iteration"] = new Iteration({ string: s(tree["stage_iteration"]) });
    }
    return attrs;
  }

  private buildStandard(treeIn: TreeObject): BaseIdentifier {
    const tree = { ...treeIn };
    // Historic TYPE-first ballot face ("ISO/IEC FDAM 1 14496-12:2004",
    // "ISO/PDAM 19973-2", "ISO 15877-5:2009 FDAM 1"): the ballot_* keys
    // are one amendment layer over the whole base, never a second
    // supplement layer (the stored twins keep one level), so the layer
    // is assembled here, before the supplement branch could read the
    // ballot token as an outer wrapper.
    if (tree["ballot_type_with_stage"] !== undefined) {
      return this.buildBallotSupplement(tree);
    }
    // Legacy ISO/R: publisher ISO + type "R".
    if (tree["iso_r_prefix"] !== undefined) {
      tree["publisher"] = "ISO";
      tree["type_with_stage"] = "R";
    }
    // NSB stage prefixes map onto typed stages.
    if (tree["nsb_stage"] !== undefined) {
      tree["type_with_stage"] = s(tree["nsb_stage"]) === "Fpr" ? "PRF" : "WD";
    }
    // French Guide/GUIDE prefix.
    if (tree["type_with_stage_fr"] !== undefined) {
      tree["type_with_stage"] = s(tree["type_with_stage_fr"]);
    }
    // Directive supplement without its own SUP keyword.
    if (tree["type_with_stage"] === undefined && tree["base"] !== undefined && isObj(tree["base"])) {
      const baseTree = flatten(tree["base"] as Tree);
      const dirTokens = new Set(["DIR", "Directives Part", "Directives, Part", "Directives,", "Directives"]);
      if (dirTokens.has(s(baseTree["type_with_stage"]) ?? "")) {
        tree["type_with_stage"] = "SUP";
      }
    }

    const state = typeStateFromToken(s(tree["type_with_stage"]), "is");
    // The explicit URN type token pins the class: a stage's abbreviation
    // can overwrite type_with_stage with an IS-only stage ("WDA" for
    // 90.93), and the document must stay a TR/TS (the Ruby builder reads
    // the same document_type hint).
    const documentType = s(tree["document_type"]);
    const typeKey = documentType !== undefined
      ? documentType.toLowerCase()
      : state?.entry.typeCode ?? "is";

    if (typeKey === "dir-sup") return this.buildDirectivesSupplement(tree, state!);
    if (typeKey === "dir") return this.buildDirectives(tree, state ?? { entry: locateStage("DIR")!, originalAbbr: "DIR" });

    const klass = isoClassForType(typeKey);
    if (klass === undefined) {
      throw new ParseFailed(`ISO: unknown type key ${typeKey}`, 0);
    }

    const attrs = this.baseAttrs(tree);
    const publisher = this.publisherOf(tree);
    if (publisher !== undefined) attrs["publisher"] = publisher;
    if (state !== undefined) attrs["typedStageState"] = state;

    if ((tree["base"] !== undefined || klass.prototype instanceof IsoSupplementIdentifier) && tree["base"] !== undefined) {
      attrs["base"] = this.build(tree["base"] as Tree);
    }

    const identifier = new (klass as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
    // The owner's no-number rule, applied on every construction path
    // that routes through this builder (parse, URN, bundle members): a
    // DAM-family ballot-stage amendment token with no number anywhere
    // names Amendment 1 ("ISO 19973-2/PDAM", "ISO/IEC PDAM 12207"). The
    // number is identity-bearing, so the default lands at build time and
    // the wire hash serializes it — parse and fromHash(toHash) agree
    // because both carry the filled number. The ballot stages are
    // matched by the typed stage's code (the per-typed-stage key) —
    // PDAM's stageCode is "cd", the harmonized range it lives in.
    if (typeKey === "amd" && attrs["number"] === undefined &&
        BALLOT_STAGE_CODES.includes(
          (attrs["typedStageState"] as TypedStageState | undefined)?.entry.code ?? "",
        )) {
      (identifier as unknown as Record<string, unknown>)["number"] = "1";
    }
    return identifier;
  }

  /**
   * Historic TYPE-first ballot face (owner ruling 2026-11-12, Option B
   * decode-to-modern): "[P|F]?DAM [N] BASE [stamp]" decodes to ONE
   * amendment over the WHOLE base, rendered as the canonical on-base
   * slash face. The stage comes from the ballot token; the number from
   * the TYPE token, then the on-base stamp, then the owner's no-number
   * rule (a ballot face with no number anywhere names Amendment 1); the
   * stamp's date is the ballot supplement's date. The base keeps every
   * component it carried: a legacy slash-part stays a part of the base
   * number ("ISO/IEC FPDAM 9075/1" → base "9075-1"), and the base's own
   * type token stays the base's ("ISO/IEC PDAM TR 9573-11" → base
   * "TR 9573-11") — nothing migrates into the supplement slot. The
   * stamp's token letters (Amd/Am/…) are decode-away: the ballot's
   * stage is the TYPE token's.
   */
  private buildBallotSupplement(tree: TreeObject): BaseIdentifier {
    const fields: Record<string, unknown> = {
      type_with_stage: s(tree["ballot_type_with_stage"]),
    };

    const number = s(tree["ballot_number"]) ??
      s(tree["ballot_stamp_number"]) ??
      s(tree["ballot_stamp_dot_number"]) ??
      "1";
    fields["number_with_part"] = number;

    // The on-base stamp: its date (or undated marker) is the ballot
    // supplement's; its number feeds the precedence above; its token
    // letters were matched uncaptured and decode away.
    const stampDate = s(tree["ballot_stamp_date"]);
    if (stampDate !== undefined) {
      const [year, month, day] = stampDate.split("-");
      fields["date"] = new PubidDate({ year, month, day });
    } else if (tree["ballot_stamp_undated_marker"] !== undefined) {
      fields["date"] = new PubidDate({ undated: true });
    }

    const rest: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(tree)) {
      if (!key.startsWith("ballot_")) rest[key] = value;
    }

    return this.build({ ...fields, base: rest } as unknown as Tree);
  }

  private buildDirectives(tree: TreeObject, state: TypedStageState): BaseIdentifier {
    const attrs = this.baseAttrs(tree);
    const publisher = this.publisherOf(tree);
    if (publisher !== undefined) attrs["publisher"] = publisher;
    attrs["typedStageState"] = state;
    if (tree["subgroup"] !== undefined) attrs["subgroup"] = s(tree["subgroup"]);
    return new IsoDirectives(attrs);
  }

  private buildDirectivesSupplement(tree: TreeObject, state: TypedStageState): BaseIdentifier {
    const attrs = this.baseAttrs(tree);
    attrs["typedStageState"] = state;
    if (tree["publisher"] !== undefined) attrs["supplement_publisher"] = s(tree["publisher"]);
    if (tree["base"] !== undefined) attrs["base"] = this.build(tree["base"] as Tree);
    return new IsoDirectivesSupplement(attrs);
  }

  private buildTc(tree: TreeObject): BaseIdentifier {
    const attrs: Record<string, unknown> = {};
    const publisher = this.publisherOf(tree);
    if (publisher !== undefined) attrs["publisher"] = publisher;
    for (const key of ["tc_type", "tc_number", "sc_type", "sc_number", "wg_type", "wg_number", "number"] as const) {
      const value = s(tree[key]);
      if (value !== undefined) attrs[key] = value;
    }
    if (tree["year"] !== undefined) {
      attrs["date"] = new PubidDate({ year: s(tree["year"]) });
    }
    return new IsoTcDocument(attrs);
  }

  private buildBundled(tree: TreeObject): BaseIdentifier {
    const baseDocument = this.build(tree["base_document"] as Tree);
    const supplements = Array.isArray(tree["supplements"])
      ? (tree["supplements"] as Tree[]).map((entry) => this.build(flatten(entry as TreeObject)["supplement"] as Tree))
      : [];
    return new IsoBundledIdentifier({ base_document: baseDocument, supplements });
  }
}

// --- Entry points ----------------------------------------------------------------

/** The parse lane: the injected wire (the artifact's flat bound over
 * either engine) re-nests through the adapter, then the builder. */
function parseFlat(wire: TreeObject): BaseIdentifier {
  return new IsoBuilder().build(artifactWireToTree(wire) as Tree);
}

// --- URN ingestion (lib/pubid/iso/urn_parser.rb) ----------------------------

// RFC 5141-bis typed-stage abbreviations → stage codes. "DIS"/"ADIS" are
// ISO ladder stages the reference maps; everything else mirrors the gem's
// TYPED_STAGE_REVERSE_MAP verbatim.
const URN_STAGE_ABBRS: Record<string, string> = {
  WD: "wd", WDS: "wds", CD: "cd", CDV: "cdv", DIS: "dis", FDIS: "fdis",
  PDAM: "pdam", DAM: "dam", FDAM: "fdamd", DCOR: "dcor", FDCOR: "fdcor",
  CDTS: "cdts", DTS: "dts", FDTS: "fdts",
};
const URN_TYPE_TOKENS = new Set([
  "tr", "ts", "pas", "guide", "dir", "dir-sup", "iwa-sup", "isp", "iwa", "r", "data",
]);
const URN_SUPP_TYPES = new Set(["amd", "cor", "sup", "add"]);
// An ISO 639 language field: 2-3 letter codes, comma-separated
// (urn_parser.rb LANGUAGE_FIELD_RE). Item-path segments ("tech",
// "ACTIVITY_MIM", "en,fr,other") do not match it.
const LANGUAGE_FIELD_RE = /^[a-zA-Z]{2,3}(?:,[a-zA-Z]{2,3})*$/;
// The URN type tokens are the gem's type keys; the ts leaf for ISO/R is
// keyed "rec".
const URN_TYPE_KEYS: Record<string, string> = { r: "rec" };

// True when the token can only be an item-path segment (issue #645): it
// is not a stage, supplement field, number/year, version or language
// field, so it — and everything after it — names a resource inside the
// document rather than a component of the identifier. The allow-list
// mirrors exactly what the supplement loop can consume.
function urnItemPathSegment(token: string | undefined): boolean {
  if (token === undefined) return false;
  if (/^\d+$/.test(token)) return false;
  if (/^v\d/.test(token)) return false;
  if (token.startsWith("stage-")) return false;
  if (token.toUpperCase() in URN_STAGE_ABBRS) return false;
  if (/^[A-Za-z]+\.\d+$/.test(token) &&
    (token.toUpperCase().split(".")[0] ?? "") in URN_STAGE_ABBRS) return false;
  if (URN_SUPP_TYPES.has(token.toLowerCase())) return false;
  return !LANGUAGE_FIELD_RE.test(token);
}

function urnStageByHarmonized(code: string): IsoTypedStage | undefined {
  const candidates = ISO_TYPED_STAGES.filter((s) => s.harmonized?.includes(code));
  // The gem prefers the IS family when a code is shared across families
  // (pubid#570 — the registry order is load-order dependent there).
  return candidates.find((s) => s.typeCode === "is") ?? candidates[0];
}

// When the URN gives a harmonized code and no type token, the document is
// an IS: prefer the non-published IS stages (PRF over the published IS for
// 60.00), then the stage covering the most codes (WD over WDS).
function urnIsStageByHarmonized(code: string): IsoTypedStage | undefined {
  const candidates = ISO_TYPED_STAGES.filter(
    (s) => s.typeCode === "is" && s.harmonized?.includes(code),
  );
  if (candidates.length === 0) return undefined;
  const nonPublished = candidates.filter((s) => s.stageCode !== "published");
  const pool = nonPublished.length > 0 ? nonPublished : candidates;
  let best = pool[0]!;
  for (const candidate of pool) {
    if ((candidate.harmonized?.length ?? 0) > (best.harmonized?.length ?? 0)) best = candidate;
  }
  return best;
}

// The URN carries parts as "10164:-5-1-1" or "9001-1"; split into
// number / part / subpart (a subpart keeps its dashes).
function parseUrnNumberPart(
  raw: string | undefined,
): [string | undefined, string | undefined, string | undefined] {
  if (raw === undefined) return [undefined, undefined, undefined];
  if (/^\w+:-/.test(raw)) {
    const segments = raw.split(":-");
    const tail = segments.slice(1).join("-").split("-");
    return [
      segments[0],
      tail[0],
      tail.length > 1 ? tail.slice(1).join("-") : undefined,
    ];
  }
  if (raw.includes("-")) {
    const segments = raw.split("-");
    return [
      segments[0],
      segments[1],
      segments.length > 2 ? segments.slice(2).join("-") : undefined,
    ];
  }
  return [raw, undefined, undefined];
}

interface UrnSupplement {
  stage?: string | undefined;
  type?: string | undefined;
  number?: string | undefined;
  version?: string | undefined;
  year?: string | undefined;
  languages?: string | undefined;
}

function parseIsoUrn(urn: string): BaseIdentifier {
  if (!urn.startsWith("urn:iso:std:")) throw new Error(`Invalid ISO URN: ${urn}`);
  let parts = urn.slice("urn:iso:std:".length).split(":");

  // A trailing "ser" marks an all-parts identifier.
  let allParts = false;
  if (parts[parts.length - 1] === "ser") {
    parts = parts.slice(0, -1);
    allParts = true;
  }

  const publishers = (parts.shift() ?? "").split("-").map((p) => p.toUpperCase());

  let typeCode: string | undefined;
  if (parts[0] !== undefined && URN_TYPE_TOKENS.has(parts[0].toLowerCase())) {
    typeCode = parts.shift()!.toLowerCase();
  }

  // RFC 5141 requires docnumber -- "urn:iso:std:iso" is not a valid
  // NSS, and building it silently produced the identity-free "ISO "
  // (mirrors lib/pubid/iso/urn_parser.rb)
  if (parts.length === 0) throw new Error(`missing docnumber: ${urn}`);

  let [number, part, subpart] = parseUrnNumberPart(parts.shift());

  let year: string | undefined;
  if (/^\d{4}$/.test(parts[0] ?? "")) year = parts.shift();

  // URN-style part notation can trail the year (":10164:2019:-22").
  if ((parts[0] ?? "").startsWith("-")) {
    const partStr = parts.shift()!;
    [number, part, subpart] = parseUrnNumberPart(`${number}${partStr}`);
  }
  if (year === undefined && /^\d{4}$/.test(parts[0] ?? "")) year = parts.shift();

  let edition: string | undefined;
  if ((parts[0] ?? "").startsWith("ed-")) edition = parts.shift()!.slice(3);

  let languages: string | undefined;
  if (
    parts[0] !== undefined && !/^\d+$/.test(parts[0]) &&
    !/^(amd|cor|sup|add|v\d+|stage-|ed-)/i.test(parts[0]) &&
    !(parts[0].toUpperCase() in URN_STAGE_ABBRS) &&
    !/^[A-Za-z]+\.\d+$/.test(parts[0]) &&
    // An ISO 639 language field: 2-3 letter codes, comma-separated. Item
    // paths ("tech", "ACTIVITY_MIM", "en,fr,other") are not languages and
    // are cut instead (urn_parser.rb LANGUAGE_FIELD_RE, issue #645).
    LANGUAGE_FIELD_RE.test(parts[0])
  ) {
    languages = parts.shift()!.split(",").map((l) => l.toUpperCase()).join("/");
  }

  // Stage: either "stage-XX.XX[.vN]" (harmonized) or a typed abbreviation
  // ("WD", "CD.2").
  let stageCode: string | undefined;
  let stageFromAbbr: string | undefined;
  let stageIteration: string | undefined;
  if ((parts[0] ?? "").startsWith("stage-")) {
    const stageStr = parts.shift()!;
    stageCode = stageStr.slice(6).replace(/\.v\d+$/i, "");
    const iteration = /\.v(\d+)$/i.exec(stageStr);
    if (iteration !== null) stageIteration = iteration[1];
  } else if (
    (parts[0] !== undefined && parts[0].toUpperCase() in URN_STAGE_ABBRS) ||
    (parts[0] !== undefined && /^[A-Za-z]+\.\d+$/.test(parts[0]) &&
      (parts[0].toUpperCase().split(".")[0] ?? "") in URN_STAGE_ABBRS)
  ) {
    const stageAbbr = parts[0]!.toUpperCase();
    // A supplement-family stage directly before its own supplement type
    // token ("...:FDAM:amd:1:v1") names the SUPPLEMENT's stage: consuming
    // it as the base's stage builds the base as a base-less supplement,
    // which cannot render (the gem guards the same way).
    const family = locateStage(stageAbbr.split(".")[0] ?? "")?.typeCode;
    const supplementFollows = (family !== undefined &&
      ["amd", "cor", "suppl", "add"].includes(family)) &&
      parts.slice(1).some((token) => URN_SUPP_TYPES.has(token.toLowerCase()) &&
        (URN_TYPE_KEYS[token.toLowerCase()] ?? token.toLowerCase()) === family);
    if (!supplementFollows) {
      parts.shift();
      if (stageAbbr.includes(".")) {
        const abbrPart = stageAbbr.split(".")[0]!;
        const iterationPart = stageAbbr.split(".")[1]!;
        stageCode = URN_STAGE_ABBRS[abbrPart]!;
        stageFromAbbr = abbrPart;
        stageIteration = iterationPart;
      } else {
        stageCode = URN_STAGE_ABBRS[stageAbbr]!;
        stageFromAbbr = stageAbbr;
      }
    }
  }

  // Supplements (amd, cor, sup, add), left-to-right: each wraps the previous.
  const supplements: UrnSupplement[] = [];
  while (parts.length > 0) {
    // Item path (issue #645): the first token that cannot be a stage,
    // supplement field, version or language starts the path; it and
    // everything after it are dropped, so a duplicated extraction tail
    // cannot derail the fields parsed before it.
    if (urnItemPathSegment(parts[0])) break;
    const supp: UrnSupplement = {};
    if ((parts[0] ?? "").startsWith("stage-")) {
      supp.stage = parts.shift()!.slice(6).replace(/\.v\d+$/i, "");
    } else if (parts[0] !== undefined && parts[0].toUpperCase() in URN_STAGE_ABBRS) {
      supp.stage = URN_STAGE_ABBRS[parts.shift()!.toUpperCase()]!;
    }
    if (parts[0] !== undefined && URN_SUPP_TYPES.has(parts[0].toLowerCase())) {
      supp.type = parts.shift()!.toLowerCase();
    }
    if (/^\d+$/.test(parts[0] ?? "")) {
      if (/^\d{4}$/.test(parts[0]!)) supp.year = parts.shift();
      else supp.number = parts.shift();
    }
    // The legacy year-overloaded wire ("amd:2007:v2" -- the number rode
    // the version slot): a v-token with no preceding number carries the
    // NUMBER. The RFC 5141-bis order ("amd:1:2007:v2") keeps the number
    // in its own slot, so a v-token after a number is the true
    // <supplversion>.
    const consumeV = () => {
      if (/^v\d/.test(parts[0] ?? "")) {
        const value = parts.shift()!.slice(1).split(".")[0]!;
        if (supp.number === undefined) supp.number = value;
        else supp.version = value;
      }
    };
    consumeV();
    if (supp.year === undefined && /^\d{4}$/.test(parts[0] ?? "")) supp.year = parts.shift();
    // a v-token after the year would otherwise start a type-less wrap
    consumeV();
    if (
      parts[0] !== undefined && !/^\d+$/.test(parts[0]) &&
      !/^(amd|cor|sup|add|v\d+|stage-)/i.test(parts[0]) &&
      LANGUAGE_FIELD_RE.test(parts[0])
    ) {
      supp.languages = parts.shift()!.split(",").map((l) => l.toUpperCase()).join("/");
    }
    supplements.push(supp);
  }

  // Builder tree, mirroring the gem's build_identifier.
  const base: TreeObject = {};
  if (publishers[0] !== undefined && publishers[0] !== "") {
    base["publisher"] = publishers[0];
    if (publishers.length > 1) {
      base["copublishers"] = publishers.slice(1).map((c) => ({ copublisher: c }));
    }
  }
  if (part !== undefined || subpart !== undefined) {
    base["number_with_part"] = [number, part, subpart].filter((p) => p !== undefined).join("-");
  } else if (number !== undefined) {
    base["number"] = number;
  }
  if (year !== undefined) base["date"] = year;
  if (edition !== undefined) base["edition"] = edition;
  if (typeCode !== undefined && typeCode !== "is") {
    base["type_with_stage"] = typeCode.toUpperCase();
    // Pin the document class against the stage block below overwriting
    // type_with_stage (the Ruby builder reads the same hint).
    base["document_type"] = (URN_TYPE_KEYS[typeCode] ?? typeCode).toUpperCase();
  }

  if (stageCode !== undefined) {
    let stage: IsoTypedStage | undefined;
    if (stageFromAbbr !== undefined) {
      stage = locateStage(stageFromAbbr) ??
        ISO_TYPED_STAGES.find((s) => s.stageCode === stageCode);
    } else if (typeCode === undefined || typeCode === "is") {
      stage = urnIsStageByHarmonized(stageCode);
      // FCD is a legacy spelling of the DIS stage in URN form.
      if (stageCode === "40.00" && stage?.stageCode === "fcd") {
        stage = ISO_TYPED_STAGES.find(
          (s) => s.stageCode === "dis" && s.harmonized?.includes("40.00"),
        ) ?? stage;
      }
    }
    stage ??= urnStageByHarmonized(stageCode);
    if (stage !== undefined) base["type_with_stage"] = stage.abbr[0] ?? "";
    else base["stage"] = stageCode;
    if (stageIteration !== undefined) base["stage_iteration"] = stageIteration;
  }

  if (languages !== undefined) base["languages"] = languages;

  let tree: TreeObject = base;
  for (const supp of supplements) {
    // A bare language token with no supplement identity names the BASE
    // document (the gem merges it the same way — a wrapper would drop it).
    if (supp.type === undefined && supp.stage === undefined &&
        supp.number === undefined && supp.year === undefined &&
        supp.languages !== undefined) {
      base["languages"] = supp.languages;
      continue;
    }
    const suppTree: TreeObject = {};
    if (supp.stage !== undefined) {
      // A harmonized code resolves within the supplement's own type
      // family -- the IS-family default would turn a staged Corrigendum
      // into a plain IS (mirrors the gem's build_identifier).
      const stage = /^\d\d\.\d\d$/.test(supp.stage)
        ? ISO_TYPED_STAGES.find((st) => st.harmonized?.includes(supp.stage!) && st.typeKey === supp.type) ??
          ISO_TYPED_STAGES.find((st) => st.harmonized?.includes(supp.stage!) && st.typeKey === "is")
        : ISO_TYPED_STAGES.find((st) => st.stageCode === supp.stage);
      suppTree["type_with_stage"] = stage !== undefined
        ? stage.abbr[0] ?? ""
        : supp.type?.toUpperCase() ?? supp.stage.toUpperCase();
    }
    if (supp.type !== undefined && suppTree["type_with_stage"] === undefined) {
      // "sup" is the generic Supplement (type key "suppl") -- the raw
      // "SUP" resolves the Directives Supplement row, whose render needs
      // the supplement_publisher a guide chain never has
      const typeToken = supp.type === "sup" ? "SUPPL" : supp.type.toUpperCase();
      suppTree["type_with_stage"] = typeToken;
    }
    if (supp.number !== undefined) suppTree["number"] = supp.number;
    if (supp.year !== undefined) suppTree["date"] = supp.year;
    if (supp.version !== undefined) suppTree["supplement_version"] = supp.version;
    if (supp.languages !== undefined) suppTree["languages"] = supp.languages;
    tree = { base: tree, ...suppTree };
  }
  const identifier = new IsoBuilder().build(tree);
  if (allParts) {
    (identifier as unknown as { all_parts: boolean }).all_parts = true;
  }
  return identifier;
}

export function makeIsoGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  return {
    // Inverse of the ISO UrnGenerator (lib/pubid/iso/urn_parser.rb): the
    // reference rebuilds a builder hash straight from the positional URN
    // fields, so the port does the same against the shared IsoBuilder.
    parseUrn(urn: string): Identifier {
      return parseIsoUrn(urn) as unknown as Identifier;
    },

    parse(input: string): Identifier {
      if (Object.prototype.hasOwnProperty.call(CATALOGUE_FOLDS, input)) {
        input = CATALOGUE_FOLDS[input]!;
      }
      const dad = DAD_PATTERN.exec(input);
      if (dad !== null) {
        // "ISO 2631/DAD 1[:1987]" — parsed manually; the grammar treats "/"
        // as a copublisher separator.
        const base = parseHuman(dad[1]!, parseWire);
        const builder = new IsoBuilder();
        const attrs: Record<string, unknown> = {
          base,
          number: dad[3],
          typedStageState: { entry: locateStage(dad[2]!)!, originalAbbr: dad[2] },
        };
        if (dad[4] !== undefined) attrs["date"] = new PubidDate({ year: dad[4] });
        const klass = isoClassForType("add")!;
        return new (klass as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs) as unknown as Identifier;
      }
      // The reseller print tails (pubid#918) ahead of the ordinary route.
      const reaffirmed = REAFFIRMATION_PATTERN.exec(input);
      if (reaffirmed !== null) return parseReaffirmed(reaffirmed, parseWire) as unknown as Identifier;
      const consolidated = CONSOLIDATED_PATTERN.exec(input);
      if (consolidated !== null) return parseConsolidated(consolidated, parseWire) as unknown as Identifier;
      const halfDate = HALF_DATE_CHAIN_PATTERN.exec(input);
      if (halfDate !== null) return parseHalfDateChain(halfDate, parseWire) as unknown as Identifier;
      return parseHuman(input, parseWire) as unknown as Identifier;
    },
  };
}

/** "(R07)": parse the designation without the marker, then carry the
 * printed digits on the `reaffirmation_year` attribute. */
function parseReaffirmed(
  match: RegExpExecArray,
  parseWire: (body: string) => TreeObject,
): BaseIdentifier {
  const base = (match.groups?.["base"] ?? "").trim();
  const tail = (match.groups?.["tail"] ?? "").trim();
  const string = tail === "" ? base : `${base} ${tail}`;
  const identifier = parseHuman(string, parseWire);
  (identifier as unknown as Record<string, unknown>)["reaffirmation_year"] = match.groups?.["year"];
  return identifier;
}

/** "+A1:2017": parse the base designation, then build the consolidated
 * identifier from the base member and the amendment/corrigendum members
 * the tail names. */
function parseConsolidated(
  match: RegExpExecArray,
  parseWire: (body: string) => TreeObject,
): BaseIdentifier {
  const base = parseHuman((match.groups?.["base"] ?? "").trim(), parseWire);
  const tail = match.groups?.["tail"] ?? "";
  const members: BaseIdentifier[] = [];
  for (const m of tail.matchAll(/\+([AC])(?:MD|OR)?\s*(\d+)(?::(\d{4}))?/g)) {
    const klass = isoClassForType(m[1] === "A" ? "amd" : "cor")!;
    const attrs: Record<string, unknown> = { number: m[2] };
    if (m[3] !== undefined) attrs["date"] = new PubidDate({ year: m[3] });
    members.push(new (klass as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs));
  }
  return new IsoConsolidatedIdentifier({ identifiers: [base, ...members] });
}

/** A two-digit year in the reseller's "(MM/YY)" print: 00-30 are the
 * 2000s (the current catalogue's span), 31-99 the 1900s. */
function expandTwoDigitYear(year: string): number {
  const yy = Number(year);
  return (yy <= 30 ? 2000 : 1900) + yy;
}

/** "ISO/IEC 14443-2 AMD 1 CORR 1 (11/07)": rewrite the space-attached
 * chain as the grammar's slash chain and the half-date as the grammar's
 * month+year date, then parse the canonical form. */
function parseHalfDateChain(
  match: RegExpExecArray,
  parseWire: (body: string) => TreeObject,
): BaseIdentifier {
  const chain = [...(match.groups?.["chain"] ?? "").matchAll(/(AMD|CORR|COR|SUPP|SUP|ADD)\s*(\d+)/gi)]
    .map((token) => `${CHAIN_TOKENS[(token[1] ?? "").toUpperCase()] ?? token[1]} ${token[2]}`)
    .join("/");
  const year = expandTwoDigitYear(match.groups?.["year"] ?? "");
  const normalized = `${(match.groups?.["base"] ?? "").trim()}/${chain}:${year}-${match.groups?.["month"] ?? ""}`;
  return parseHuman(normalized, parseWire);
}

function parseHuman(input: string, parseWire: (body: string) => TreeObject): BaseIdentifier {
  const normalized = normalizeCyrillic(applyUpdateCodes(input));
  let wire: TreeObject;
  try {
    wire = parseWire(normalized);
  } catch (err) {
    // The artifact's rejection surfaces as the parse-failure class the
    // flavor's error contract pins (the grammar lane threw ParseFailed
    // before the substrate drove this lane).
    throw new ParseFailed(
      `iso: cannot parse ${JSON.stringify(input)}: ${(err as Error).message}`,
      0,
    );
  }
  if (wire === null || wire === undefined) {
    throw new ParseFailed(`iso: cannot parse ${JSON.stringify(input)}`, 0);
  }
  return parseFlat(wire);
}
