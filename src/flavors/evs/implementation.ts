//! The evs semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder, the supplement wiring and the
//! language-tail peel. Pure — no `node:*` module, no engine import — so
//! both entries (the node barrel over the wasm artifact runtime, the
//! worker entry over the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire shape.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import { buildCenIdentifier } from "../cen_cenelec/implementation.js";
import { EstonianStandard, EvsSupplement, Guidelines, InternationalAdoption, NATIONAL_ANNEX_KIND, NationalAdoption } from "./model.js";

/**
 * Port of lib/pubid/evs/builder.rb — the :adopted subtree (from the
 * embedded CEN grammar) goes to the CEN/CENELEC builder as data; the
 * ISO/IEC and plain shapes carry their captures directly. The trailing
 * language code extracts before the grammar runs (the CEN adopted spine
 * is greedy over plain text and would swallow it).
 */

const LANGUAGE_TAIL = / (et-en|et|en)$/

function buildIdentifier(
  tree: Tree,
  language: string | undefined,
  resolveForeign: ForeignResolver,
): Identifier {
  const d = Array.isArray(tree)
    ? (Object.assign({}, ...tree) as TreeObject)
    : (tree as TreeObject);
  const separator = d["evs_separator"] !== undefined ? String(d["evs_separator"]) : "-";
  const draft = d["draft_prefix"] !== undefined;

  // The "/" separator is the printed face of the typed plain standard
  // ("EVS/TS 1:2025", the form the EVS shop prints today). The grammar
  // reads it in front of every branch because it models the printed
  // surface; the model states where it belongs (builder.rb
  // guard_separator!): an adoption prints with its dash.
  if (
    separator === "/" &&
    !(isObj(d["plain"]) && (d["plain"] as TreeObject)["evs_type"] !== undefined)
  ) {
    throw new ParseFailed(
      'the "/" separator belongs to the typed plain standard ("EVS/TS 1:2025"): an adoption prints with its dash',
      0,
    );
  }

  const supplements = buildSupplements(d);
  let id: Identifier;
  if (d["adopted"] !== undefined) {
    // The adopted TS face carries no TS marker ("EVS-EN 16798-1:2019"):
    // the TS-ness of an EN adoption is metadata, not identity — strip the
    // type capture before the CEN builder routes on it.
    const adoptedData = d["adopted"] as TreeObject;
    const tsAdopted = adoptedData["type"] === "TS" &&
      adoptedData["publisher"] === "EN";
    const cenTree = tsAdopted
      ? (Object.fromEntries(Object.entries(adoptedData).filter(([k]) => k !== "type")) as TreeObject)
      : adoptedData;
    id = new NationalAdoption({
      base: buildCenIdentifier(cenTree as Tree, resolveForeign),
      separator, draft_prefix: draft, supplements,
    }) as unknown as Identifier;
  } else if (d["intl"] !== undefined) {
    const intl = d["intl"] as TreeObject;
    id = new InternationalAdoption({
      number: String(intl["number"] ?? ""),
      // The IEV paragraph part prints in parentheses
      // ("EVS-IEC 60050(161):2000"): the part is the ordinal alone.
      part: intl["part"] !== undefined
        ? String(intl["part"])
        : intl["part_paren"] !== undefined ? String(intl["part_paren"]) : undefined,
      intl_org: String(intl["intl_org"] ?? ""),
      year: intl["year"] !== undefined ? String(intl["year"]) : undefined,
      // "EVS-ISO 1928-MOD:2021": the modified-adoption marker.
      modification: intl["mod_mark"] !== undefined,
      separator, draft_prefix: draft, supplements,
    }) as unknown as Identifier;
  } else if (d["isp"] !== undefined) {
    // "EVS-EN ISP 10607-1:1999" (grammar 0.6.0, relaton-data-evs#5):
    // the EN adoption of an ISO/IEC International Standardized Profile.
    // The printed body — org word(s), number, part, year — is exactly
    // the InternationalAdoption surface, so the face keys there with
    // the printed prefix as its org.
    const isp = d["isp"] as TreeObject;
    id = new InternationalAdoption({
      intl_org: "EN ISP",
      number: String(isp["number"] ?? ""),
      part: isp["part"] !== undefined ? String(isp["part"]) : undefined,
      year: isp["year"] !== undefined ? String(isp["year"]) : undefined,
      separator, draft_prefix: draft, supplements,
    }) as unknown as Identifier;
  } else if (d["ets"] !== undefined) {
    // "EVS-ETS 300 049-1 ed.1:1994" — the ETSI adoption. The printed face
    // is the international-adoption surface with the kind word as its
    // org ("ETS", the interim "I-ETS" or the "TBR" — grammar 0.6.0 and
    // the wave-3 faces) plus the edition ordinal; the designation-internal
    // amendment (printed before the edition) opens the supplement run, as
    // builder.rb attach_supplements prepends it.
    const ets = d["ets"] as TreeObject;
    const amdRaw = isObj(ets["evs_amd"]) ? (ets["evs_amd"] as TreeObject) : undefined;
    const amendment = amdRaw !== undefined
      ? new EvsSupplement({
        separator: supplementSeparator(amdRaw),
        kind: amdRaw["amd_kind"] !== undefined ? String(amdRaw["amd_kind"]) : "A",
        number: amdRaw["amd_number"] !== undefined ? String(amdRaw["amd_number"]) : undefined,
        // The amendment may carry the face's year itself
        // ("EVS-ETS 300 288/A1:2001" — the year prints on the amendment).
        year: amdRaw["amd_year"] !== undefined ? String(amdRaw["amd_year"]) : undefined,
      })
      : undefined;
    id = new InternationalAdoption({
      intl_org: ets["ets_kind"] !== undefined ? String(ets["ets_kind"]) : "ETS",
      number: String(ets["number"] ?? ""),
      part: ets["part"] !== undefined ? String(ets["part"]) : undefined,
      edition: ets["edition"] !== undefined ? String(ets["edition"]) : undefined,
      year: ets["year"] !== undefined ? String(ets["year"]) : undefined,
      separator, draft_prefix: draft,
      supplements: amendment !== undefined ? [amendment, ...supplements] : supplements,
    }) as unknown as Identifier;
  } else {
    const plain = (d["plain"] ?? {}) as TreeObject;
    if (plain["evs_word"] !== undefined) {
      // "EVS 18001 Rakendusjuhised" — the word-designated companion
      // publication.
      id = new Guidelines({
        number: String(plain["number"] ?? ""),
        evs_word: String(plain["evs_word"]),
        separator, language,
        draft_prefix: draft, supplements,
      }) as unknown as Identifier;
      if (language !== undefined) {
        (id as unknown as Record<string, unknown>)["language"] = language;
      }
      return id;
    }
    id = new EstonianStandard({
      number: String(plain["number"] ?? ""),
      // The home-grown series published in parts ("EVS 1991-4:2003";
      // grammar 0.6.0) — the part chain is one capture.
      part: plain["part"] !== undefined ? String(plain["part"]) : undefined,
      separator, language,
      year: plain["year"] !== undefined ? String(plain["year"]) : undefined,
      evs_type: plain["evs_type"] !== undefined ? String(plain["evs_type"]) : undefined,
      draft_prefix: draft, supplements,
    }) as unknown as Identifier;
  }

  if (language !== undefined) {
    (id as unknown as Record<string, unknown>)["language"] = language;
  }
  return id;
}

