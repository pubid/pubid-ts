//! The csa semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder dispatch plus the
//! Identifier.parse pre-parse layer (CAN/, CAN3-, CSA-adoption, and
//! PACKAGE wrappers; the parser's normalization + prefix injection).
//! Pure — no `node:*` module, no engine import — so both entries (the
//! node barrel over the wasm artifact runtime, the worker entry over
//! the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire. The artifact spells has_publisher / colon_format /
//! dash_format as the real tokens ("CSA " / ":" / "-") and carries the
//! combined/bundled parts in the position-indexed csa_code_part[] group
//! (csa.parg edition 2) where the hand grammar nested
//! first/second/third — the dispatch reads plus_separator /
//! comma_separator / csa_code_part and each part strips its part_
//! prefix before buildSingle, mirroring the reference builder.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { ForeignResolver } from "../foreign-resolver.js";
import {
  BundledClass,
  CanadianAdoptedClass,
  CecClass,
  CombinedClass,
  CsaAdoptedClass,
  CsaIdentifier,
  CsaSingleIdentifier,
  PackageClass,
  SeriesClass,
  StandardClass,
} from "./model.js";
import type { IdentifierStatic } from "../../model/identifier.js";

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const strv = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) {
    const flat = (v as unknown[]).flat(10);
    const joined = flat.map(String).join("");
    return joined.length > 0 ? joined : undefined;
  }
  const s = String(v).trim();
  return s.length > 0 ? s : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

type Ctor = new (attrs?: Record<string, unknown>) => CsaIdentifier;
const ctor = (klass: IdentifierStatic): Ctor => klass as unknown as Ctor;

function tryForeign(
  flavor: string,
  raw: string,
  resolveForeign: ForeignResolver,
): Identifier | undefined {
  const impl = resolveForeign(flavor);
  if (impl === undefined) return undefined;
  try {
    return impl.parse(raw);
  } catch {
    return undefined;
  }
}

// --- Single identifiers (builder.rb build_single + friends) ---------------------------

function expandYear(yearStr: string, prefix: string | undefined): string {
  if (yearStr.length === 2) {
    if (prefix === "M") return `19${yearStr}`;
    return Number(yearStr) < 50 ? `20${yearStr}` : `19${yearStr}`;
  }
  return yearStr;
}

function setReaffirmation(target: CsaSingleIdentifier, data: Record<string, unknown>): void {
  const self = target as unknown as Record<string, unknown>;
  if (data["reaffirmation_4digit"] !== undefined) {
    self["reaffirmation"] = strv(data["reaffirmation_4digit"]);
    self["original_reaffirmation_4digit"] = true;
  } else if (data["reaffirmation_2digit"] !== undefined) {
    const two = strv(data["reaffirmation_2digit"]) ?? "";
    self["reaffirmation"] = Number(two) < 50 ? `20${two}` : `19${two}`;
    self["original_reaffirmation_4digit"] = false;
  } else if (data["reaffirmation"] !== undefined) {
    const raw = data["reaffirmation"];
    self["reaffirmation"] = isObj(raw)
      ? strv((raw as TreeObject)["year"])
      : strv(raw);
  }
}

function selectSingleClass(data: Record<string, unknown>): IdentifierStatic {
  if (data["no_notation"] !== undefined && data["no_number"] !== undefined) return CecClass;
  if (data["series_type"] !== undefined) return SeriesClass;
  if (data["series"] !== undefined && strv(data["series"]) === "SERIES") return SeriesClass;
  return StandardClass;
}

