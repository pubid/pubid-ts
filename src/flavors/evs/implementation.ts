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
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import { buildCenIdentifier } from "../cen_cenelec/implementation.js";
import { EstonianStandard, InternationalAdoption, NationalAdoption } from "./model.js";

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
      separator, draft_prefix: draft,
    }) as unknown as Identifier;
  } else if (d["intl"] !== undefined) {
    const intl = d["intl"] as TreeObject;
    id = new InternationalAdoption({
      number: String(intl["number"] ?? ""),
      part: intl["part"] !== undefined ? String(intl["part"]) : undefined,
      intl_org: String(intl["intl_org"] ?? ""),
      year: intl["year"] !== undefined ? String(intl["year"]) : undefined,
      separator, draft_prefix: draft,
    }) as unknown as Identifier;
  } else {
    const plain = (d["plain"] ?? {}) as TreeObject;
    id = new EstonianStandard({
      number: String(plain["number"] ?? ""),
      separator, language,
      year: plain["year"] !== undefined ? String(plain["year"]) : undefined,
      evs_type: plain["evs_type"] !== undefined ? String(plain["evs_type"]) : undefined,
      draft_prefix: draft,
    }) as unknown as Identifier;
  }

  attachSupplement(id as unknown as Record<string, unknown>, d);
  if (language !== undefined) {
    (id as unknown as Record<string, unknown>)["language"] = language;
  }
  return id;
}

/** The artifact spells the supplement separators as separate captures
 * (supp_plus / supp_slash / supp_space — grammars/evs.parg), not as one
 * na_separator key: the spelling is identity (the list semantics). The
 * delta maps them back onto the model's separator field. */
function supplementSeparator(d: TreeObject): string {
  if (d["supp_plus"] !== undefined) return "+";
  if (d["supp_slash"] !== undefined) return "/";
  if (d["supp_space"] !== undefined) return " ";
  return "+";
}

function attachSupplement(id: Record<string, unknown>, d: TreeObject): void {
  if (d["na"] !== undefined) {
    const na = d["na"] as TreeObject;
    id["na_separator"] = supplementSeparator(na);
    id["na_year"] = na["na_year"] !== undefined ? String(na["na_year"]) : undefined;
  }
  if (d["evs_amd"] !== undefined) {
    const amd = d["evs_amd"] as TreeObject;
    id["amd_separator"] = supplementSeparator(amd);
    id["amd_kind"] = amd["amd_kind"] !== undefined ? String(amd["amd_kind"]) : "AMD";
    id["amd_number"] = amd["amd_number"] !== undefined ? String(amd["amd_number"]) : undefined;
    id["amd_year"] = amd["amd_year"] !== undefined ? String(amd["amd_year"]) : undefined;
  }
  if (d["evs_cor"] !== undefined) {
    const cor = d["evs_cor"] as TreeObject;
    id["cor_separator"] = supplementSeparator(cor);
    id["cor_kind"] = cor["cor_kind"] !== undefined ? String(cor["cor_kind"]) : "COR";
    id["cor_number"] = cor["cor_number"] !== undefined ? String(cor["cor_number"]) : undefined;
    id["cor_year"] = cor["cor_year"] !== undefined ? String(cor["cor_year"]) : undefined;
  }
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
