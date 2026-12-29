/**
 * The lane keys (relaton/relaton-api-js#188): the `dated` / `undated` /
 * `all_parts` normalized keys that the corpus lanes and the consumers
 * index by. This module imports nothing, so a Cloudflare worker (no
 * `nodejs_compat`) can import `@pubid/pubid/dist/lane-keys.js` and derive
 * the keys from any identifier that a worker flavor entry returns.
 *
 * {@link laneKeysOf} follows the Ruby reference: `undated` is the render
 * without the year and the date (Ruby `exclude(:year)`), and `all_parts`
 * is the render without the parts and the edition keys (Ruby
 * `to_all_parts`). {@link laneKeysFrom} is the string rule for a record
 * that does not render again: it strips each delimited year, each parsed
 * dash-year and date, and the parsed part, never the digits of a
 * document number. {@link supplementUndatedNorm} is the query-time key of
 * a supplement: `undated` without the supplement years that Ruby keeps.
 */

/** The lane keys of one identifier: the lookup lanes the corpus and the
 * consumers index by. */
export interface LaneKeys {
  /** The dated lane: the normalized canonical (uppercased, de-spaced). */
  dated: string;
  /** The undated lane: the identifier without its year, its date and its
   * reaffirmation year (the edition, the version and the own year of a
   * bsi or cen_cenelec supplement stay). */
  undated: string;
  /** The all-parts lane: the identifier without its year, its parts and
   * its edition keys. */
  all_parts: string;
}

/** The surface of a parsed identifier that the lane keys read. */
export interface LaneKeySource {
  /** The canonical human render. */
  toHuman(): string;
  /** The canonical component record (the wire shape). */
  toHash(): Record<string, unknown>;
  laneCanonical?(): string;
  fromHash?(hash: Record<string, unknown>): LaneKeySource;
}

/** Ruby Regexp.escape, for the all-parts strip of an arbitrary part. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The dated lane: the canonical render uppercased and de-spaced. Ruby's
 * `canonical.upcase.delete(" ")` — exactly the space character is
 * deleted, not every whitespace run.
 */
export function norm(canonical: string): string {
  return canonical.toUpperCase().replaceAll(" ", "");
}

const DELIMITED_YEAR = /(?::(?:19|20)\d{2}|\((?:\d{1,2}\/|R)?(?:19|20)\d{2}\))(?![0-9])(?=[^-]*$)/g;

const YEAR = /^(?:(?:19|20)\d{2}|\d{2})$/;

const DATE = /^\d{4,8}$/;

const YEAR_KEYS: readonly string[] = ["year", "date"];

const PART_KEYS: readonly string[] = ["part", "subpart", "parts"];

const EDITION_KEYS: readonly string[] = ["date", "year", "edition", "version"];

const YEAR_IS_IDENTITY: ReadonlySet<string> = new Set(["arxiv", "eu", "ogc"]);

const EDITION_KEYS_BY_FLAVOR: Readonly<Record<string, readonly string[]>> = {
  "3gpp": [...EDITION_KEYS, "release"],
  amca: [...EDITION_KEYS, "reaffirmed", "revision"],
  arxiv: ["edition", "version"],
  eu: ["edition", "version"],
  ieee: [...EDITION_KEYS, "revision", "rev_sep", "rev_bare", "reaffirmed", "edition_month"],
  nist: [...EDITION_KEYS, "update", "update_component"],
  ogc: ["revision"],
};

const YEAR_COMPANION_KEYS: Readonly<Record<string, readonly string[]>> = {
  aami: ["reaffirmation"],
  amca: ["reaffirmed"],
  ansi: ["date_separator"],
  api: ["reaffirmation"],
  ashrae: ["reaffirmed"],
  asme: ["reaffirmation"],
  bsi: ["reaffirmation_year"],
  // The gem's clear_year also nils the year-derived metadata, and
  // clear_reaffirmation drops the (Ryyyy) spell on :year.
  csa: ["year_format", "year_prefix", "original_year_4digit", "french", "reaffirmation", "original_reaffirmation_4digit"],
  ieee: ["month", "day", "edition_month", "reaffirmed"],
  // The ISO reaffirmation marker ("(R07)"): reaffirmation_attributes.
  iso: ["reaffirmation_year"],
  sae: ["reaffirmation"],
};