function buildSingle(dataIn: TreeObject): CsaSingleIdentifier {
  const data = dataIn as Record<string, unknown>;
  const identifier = new (ctor(selectSingleClass(data)) as unknown as new (attrs?: Record<string, unknown>) => CsaSingleIdentifier)();
  const self = identifier as unknown as Record<string, unknown>;

  if (data["publisher_prefix"] !== undefined) {
    self["publisher_prefix"] = strv(data["publisher_prefix"]);
  } else if (data["code"] !== undefined) {
    self["code_only"] = true;
  }

  if (data["has_publisher"] !== undefined) self["has_publisher"] = true;

  if (data["code"] !== undefined && !(identifier instanceof (CecClass as unknown as Function))) {
    const codeValue = strv(data["code"]) ?? "";
    const m = !data["year"] ? /^(.+)-(\d{2})$/.exec(codeValue) : null;
    if (m !== null) {
      self["number"] = m[1];
      self["year"] = `20${m[2]}`;
      self["year_format"] = "dash";
    } else {
      self["number"] = codeValue;
    }
  }

  if (identifier instanceof (CecClass as unknown as Function)) {
    if (data["code"] !== undefined && self["cec_part"] === undefined) {
      self["cec_part"] = strv(data["code"]);
    }
    if (data["no_number"] !== undefined) {
      self["no_number"] = strv(data["no_number"]);
    }
    if (self["cec_part"] !== undefined && self["no_number"] !== undefined) {
      self["number"] = `${self["cec_part"]}-${self["no_number"]}`;
    }
  }

  if (data["series_prefix"] !== undefined) self["series_prefix"] = strv(data["series_prefix"]);
  if (data["series"] !== undefined) self["series"] = true;

  const yearFormat = data["dash_format"] !== undefined
    ? "dash"
    : "colon";

  if (data["year"] !== undefined && self["year"] === undefined) {
    const yearStr = strv(data["year"]) ?? "";
    self["year"] = expandYear(yearStr, strv(data["year_prefix"]));
    if (yearStr.length === 4) self["original_year_4digit"] = true;
    self["year_format"] = yearFormat;
  }

  if (data["year_prefix"] !== undefined) {
    self["year_prefix"] = strv(data["year_prefix"]);
    if (strv(data["year_prefix"]) === "F") self["french"] = true;
  }
  if (data["french"] !== undefined) self["french"] = true;

  setReaffirmation(identifier, data);

  if (data["package_portion"] !== undefined) {
    self["package"] = strv(data["package_portion"]);
  }

  return identifier;
}

function buildSeries(dataIn: TreeObject): CsaSingleIdentifier {
  const data = dataIn as Record<string, unknown>;
  const series = new (ctor(SeriesClass) as unknown as new (attrs?: Record<string, unknown>) => CsaSingleIdentifier)();
  const self = series as unknown as Record<string, unknown>;

  self["series"] = true;
  if (data["publisher_prefix"] !== undefined) self["publisher_prefix"] = strv(data["publisher_prefix"]);
  if (data["series_prefix"] !== undefined) self["series_prefix"] = strv(data["series_prefix"]);
  if (data["code"] !== undefined) self["number"] = strv(data["code"]);

  if (data["year"] !== undefined) {
    const yearStr = strv(data["year"]) ?? "";
    self["year"] = expandYear(yearStr, strv(data["year_prefix"]));
    if (yearStr.length === 4) self["original_year_4digit"] = true;
    self["year_format"] = data["dash_format"] !== undefined ? "dash" : "colon";
  }
  if (data["year_prefix"] !== undefined) self["year_prefix"] = strv(data["year_prefix"]);
  setReaffirmation(series, data);
  return series;
}

function buildCec(dataIn: TreeObject): CsaSingleIdentifier {
  const data = dataIn as Record<string, unknown>;
  const cec = new (ctor(CecClass) as unknown as new (attrs?: Record<string, unknown>) => CsaSingleIdentifier)();
  const self = cec as unknown as Record<string, unknown>;

  if (data["publisher_prefix"] !== undefined) self["publisher_prefix"] = strv(data["publisher_prefix"]);
  if (data["cec_part"] !== undefined) self["cec_part"] = strv(data["cec_part"]);
  if (data["no_number"] !== undefined) self["no_number"] = strv(data["no_number"]);
  if (self["cec_part"] !== undefined && self["no_number"] !== undefined) {
    self["number"] = `${self["cec_part"]}-${self["no_number"]}`;
  }

  if (data["year"] !== undefined) {
    const yearStr = strv(data["year"]) ?? "";
    self["year"] = expandYear(yearStr, strv(data["year_prefix"]));
    if (yearStr.length === 4) self["original_year_4digit"] = true;
    self["year_format"] = data["dash_format"] !== undefined ? "dash" : "colon";
  }
  if (data["year_prefix"] !== undefined) {
    self["year_prefix"] = strv(data["year_prefix"]);
    if (strv(data["year_prefix"]) === "F") self["french"] = true;
  }
  if (data["french"] !== undefined) self["french"] = true;
  setReaffirmation(cec, data);
  return cec;
}

