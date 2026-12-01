/**
 * The lane keys (relaton/relaton-api-js#188): the `dated` / `undated` /
 * `all_parts` normalized keys that the corpus lanes and the consumers
 * index by. This module imports nothing, so a Cloudflare worker (no
 * `nodejs_compat`) can import `@pubid/pubid/dist/lane-keys.js` and derive
 * the keys from any identifier that a worker flavor entry returns.
 *
 * `norm` uppercases the canonical render and deletes spaces; `undated`
 * strips every colon-year not followed by a dash; `all_parts`
 * additionally strips the parsed part (with its subpart) — structurally,
 * never by guessing: a trailing "-05" that pubid did not parse as a part
 * is a date day, not a part, and stays.
 */

/** The lane keys of one identifier: the lookup lanes the corpus and the
 * consumers index by. */
export interface LaneKeys {
  /** The dated lane: the normalized canonical (uppercased, de-spaced). */
  dated: string;
  /** The undated lane: every colon-year not followed by a dash is gone
   * (base and supplement alike — one rule, no per-flavor casing). */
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

/**
 * The undated lane from a norm key: every `:?`-year not followed by a
 * dash is stripped — globally, base and supplement years alike. Ruby's
 * `gsub(/:?(?:19|20)\d{2}(?=[^-]*$)/, "")` verbatim.
 */
export function undatedNorm(normKey: string): string {
  return normKey.replace(/:?(?:19|20)\d{2}(?=[^-]*$)/g, "");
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
 * undated from the norm, all_parts from the parsed part and subpart. */
export function laneKeysFrom(canonical: string, components: Record<string, unknown>): LaneKeys {
  const dated = norm(canonical);
  const undated = undatedNorm(dated);
  return {
    dated,
    undated,
    all_parts: allPartsNorm(undated, structuralPart(components), structuralSubpart(components)),
  };
}

/** The lane keys of a parsed identifier: `laneKeysFrom(id.toHuman(),
 * id.toHash())`. Use it on the identifier that a worker flavor entry
 * (`dist/flavors/<flavor>/worker.js`) returns. */
export function laneKeysOf(identifier: LaneKeySource): LaneKeys {
  return laneKeysFrom(identifier.toHuman(), identifier.toHash());
}