/** The artifact spells the supplement separators as separate captures
 * (supp_plus / supp_slash / supp_space — grammars/evs.parg), not as one
 * key: the spelling is identity (the list semantics, pubid#826). */
function supplementSeparator(d: TreeObject): string {
  if (d["supp_plus"] !== undefined) return "+";
  if (d["supp_slash"] !== undefined) return "/";
  if (d["supp_space"] !== undefined) return " ";
  return "+";
}

/** The EVS-level supplement list from the artifact's top-level
 * `supplements` run: `{supplement: {evs_amd | evs_cor | na: {...}}}` in
 * printed order (the order is identity — chains interleave the national
 * annex among the amendments). */
function buildSupplements(d: TreeObject): EvsSupplement[] {
  const raw = Array.isArray(d["supplements"]) ? (d["supplements"] as unknown[]) : [];
  const out: EvsSupplement[] = [];
  for (const entry of raw) {
    const wrapped = entry as TreeObject;
    const item = wrapped["supplement"] !== undefined
      ? (wrapped["supplement"] as TreeObject)
      : wrapped;
    if (!isObj(item)) continue;
    if (item["evs_amd"] !== undefined) {
      const amd = item["evs_amd"] as TreeObject;
      out.push(new EvsSupplement({
        separator: supplementSeparator(amd),
        kind: amd["amd_kind"] !== undefined ? String(amd["amd_kind"]) : "AMD",
        number: amd["amd_number"] !== undefined ? String(amd["amd_number"]) : undefined,
        year: amd["amd_year"] !== undefined ? String(amd["amd_year"]) : undefined,
      }));
    } else if (item["evs_cor"] !== undefined) {
      const cor = item["evs_cor"] as TreeObject;
      out.push(new EvsSupplement({
        separator: supplementSeparator(cor),
        kind: cor["cor_kind"] !== undefined ? String(cor["cor_kind"]) : "COR",
        number: cor["cor_number"] !== undefined ? String(cor["cor_number"]) : undefined,
        year: cor["cor_year"] !== undefined ? String(cor["cor_year"]) : undefined,
      }));
    } else if (item["na"] !== undefined) {
      const na = item["na"] as TreeObject;
      out.push(new EvsSupplement({
        separator: supplementSeparator(na),
        kind: NATIONAL_ANNEX_KIND,
        year: na["na_year"] !== undefined ? String(na["na_year"]) : undefined,
      }));
    } else if (item["is"] !== undefined) {
      // The IS face ("EVS-EN 50131-1:2006/IS1:2009" — grammar 0.6.0):
      // the shop presents it as a corrigendum, but the printed word is
      // its own; it rides the shared supplement list with kind IS.
      const is = item["is"] as TreeObject;
      out.push(new EvsSupplement({
        separator: supplementSeparator(is),
        kind: "IS",
        number: is["is_number"] !== undefined ? String(is["is_number"]) : undefined,
        year: is["is_year"] !== undefined ? String(is["is_year"]) : undefined,
      }));
    }
  }
  return out;
}

function isObj(v: unknown): v is TreeObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeEvsGrammarImplementation(
  parseWire: (body: string) => TreeObject,
  resolveForeign: ForeignResolver,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      const language = LANGUAGE_TAIL.exec(input)?.[1];
      const body = language !== undefined ? input.slice(0, input.length - language.length - 1) : input;
      return buildIdentifier(parseWire(body) as Tree, language, resolveForeign);
    },
  };
}