// --- The combined/bundled part group (the artifact wire) ------------------

/** Strips the part_-prefix the combined/bundled array group carries,
 * leaving the plain field names buildSingle reads (builder.rb
 * strip_part_prefix). */
function stripPartPrefix(part: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(part)) {
    out[key.startsWith("part_") ? key.slice("part_".length) : key] = value;
  }
  return out;
}

function combinedReaffirmation(self: Record<string, unknown>, data: Record<string, unknown>): void {
  if (data["reaffirmation_4digit"] !== undefined) {
    self["reaffirmation"] = strv(data["reaffirmation_4digit"]);
    self["original_reaffirmation_4digit"] = true;
  } else if (data["reaffirmation_2digit"] !== undefined) {
    const two = strv(data["reaffirmation_2digit"]) ?? "";
    self["reaffirmation"] = Number(two) < 50 ? `20${two}` : `19${two}`;
    self["original_reaffirmation_4digit"] = false;
  } else if (data["reaffirmation"] !== undefined) {
    self["reaffirmation"] = strv(data["reaffirmation"]);
  }
}

function partArray(data: Record<string, unknown>): Record<string, unknown>[] {
  const parts = data["csa_code_part"];
  return Array.isArray(parts)
    ? (parts as unknown[]).filter((p): p is Record<string, unknown> => isObj(p))
    : [];
}

function buildBundled(data: Record<string, unknown>): Identifier {
  const parts = partArray(data);
  const self: Record<string, unknown> = {
    base: buildSingle(stripPartPrefix(parts[0] ?? {}) as TreeObject),
    bundled_with: parts.slice(1).map((p) => buildSingle(stripPartPrefix(p) as TreeObject)),
  };
  combinedReaffirmation(self, data);
  return new (ctor(BundledClass))(self) as unknown as Identifier;
}

function buildCombinedFromParts(data: Record<string, unknown>): Identifier {
  const parts = partArray(data).map((p) => ({ ...p }));
  // SERIES and series_prefix bind as top-level scalars: the capture
  // only fires in the parts that carry the keyword, and array bindings
  // pair occurrences by index, so a sparse capture would land on the
  // wrong part. The keyword qualifies the designation it follows — the
  // last part in every combined form (builder.rb build_combined).
  if (data["part_series"] !== undefined) {
    const last = parts[parts.length - 1];
    if (last !== undefined) {
      last["part_series"] = data["part_series"];
      if (data["part_series_prefix"] !== undefined) {
        last["part_series_prefix"] = data["part_series_prefix"];
      }
    }
  }

  const self: Record<string, unknown> = {
    identifiers: parts.map((p) => buildSingle(stripPartPrefix(p) as TreeObject)),
    separator: data["comma_separator"] !== undefined ? ", " : "/",
  };
  combinedReaffirmation(self, data);
  if (data["package_portion"] !== undefined) {
    self["package"] = strv(data["package_portion"]);
  }
  return new (ctor(CombinedClass))(self) as unknown as Identifier;
}

// --- The builder dispatch ---------------------------------------------------------------

function buildTree(parsed: TreeObject, resolveForeign: ForeignResolver): Identifier {
  const data = parsed as Record<string, unknown>;

  if (data["publisher_prefix"] !== undefined
    && ["CAN/CSA-", "CAN3-"].includes(strv(data["publisher_prefix"]) ?? "")) {
    return buildCanadianAdopted(data);
  }
  if ("adoption_number" in data) return buildAdoption(data, resolveForeign);
  if ("series_type" in data) return buildSeries(parsed);
  if ("cec_part" in data) return buildCec(parsed);
  if ("package_portion" in data) return buildPackage(parsed);
  if ("plus_separator" in data) return buildBundled(data);
  if (data["csa_code_part"] !== undefined) return buildCombinedFromParts(data);
  return buildSingle(parsed);
}