const YEAR_WIRE_ALIASES_BY_TYPE: Readonly<Record<string, readonly string[]>> = {
  "pubid:iec:sheet-identifier": ["sheet_year"],
};

const SUPPLEMENT_DATE_KEYS_BY_TYPE: Readonly<Record<string, readonly string[]>> = {
  "pubid:bsi:amendment": YEAR_KEYS,
  "pubid:bsi:corrigendum": YEAR_KEYS,
  "pubid:cencenelec:amendment": YEAR_KEYS,
  "pubid:cencenelec:corrigendum": YEAR_KEYS,
};

const SUPPLEMENT_LIST_KEY_BY_FLAVOR: Readonly<Record<string, string>> = {
  evs: "supplements",
};

const IEEE_REAFFIRMATION_PARENTHETICAL = /^R\d{4}(?:,\s*R\d{4})*$/;

const OASIS_DECOMPOSITION_KEYS: readonly string[] = ["number", "version", "stage", "part", "label"];

const UNRENDERED_VALUE = /\b(?:undefined|null)\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== undefined && value !== null && typeof value === "object" && !Array.isArray(value);
}

function flavorOf(record: Record<string, unknown>): string | undefined {
  const type = record["_type"];
  return typeof type === "string" ? type.split(":")[1] : undefined;
}

function companionKeys(flavor: string | undefined, record: Record<string, unknown>, keys: readonly string[]): string[] {
  const companions: string[] = [];
  if (flavor === undefined) return companions;
  if (keys.includes("year") || keys.includes("date")) companions.push(...(YEAR_COMPANION_KEYS[flavor] ?? []));
  if (keys.includes("year")) companions.push(...(YEAR_WIRE_ALIASES_BY_TYPE[String(record["_type"])] ?? []));
  if (flavor === "sae" && keys.includes("part") && isPresent(record["part"])) companions.push("revision");
  if (flavor === "oasis" && keys.some((key) => OASIS_DECOMPOSITION_KEYS.includes(key))) companions.push("original");
  if (flavor === "ieee" && keys.includes("parts")) companions.push("separators");
  if (flavor === "ieee" && keys.includes("year") && isReaffirmationParenthetical(record["parenthetical_content"])) {
    companions.push("parenthetical_content");
  }
  if (flavor === "nema" && keys.includes("year") && isPresent(record["affirmation_year"])) {
    companions.push("affirmation_kind", "affirmation_year");
  }
  return companions;
}

function ownExcludedKeys(record: Record<string, unknown>, keys: readonly string[]): readonly string[] {
  const type = record["_type"];
  const supplementDateKeys = typeof type === "string" ? SUPPLEMENT_DATE_KEYS_BY_TYPE[type] : undefined;
  return supplementDateKeys === undefined ? keys : keys.filter((key) => !supplementDateKeys.includes(key));
}

function isReaffirmationParenthetical(value: unknown): boolean {
  return typeof value === "string" && IEEE_REAFFIRMATION_PARENTHETICAL.test(value);
}

function withoutKeys(
  record: Record<string, unknown>,
  keys: readonly string[],
  isSupplementYearKept: boolean,
): Record<string, unknown> {
  const flavor = flavorOf(record);
  const ownKeys = isSupplementYearKept ? ownExcludedKeys(record, keys) : keys;
  const excluded = new Set([...ownKeys, ...companionKeys(flavor, record, ownKeys)]);
  const supplementListKey = flavor === undefined || isSupplementYearKept ? undefined : SUPPLEMENT_LIST_KEY_BY_FLAVOR[flavor];
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(record)) {
    if (excluded.has(name)) continue;
    if (name === supplementListKey) {
      result[name] = withoutSupplementListKeys(value, keys);
      continue;
    }
    // CSA's clear_year stops at the wrapper: the bundled members keep
    // their years, so their recursion drops the year keys entirely;
    // every other nested record (the base chain included) strips on.
    result[name] = flavor === "csa" && name === "bundled_with"
      ? withoutKeysNested(value, keys.filter((key) => key !== "year" && key !== "date"), isSupplementYearKept)
      : withoutKeysNested(value, keys, isSupplementYearKept);
  }
  return result;
}

