/**
 * The lane keys (relaton/relaton-api-js#188): the `dated` / `undated` /
 * `all_parts` normalized keys that the corpus lanes and the consumers
 * index by. This module imports nothing, so a Cloudflare worker (no
 * `nodejs_compat`) can import `@pubid/pubid/dist/lane-keys.js` and derive
 * the keys from any identifier that a worker flavor entry returns.
 *
 * `norm` uppercases the canonical render and deletes spaces; `undated`
 * strips every delimited year (a colon-year or a parenthesized date) not
 * followed by a dash, plus every dash-year that the parse marks as a
 * year — never the digits of a document number; `all_parts`
 * additionally strips the parsed part (with its subpart) — structurally,
 * never by guessing: a trailing "-05" that pubid did not parse as a part
 * is a date day, not a part, and stays.
 */

/** The lane keys of one identifier: the lookup lanes the corpus and the
 * consumers index by. */
export interface LaneKeys {
  /** The dated lane: the normalized canonical (uppercased, de-spaced). */
  dated: string;
  /** The undated lane: every colon-year and parenthesized date not
   * followed by a dash is gone (base and supplement alike — one rule, no
   * per-flavor casing), and so is every dash-year that the parse marks
   * as a year. The digits of a document number always stay. */
  undated: string;
  /** The all-parts lane: the parsed part (and subpart) stripped from the
   * undated lane. Structural only — an unparsed trailing "-N" is never a
   * part. */
  all_parts: string;
}

/** The surface of a parsed identifier that the lane keys read. */
export interface LaneKeySource {
  /** The canonical human render. */
  toHuman(): string;
  /** The canonical component record (the wire shape). */
  toHash(): Record<string, unknown>;
  laneCanonical?(): string;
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

const YEAR = /^(?:19|20)\d{2}$/;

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
  const years: string[] = [];
  let record: unknown = components;
  while (record !== undefined && record !== null && typeof record === "object" && !Array.isArray(record)) {
    const year = yearText((record as Record<string, unknown>)["year"]);
    if (year !== undefined && YEAR.test(year)) years.push(year);
    record = (record as Record<string, unknown>)["base"];
  }
  return years;
}

/** Each parsed year's first `-<year>` (the IEEE `802.3-2015/COR.1-2017`
 * form) stripped from the dated key. No digit and no colon continues
 * the match, so `11073-20101` and a part equal to the year
 * (`ISO 8000-2019:2019`) stay. */
function stripParsedDashYears(dated: string, years: string[]): string {
  return years.reduce((key, year) => key.replace(new RegExp(`-${year}(?![0-9:])`), ""), dated);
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
    all_parts: allPartsNorm(undated, structuralPart(components), structuralSubpart(components)),
  };
}

/** The form the lane keys of an identifier read: its `laneCanonical()`
 * when the flavor gives one (tgpp: `3GPP TR 21.905:REL-10/10.0.0`),
 * else its canonical render. */
export function laneCanonicalOf(identifier: LaneKeySource): string {
  return identifier.laneCanonical?.() ?? identifier.toHuman();
}

/** The lane keys of a parsed identifier:
 * `laneKeysFrom(laneCanonicalOf(id), id.toHash())`. Use it on the
 * identifier that a worker flavor entry (`dist/flavors/<flavor>/worker.js`)
 * returns. */
export function laneKeysOf(identifier: LaneKeySource): LaneKeys {
  return laneKeysFrom(laneCanonicalOf(identifier), identifier.toHash());
}