function buildPackage(data: Record<string, unknown>): Identifier {
  const baseData = { ...data };
  delete baseData["package_portion"];
  return new (ctor(PackageClass))({
    base: buildSingle(baseData as TreeObject),
    ...(data["package_portion"] !== undefined
      ? { package_materials: strv(data["package_portion"]) }
      : {}),
  }) as unknown as Identifier;
}

function parseAdoptionBase(
  adoptionOrg: string,
  baseStr: string,
  resolveForeign: ForeignResolver,
): Identifier {
  if (adoptionOrg.startsWith("ISO") || adoptionOrg.startsWith("CEI")) {
    return tryForeign("iso", baseStr, resolveForeign)!;
  }
  if (adoptionOrg.startsWith("IEC")) {
    return tryForeign("iec", baseStr, resolveForeign)!;
  }
  return tryForeign("iso", baseStr, resolveForeign) ?? tryForeign("iec", baseStr, resolveForeign)!;
}

function buildAdoption(data: Record<string, unknown>, resolveForeign: ForeignResolver): Identifier {
  let adoptionOrg = strv(data["adoption_org"]) ?? "";
  const adoptionNumber = strv(data["adoption_number"]) ?? "";
  const adoptionYear = strv(data["adoption_year"]) ?? "";
  if (data["iso_type"] !== undefined) adoptionOrg += ` ${strv(data["iso_type"])}`;
  const yearSep = strv(data["adoption_year_sep"]) ?? ":";
  const wrappedYear = adoptionYear.length === 2 ? `20${adoptionYear}` : adoptionYear;

  let base: Identifier;
  if (data["adoption_amendment"] !== undefined) {
    const baseStr = `${adoptionOrg} ${adoptionNumber}${yearSep}${wrappedYear}`;
    const amendmentYear = strv(data["adoption_amendment_year"]) ?? "";
    const wrappedAmendmentYear = amendmentYear.length === 2 ? `20${amendmentYear}` : amendmentYear;
    const amendmentStr = `${baseStr}/Amd ${strv(data["adoption_amendment"])}:${wrappedAmendmentYear}`;
    base = parseAdoptionBase(adoptionOrg, amendmentStr, resolveForeign);
  } else {
    let wrappedIdStr = `${adoptionOrg} ${adoptionNumber}${yearSep}${wrappedYear}`;
    if (adoptionOrg === "CEI/IEC") {
      wrappedIdStr = wrappedIdStr.replace("CEI/IEC", "IEC");
    }
    base = parseAdoptionBase(adoptionOrg, wrappedIdStr, resolveForeign);
  }

  const self: Record<string, unknown> = { base };
  if (data["reaffirmation_4digit"] !== undefined) {
    self["reaffirmation"] = strv(data["reaffirmation_4digit"]);
  } else if (data["reaffirmation_2digit"] !== undefined) {
    const two = strv(data["reaffirmation_2digit"]) ?? "";
    self["reaffirmation"] = Number(two) < 50 ? `20${two}` : `19${two}`;
  } else if (data["reaffirmation"] !== undefined) {
    const raw = data["reaffirmation"];
    self["reaffirmation"] = isObj(raw) ? strv((raw as TreeObject)["year"]) : strv(raw);
  }
  return new (ctor(CsaAdoptedClass))(self) as unknown as Identifier;
}