function withoutSupplementListKeys(supplements: unknown, keys: readonly string[]): unknown {
  if (!Array.isArray(supplements)) return supplements;
  return supplements.map((supplement) =>
    isRecord(supplement)
      ? Object.fromEntries(Object.entries(supplement).filter(([name]) => !keys.includes(name)))
      : supplement,
  );
}

function withoutKeysNested(value: unknown, keys: readonly string[], isSupplementYearKept: boolean): unknown {
  if (Array.isArray(value)) return value.map((item) => withoutKeysNested(item, keys, isSupplementYearKept));
  if (isRecord(value)) {
    if (typeof value["_type"] === "string") return withoutKeys(value, keys, isSupplementYearKept);
    // A relation edge ({type, targets}) carries no _type: descend into
    // its targets so the strip reaches the relation-stated members too.
    if (Array.isArray(value["targets"])) {
      return { ...value, targets: withoutKeysNested(value["targets"], keys, isSupplementYearKept) };
    }
  }
  return value;
}

function undatedKeys(components: Record<string, unknown>): readonly string[] {
  const flavor = flavorOf(components);
  return flavor !== undefined && YEAR_IS_IDENTITY.has(flavor) ? [] : YEAR_KEYS;
}

function allPartsKeys(components: Record<string, unknown>): readonly string[] {
  const flavor = flavorOf(components);
  return [...PART_KEYS, ...((flavor !== undefined ? EDITION_KEYS_BY_FLAVOR[flavor] : undefined) ?? EDITION_KEYS)];
}

/**
 * The undated lane from a norm key: every delimited year not followed by
 * a dash is stripped — globally, base and supplement years alike. A year
 * is delimited when a colon introduces it (`:2015`) or when it is a whole
 * parenthesized date (`(2001)`, `(10/2019)`, the reaffirmation
 * `(R2020)`). No digit continues the year, and a bare digit run is never
 * a year: `ISO19115`, `RFC2045` and `IEC62019` stay whole.
 */
export function undatedNorm(normKey: string): string {
  return normKey.replace(DELIMITED_YEAR, "");
}

/** The years that the parse gives: the identifier's own, then each
 * base's (a supplement keeps its base year on the base record). */
function parsedYears(components: Record<string, unknown>): string[] {
  if (undatedKeys(components).length === 0) return [];
  const years: string[] = [];
  let record: unknown = components;
  while (isRecord(record)) {
    const year = yearText(record["year"]);
    if (year !== undefined && YEAR.test(year)) years.push(year);
    const date = record["date"];
    if (typeof date === "string" && DATE.test(date)) years.push(date);
    record = record["base"];
  }
  return years;
}

/** Each parsed year's first `-<year>` (the IEEE `802.3-2015/COR.1-2017`
 * form) stripped from the dated key. No digit and no colon continues
 * the match, so `11073-20101` and a part equal to the year
 * (`ISO 8000-2019:2019`) stay. */
function stripParsedDashYears(dated: string, years: string[]): string {
  return [...new Set(years)].reduce((key, year) => stripDashYear(key, year), dated);
}

function stripDashYear(key: string, year: string): string {
  if (year.length !== 2) return key.replace(new RegExp(`-${year}(?![0-9:])`), "");
  const twoDigitYear = new RegExp(`-${year}(?![0-9:.])`, "g");
  const last = [...key.matchAll(twoDigitYear)].at(-1);
  return last?.index === undefined ? key : key.slice(0, last.index) + key.slice(last.index + last[0].length);
}

function yearText(raw: unknown): string | undefined {
  if (typeof raw === "number") return String(raw);
  return facetText(raw);
}

function stripTrailingSegment(undated: string, segment: string): string | undefined {
  const digitBoundary = /[0-9]$/.test(segment) ? "(?![0-9])" : "";
  const pattern = new RegExp(
    `-${escapeRegExp(segment.toUpperCase())}${digitBoundary}(?=[^-]*$)`,
  );
  return pattern.test(undated) ? undated.replace(pattern, "") : undefined;
}

/**
 * The all-parts lane from an undated key: the first `-<part>-<subpart>`
 * (when a subpart is given), else the first `-<part>`, that is not
 * followed by a dash is stripped. A segment that ends in a digit never
 * continues into a digit, so part `1` does not match the start of `-10`;
 * a letter suffix that norm glued on (`ED1`, `RLV`) does not block the
 * strip. A blank part strips nothing.
 */