function buildCanadianAdopted(data: Record<string, unknown>): Identifier {
  const originalPrefix = strv(data["publisher_prefix"]);
  const wrappedData = { ...data };
  delete wrappedData["publisher_prefix"];

  let base: CsaIdentifier;
  if ("series_type" in wrappedData) {
    base = buildSeries(wrappedData as TreeObject);
    if (originalPrefix !== undefined) {
      (base as unknown as Record<string, unknown>)["publisher_prefix"] = originalPrefix;
    }
  } else if ("cec_part" in wrappedData) {
    base = buildCec(wrappedData as TreeObject);
    if (originalPrefix !== undefined) {
      (base as unknown as Record<string, unknown>)["publisher_prefix"] = originalPrefix;
    }
  } else {
    base = buildSingle(wrappedData as TreeObject);
    if (originalPrefix !== undefined) {
      (base as unknown as Record<string, unknown>)["publisher_prefix"] = originalPrefix;
    }
  }

  const self: Record<string, unknown> = { base };
  if (data["reaffirmation_4digit"] !== undefined) {
    self["reaffirmation"] = strv(data["reaffirmation_4digit"]);
  } else if (data["reaffirmation_2digit"] !== undefined) {
    const two = strv(data["reaffirmation_2digit"]) ?? "";
    self["reaffirmation"] = Number(two) < 50 ? `20${two}` : `19${two}`;
  }
  return new (ctor(CanadianAdoptedClass))(self) as unknown as Identifier;
}

// --- The prefix injection (parser.rb inject_publisher_prefix) ------------

/** The artifact-wire injection: the combined/bundled parts take the
 * prefix per position — the first part always, later ones only when
 * they spell their own publisher token, unless the comma form repeats
 * it — and plain hashes take it at the top level. */
function injectPublisherPrefix(hash: Record<string, unknown>, prefix: string): void {
  const parts = partArray(hash);
  if (parts.length > 0) {
    parts.forEach((part, index) => {
      if (index > 0 && part["part_has_publisher"] === undefined
        && hash["comma_separator"] === undefined) {
        return;
      }
      part["publisher_prefix"] = prefix;
    });
    return;
  }
  hash["publisher_prefix"] = prefix;
}

function setPublisherPrefix(obj: CsaIdentifier, prefix: string): void {
  const self = obj as unknown as Record<string, unknown>;
  self["publisher_prefix"] = prefix;
  const combined = self["identifiers"] as CsaIdentifier[] | undefined;
  if (combined !== undefined) {
    combined.forEach((part, index) => {
      const partSelf = part as unknown as Record<string, unknown>;
      if (index > 0 && partSelf["has_publisher"] !== true) return;
      partSelf["publisher_prefix"] = prefix;
    });
  }
  const base = self["base"] as CsaIdentifier | undefined;
  if (base !== undefined && combined === undefined) {
    setPublisherPrefix(base, prefix);
  }
}

function extractReaffirmation(wrappedInput: string): { year: string | undefined; was4digit: boolean; rest: string } {
  const m = /\(R(\d{2,4})\)/.exec(wrappedInput);
  if (m === null) return { year: undefined, was4digit: false, rest: wrappedInput };
  let year = m[1]!;
  const was4digit = year.length === 4;
  if (year.length === 2) {
    year = Number(year) < 50 ? `20${year}` : `19${year}`;
  }
  const rest = wrappedInput.replace(/\s*\(R\d{2,4}\)/, "");
  return { year, was4digit, rest };
}

function parseExternalStandard(input: string, resolveForeign: ForeignResolver): Identifier | undefined {
  if (/^(ISO\/IEC|ISO|IEC|CEI|CEI\/IEC)\s/.test(input)) {
    return tryForeign("iso", input.replace(/^CEI\/IEC/, "IEC"), resolveForeign);
  }
  // The catalogue also prints the IWA designation without the ISO
  // keyword ("CAN/CSA-IWA 18:17" beside "CAN/CSA-ISO IWA 18:17"); the
  // ISO parser wants the ISO/ prefix.
  if (/^IWA\s/.test(input)) {
    return tryForeign("iso", input.replace(/^IWA\s/, "ISO/IWA "), resolveForeign);
  }
  if (/^CISPR\s/.test(input)) {
    return tryForeign("iec", input, resolveForeign);
  }
  return undefined;
}