export function allPartsNorm(undated: string, part?: string, subpart?: string): string {
  if (part === undefined || part === "") return undated;
  if (subpart !== undefined && subpart !== "") {
    const stripped = stripTrailingSegment(undated, `${part}-${subpart}`);
    if (stripped !== undefined) return stripped;
  }
  return stripTrailingSegment(undated, part) ?? undated;
}

function facetText(raw: unknown): string | undefined {
  if (typeof raw === "string") return raw;
  if (raw !== undefined && raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    const value = (raw as Record<string, unknown>)["value"];
    if (typeof value === "string") return value;
    if (typeof value === "number") return String(value);
  }
  return undefined;
}

function isPresent(value: unknown): boolean {
  return value !== undefined && value !== null;
}

/** The component record that carries the structural part: the
 * identifier's own, else its base's. */
function partRecord(components: Record<string, unknown>): Record<string, unknown> | undefined {
  if (isPresent(components["part"])) return components;
  const base = components["base"];
  if (isPresent(base) && typeof base === "object" && !Array.isArray(base)) {
    return base as Record<string, unknown>;
  }
  return undefined;
}

/**
 * The structural part of a canonical component record: the identifier's
 * own `part` facet, else the base's (Ruby's `id.part || id.base&.part`).
 * A part facet is either a string or a typed record carrying `value`
 * (the NIST lettered parts); anything else is no part.
 */
export function structuralPart(components: Record<string, unknown>): string | undefined {
  const record = partRecord(components);
  return record === undefined ? undefined : facetText(record["part"]);
}

function partsList(components: Record<string, unknown>): string[] {
  const parts = components["parts"];
  return Array.isArray(parts) ? parts.filter((part): part is string => typeof part === "string" && part !== "") : [];
}

function stripPartsList(undated: string, parts: string[]): string {
  const segment = escapeRegExp(`-${parts.join("-")}`.toUpperCase());
  const digitBoundary = /[0-9]$/.test(segment) ? "(?![0-9])" : "";
  return undated.replace(new RegExp(`${segment}${digitBoundary}`), "");
}

function allPartsFrom(undated: string, components: Record<string, unknown>): string {
  const part = structuralPart(components);
  if (part !== undefined) return allPartsNorm(undated, part, structuralSubpart(components));
  const parts = partsList(components);
  return parts.length === 0 ? undated : stripPartsList(undated, parts);
}

function structuralSubpart(components: Record<string, unknown>): string | undefined {
  const record = partRecord(components);
  return record === undefined ? undefined : facetText(record["subpart"]);
}

/** The lane keys for an already-canonical record: norm from the render,
 * undated from the norm and the parsed year, all_parts from the parsed
 * part and subpart. */
export function laneKeysFrom(canonical: string, components: Record<string, unknown>): LaneKeys {
  const dated = norm(canonical);
  const undated = undatedNorm(stripParsedDashYears(dated, parsedYears(components)));
  return {
    dated,
    undated,
    all_parts: allPartsFrom(undated, components),
  };
}

/** The form the lane keys of an identifier read: its `laneCanonical()`
 * when the flavor gives one (tgpp: `3GPP TR 21.905:REL-10/10.0.0`),
 * else its canonical render. */
export function laneCanonicalOf(identifier: LaneKeySource): string {
  return identifier.laneCanonical?.() ?? identifier.toHuman();
}

/** The lane keys of a parsed identifier, by the Ruby rule: `dated` is the
 * norm of its lane canonical; `undated` is the norm of the identifier
 * without its year, date and reaffirmation year (Ruby `exclude(:year)`;
 * ogc and eu keep the year, which is a part of their number; a bsi or
 * cen_cenelec amendment or corrigendum keeps its own year, as the gem's
 * `supplement_date_attributes` say); `all_parts` is the norm of the
 * identifier without its parts and its edition keys (Ruby `to_all_parts`,
 * with the flavor's `all_parts_edition_keys`). The identifier renders
 * again through its `fromHash`. When it has none, or when its component
 * record does not render the same canonical again, the keys come from
 * {@link laneKeysFrom}. Use it on the identifier that a worker flavor
 * entry (`dist/flavors/<flavor>/worker.js`) returns. */