// --- Identifier.parse (identifier.rb) ------------------------------------------------------

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte — and so every
 * implementation instance carries its own pre-parse layer, with no
 * module-scope wire slot. */
export function makeCsaGrammarImplementation(
  parseWire: (body: string) => TreeObject,
  resolveForeign: ForeignResolver,
): FlavorImplementation {
  function parseTree(input: string): TreeObject {
    const normalized = normalizeCsa(input);
    const prefix = csaPublisherPrefix(normalized);
    const hash = flatten(parseWire(normalized)) as Record<string, unknown>;
    if (prefix !== undefined) injectPublisherPrefix(hash, prefix);
    return hash as TreeObject;
  }

  function tryParse(input: string, resolver: ForeignResolver): Identifier | undefined {
    try {
      return parseCsa(input, resolver);
    } catch {
      return undefined;
    }
  }

  function parseCsa(input: string, resolver: ForeignResolver): Identifier {
    if (input.startsWith("#")) {
      throw new Error(`Not a CSA identifier (comment): ${input}`);
    }
    if (/^CSA (Communities|Group|Learning|OnDemand|Update)/.test(input)) {
      throw new Error(`Not a CSA standard: ${input}`);
    }

    input = input.replaceAll("CEI/IEC", "IEC").replaceAll(/\bCEI\b/g, "IEC");

    // The BSI storefront's CSA/ASME dual designations are CSA-led
    // ("CSA B44.1-11/ASME A17.5:2011"); the ASME flavour owns the ASME-led
    // canonical (relaton-data-bsi#2, pubid-grammar#226).
    const csaAsme = /^(CSA .+?)\/(ASME .+)$/.exec(input);
    if (csaAsme !== null) {
      const asme = tryForeign("asme", `${csaAsme[2]}/${csaAsme[1]}`, resolver);
      if (asme !== undefined) return asme;
    }

    // CAN/ wrapper (Canadian adoption).
    if (input.startsWith("CAN/")) {
      const wrappedInput0 = input.replace(/^CAN\//, "");
      if (wrappedInput0.includes("+")
        || (wrappedInput0.includes("/") && /\s+CSA-/.test(wrappedInput0))
        || (wrappedInput0.includes("/") && (wrappedInput0.match(/CSA-/g) ?? []).length > 1)) {
        let normalized = wrappedInput0.replace(/^CSA-/, "CSA ");
        normalized = normalized.replaceAll("CAN/CSA-", "CSA ").replaceAll("CAN3-", "CSA ");
        normalized = normalized.replaceAll(/\s+/g, " ").trim();
        const result = buildTree(parseTree(normalized), resolver);
        setPublisherPrefix(result as CsaIdentifier, "CAN/CSA-");
        const rMatch = /\(R(\d{4})\)/.exec(wrappedInput0);
        if (rMatch !== null) {
          (result as unknown as Record<string, unknown>)["reaffirmation"] = rMatch[1];
        }
        return result;
      }

      const { year: reaffirmYear, was4digit, rest: stripped } = extractReaffirmation(wrappedInput0);
      const originalPrefix = stripped.startsWith("CSA-")
        ? "CSA-"
        : stripped.startsWith("CSA ")
          ? "CSA"
          : undefined;
      const normalized = stripped.replace(/^CSA-/, "CSA ");
      const base = parseCsa(normalized, resolver);
      const baseSelf = base as unknown as Record<string, unknown>;
      // Only the single-document types and CsaAdopted declare
      // publisher_prefix; the containers (Combined/Bundled/Package) keep
      // what the recursive parse already injected.
      if (base instanceof CsaSingleIdentifier || base instanceof (CsaAdoptedClass as unknown as Function)) {
        if (base instanceof (SeriesClass as unknown as Function)) {
          baseSelf["publisher_prefix"] = "CAN/CSA-";
        } else if (originalPrefix !== undefined) {
          baseSelf["publisher_prefix"] = originalPrefix;
        }
      }
      if (reaffirmYear !== undefined) {
        baseSelf["reaffirmation"] = reaffirmYear;
        baseSelf["original_reaffirmation_4digit"] = was4digit;
      }
      return new (ctor(CanadianAdoptedClass))({
        base,
        ...(reaffirmYear !== undefined ? { reaffirmation: reaffirmYear } : {}),
      }) as unknown as Identifier;
    }

    // CAN3- wrapper (historical).
    if (input.startsWith("CAN3-")) {
      const wrapped0 = input.replace(/^CAN3-/, "CSA ");
      const hasDashYear = /-\d{2}\b/.test(wrapped0);
      const { year: reaffirmYear, was4digit, rest: stripped } = extractReaffirmation(wrapped0);
      const base = parseCsa(stripped, resolver);
      const baseSelf = base as unknown as Record<string, unknown>;
      if (hasDashYear) {
        baseSelf["year_format"] = "dash";
        baseSelf["original_year_4digit"] = false;
      }
      if (base instanceof (SeriesClass as unknown as Function)) {
        baseSelf["publisher_prefix"] = "CAN3-";
        if (reaffirmYear !== undefined) {
          baseSelf["reaffirmation"] = reaffirmYear;
          baseSelf["original_reaffirmation_4digit"] = was4digit;
        }
        return base;
      }
      baseSelf["publisher_prefix"] = "CAN3-";
      if (reaffirmYear !== undefined) {
        baseSelf["reaffirmation"] = reaffirmYear;
        baseSelf["original_reaffirmation_4digit"] = was4digit;
      }
      return new (ctor(CanadianAdoptedClass))({
        base,
        ...(reaffirmYear !== undefined ? { reaffirmation: reaffirmYear } : {}),
      }) as unknown as Identifier;
    }

    // CSA adoption of international standards. The catalogue also drops
    // the ISO keyword from the IWA designation ("CSA IWA 18:17").
    if (/^CSA (ISO\/IEC|CEI\/IEC|CISPR|IEC|CEI|ISO|IWA)\s/.test(input)) {
      let wrapped = input.replace(/^CSA\s+/, "");
      const { year: reaffirmYear, rest: stripped } = extractReaffirmation(wrapped);
      wrapped = stripped;
      const shortYear = /:(\d{2})\b/.exec(wrapped);
      if (shortYear !== null) {
        const two = shortYear[1]!;
        const full = Number(two) < 50 ? `20${two}` : `19${two}`;
        wrapped = wrapped.replace(new RegExp(`:${two}\\b`), `:${full}`);
      }
      wrapped = wrapped.replace(
        /\/A(\d+)([:/-])(\d{2,4})\b/g,
        (_m, num: string, sep: string, year: string) => {
          const full = year.length === 2
            ? (Number(year) < 50 ? `20${year}` : `19${year}`)
            : year;
          return `/Amd ${num}${sep}${full}`;
        },
      );
      const base = parseExternalStandard(wrapped, resolver);
      if (base === undefined) {
        throw new Error(`Unparseable adopted standard: ${input}`);
      }
      return new (ctor(CsaAdoptedClass))({
        base,
        ...(reaffirmYear !== undefined ? { reaffirmation: reaffirmYear } : {}),
      }) as unknown as Identifier;
    }

    // Package identifiers.
    if (/\sPACKAGE\b/i.test(input)) {
      let baseInput: string | undefined;
      let packageMaterials: string | undefined;
      let materialsAfter = true;

      const after = /\sPACKAGE\s+[A-Z]/i.exec(input);
      const yearThen = /:(\d{2,4})(\s+[^P]+)\s+PACKAGE/i.exec(input);
      if (after !== null) {
        const idx = input.search(/\s+PACKAGE\s+/i);
        baseInput = input.slice(0, idx).trim();
        packageMaterials = input.slice(input.indexOf("PACKAGE", idx) + "PACKAGE".length).trim() === ""
          ? ""
          : input.slice(idx).replace(/^\s+PACKAGE\s+/i, "").trim();
        materialsAfter = true;
      } else if (yearThen !== null) {
        const yearMatch = /:\d{2,4}/.exec(input);
        if (yearMatch !== null) {
          if (/,\s+CSA/.test(input)) {
            const combinedMatch = /^(.+?)(\s+&[^P]+)\s+PACKAGE$/i.exec(input);
            if (combinedMatch !== null) {
              baseInput = combinedMatch[1]!.trim();
              packageMaterials = `${combinedMatch[2]!.trim()} Package`;
            } else {
              baseInput = input.slice(0, yearMatch.index + yearMatch[0].length);
              packageMaterials = input.slice(yearMatch.index + yearMatch[0].length).trim();
            }
          } else {
            baseInput = input.slice(0, yearMatch.index + yearMatch[0].length).trim();
            packageMaterials = input.slice(yearMatch.index + yearMatch[0].length).trim();
          }
          materialsAfter = false;
        }
      } else {
        const trailing = /^(.+?)\s+PACKAGE\s*$/i.exec(input);
        if (trailing !== null) {
          baseInput = trailing[1]!.trim();
          packageMaterials = "";
          materialsAfter = true;
        }
      }

      if (baseInput === undefined || baseInput === "") {
        // Fallback: parse incrementally.
        const tokens = input.split(/\s+/);
        let acc = "";
        for (const token of tokens) {
          if (/^PACKAGE$/i.test(token)) break;
          const testInput = acc === "" ? token : `${acc} ${token}`;
          if (tryParse(testInput, resolver) === undefined) break;
          acc = testInput;
        }
        baseInput = acc;
        if (baseInput !== "" && baseInput.length < input.length) {
          const materialsInput = input.slice(baseInput.length).trim();
          packageMaterials = materialsInput.replace(/\s+PACKAGE\s*$/i, "").trim();
          materialsAfter = packageMaterials !== "";
        }
      }

      if (baseInput === undefined || baseInput === "") {
        throw new Error(`Unparseable package base: ${input}`);
      }

      const base = parseCsa(baseInput, resolver);
      return new (ctor(PackageClass))({
        base,
        package_keyword: "PACKAGE",
        ...(packageMaterials !== undefined && packageMaterials !== ""
          ? { package_materials: packageMaterials }
          : {}),
        materials_after_keyword: materialsAfter,
      }) as unknown as Identifier;
    }

    // Plain path with parser-level normalization and prefix injection.
    const hasDashYear = /-\d{2}\b/.test(input);
    const result = buildTree(parseTree(input), resolver);
    const self = result as unknown as Record<string, unknown>;
    if (hasDashYear && self["year_format"] === undefined) {
      self["year_format"] = "dash";
    }
    return result;
  }

  return {
    parse(input: string): Identifier {
      return parseCsa(input, resolveForeign);
    },
  };
}

/** Parser#parse normalization (parser.rb): CONSOLIDATED, (R spacing,
 * CEI→IEC, CAN/CSA prefix folding. Runs in the injected lane
 * (implementation.ts) on both engines. */
export function normalizeCsa(input: string): string {
  let normalized = input.replaceAll(/\s*\(\s*CONSOLIDATED\s*\)\s*/g, " ");
  normalized = normalized.replaceAll(/\s*\bCONSOLIDATED\b\s*/g, " ");
  normalized = normalized.replaceAll(/(\S)\(R(\d{2,4})\)/g, "$1 (R$2)");
  normalized = normalized.replaceAll("CEI/IEC", "IEC");
  normalized = normalized.replaceAll(/\bCEI\b/g, "IEC");
  normalized = normalized.replaceAll("CAN/CSA-", "CSA ");
  normalized = normalized.replaceAll("CAN3-", "CSA ");
  normalized = normalized.replaceAll(/\s+/g, " ").trim();
  return normalized;
}

/** The original publisher prefix the normalized input printed. */
export function csaPublisherPrefix(normalized: string): string | undefined {
  if (normalized.startsWith("CAN/CSA-")) return "CAN/CSA-";
  if (normalized.startsWith("CAN3-")) return "CAN3-";
  if (normalized.startsWith("CSA ")) return "CSA";
  return undefined;
}