export function laneKeysOf(identifier: LaneKeySource): LaneKeys {
  const canonical = laneCanonicalOf(identifier);
  const components = identifier.toHash();
  return rebuiltLaneKeys(identifier, canonical, components) ?? laneKeysFrom(canonical, components);
}

/**
 * The `undated` key with the supplement years also stripped: the key of a
 * bsi or cen_cenelec amendment or corrigendum, or of an evs identifier with
 * supplements, without the own years that {@link laneKeysOf} keeps.
 * `EN 13250:2000/A1:2005` and the query form `EN 13250/A1` both give
 * `EN13250/A1`; `BS 7671:2018+A2:2022` gives `BS7671+A2`. A corrigendum of
 * an amendment keeps its own face (`EN 13250:2000/A1:2005/AC:2006` gives
 * `EN13250/A1/AC`). It returns `undefined` when the identifier has no such
 * supplement (an iso or iec amendment, a bsi addendum): then the caller
 * uses `undated`. The identifier renders again through its `fromHash`; when
 * it cannot, the key comes from the string rule of {@link laneKeysFrom},
 * which strips every delimited year. Use it on the identifier that a worker
 * flavor entry returns.
 */
export function supplementUndatedNorm(identifier: LaneKeySource): string | undefined {
  const components = identifier.toHash();
  if (!hasOwnYearSupplement(components)) return undefined;
  const canonical = laneCanonicalOf(identifier);
  const renders = guardedRenders(identifier, canonical, components, (renderWithout) => [
    renderWithout(undatedKeys(components), false),
  ]);
  const [render] = renders ?? [];
  return render === undefined ? laneKeysFrom(canonical, components).undated : norm(render);
}

function hasOwnYearSupplement(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasOwnYearSupplement);
  if (!isRecord(value)) return false;
  const type = value["_type"];
  if (typeof type === "string" && SUPPLEMENT_DATE_KEYS_BY_TYPE[type] !== undefined) return true;
  const flavor = flavorOf(value);
  const supplementListKey = flavor === undefined ? undefined : SUPPLEMENT_LIST_KEY_BY_FLAVOR[flavor];
  if (supplementListKey !== undefined) {
    const supplements = value[supplementListKey];
    if (Array.isArray(supplements) && supplements.length > 0) return true;
  }
  return Object.values(value).some(hasOwnYearSupplement);
}

type RenderWithout = (keys: readonly string[], isSupplementYearKept?: boolean) => string;

/** The renders that `select` asks for, or `undefined` when the identifier
 * does not render its canonical again, a render prints an unrendered
 * value, a render norms to the empty key, or the rebuild throws. */
function guardedRenders(
  identifier: LaneKeySource,
  canonical: string,
  components: Record<string, unknown>,
  select: (renderWithout: RenderWithout) => string[],
): string[] | undefined {
  const rebuild = identifier.fromHash;
  if (rebuild === undefined) return undefined;
  const renderWithout: RenderWithout = (keys, isSupplementYearKept = true) =>
    laneCanonicalOf(
      rebuild.call(identifier, keys.length === 0 ? components : withoutKeys(components, keys, isSupplementYearKept)),
    );
  try {
    if (renderWithout([]) !== canonical) return undefined;
    const renders = select(renderWithout);
    const isReduction = renders.every((render) => !hasUnrenderedValue(canonical, render) && norm(render) !== "");
    return isReduction ? renders : undefined;
  } catch {
    return undefined;
  }
}

function rebuiltLaneKeys(
  identifier: LaneKeySource,
  canonical: string,
  components: Record<string, unknown>,
): LaneKeys | undefined {
  const renders = guardedRenders(identifier, canonical, components, (renderWithout) => [
    renderWithout(undatedKeys(components)),
    renderWithout([...undatedKeys(components), ...allPartsKeys(components)]),
  ]);
  if (renders === undefined) return undefined;
  const [undatedRender, allPartsRender] = renders as [string, string];
  return {
    dated: norm(canonical),
    undated: norm(undatedRender),
    all_parts: norm(allPartsRender),
  };
}

function hasUnrenderedValue(canonical: string, render: string): boolean {
  return UNRENDERED_VALUE.test(render) && !UNRENDERED_VALUE.test(canonical);
}
