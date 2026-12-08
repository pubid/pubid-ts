/**
 * The parse surface (pubid/pubid-ts#226): one entry point per parse
 * concern, exported from the package root so consumers — relaton-api-js
 * first (their #176/#182/#165) — can drop their internal derivation:
 *
 * - {@link parse} — the structured components per parse (every facet,
 *   typed, per the wire shape) plus the canonical render and the lane
 *   keys, in one result;
 * - {@link render} — the canonical human form;
 * - {@link laneKeys} — the `dated` / `undated` / `all_parts` normalized
 *   keys mirroring the corpus lanes, with the `norm` /
 *   `undatedNorm` / `allPartsNorm` derivation helpers;
 * - {@link parseOk} — the boolean verdict helper, with {@link ParseError}
 *   surfaced as the failure class.
 *
 * Parity law: every derivation mirrors the Ruby reference exactly. The
 * lane semantics are the ones the corpus lanes pin (the same the Ruby
 * key generator applies): `norm` uppercases the canonical render and
 * deletes spaces; `undated` strips every delimited year (a colon-year or
 * a parenthesized date) not followed by a dash, plus every dash-year that
 * the parse marks as a year, and never the digits of a document
 * number; `all_parts` additionally strips the parsed part — structurally,
 * never by guessing (a trailing "-05" that pubid did not parse as a
 * part is a date day, not a part, and stays).
 */
import type { FlavorImplementation } from "./conformance/implementation.js";
import { grammarImplementation } from "./flavors/index.js";
import { corpusModeImplementation } from "./implementations/corpus-mode.js";
import { loadBundledCorpus } from "./corpus/artifact.js";
import { laneCanonicalOf, laneKeysFrom, structuralPart, type LaneKeys } from "./lane-keys.js";

export {
  norm,
  undatedNorm,
  allPartsNorm,
  structuralPart,
  laneKeysFrom,
  laneKeysOf,
  laneCanonicalOf,
} from "./lane-keys.js";
export type { LaneKeys, LaneKeySource } from "./lane-keys.js";

/** The failure class of the parse surface: every rejected input and
 * unknown flavor raises this (wrapped engine errors ride as `cause`). */
export class ParseError extends Error {
  /** The rejected input. */
  readonly input: string;
  /** The flavor the parse ran under, when one was named. */
  readonly flavor: string | undefined;

  constructor(message: string, opts: { input: string; flavor?: string; cause?: unknown }) {
    super(message, opts.cause !== undefined ? { cause: opts.cause } : undefined);
    this.name = "ParseError";
    this.input = opts.input;
    this.flavor = opts.flavor;
  }
}

/** One successful parse: the structured components, the canonical render
 * and the lane keys, per the export contract of pubid-ts#226. */
export interface ParseResult {
  /** The flavor the parse ran under. */
  flavor: string;
  /** The input as given. */
  input: string;
  /** The canonical human spelling (the normalized render). */
  canonical: string;
  /** The URN; undefined when the flavor emits none. */
  urn?: string;
  /** The structured components — the reference's own canonical toHash
   * record (the wire shape), every facet typed per the corpus schema. */
  components: Record<string, unknown>;
  /** The year facet, string-normalized; undefined when undated. */
  year?: string;
  /** The structural part: the identifier's own part facet, else the
   * base identifier's (amendments and corrigenda inherit it). */
  part?: string;
  /** The dated / undated / all_parts lane keys. */
  keys: LaneKeys;
}

/** Memoized corpus-mode implementations for the flavors whose grammar is
 * not ported yet (currently adobe — sae joined the generated substrate
 * in wave 5 batch 2, retiring the lookup tier as its first parse lane):
 * they parse over the bundled corpus, loaded lazily — the grammar
 * flavors never touch it. */
let bundledCorpusImplementations: Map<string, FlavorImplementation> | undefined;

function corpusImplementation(flavor: string): FlavorImplementation | undefined {
  if (bundledCorpusImplementations === undefined) {
    const corpus = loadBundledCorpus();
    bundledCorpusImplementations = new Map(
      [...corpus.flavors].map(([name, payloads]) => [
        name,
        corpusModeImplementation(payloads.cases),
      ]),
    );
  }
  return bundledCorpusImplementations.get(flavor);
}

function implementationFor(flavor: string): FlavorImplementation {
  const grammar = grammarImplementation(flavor);
  if (grammar !== undefined) return grammar;
  const corpus = corpusImplementation(flavor);
  if (corpus !== undefined) return corpus;
  throw new ParseError(`unknown flavor: ${flavor}`, { input: "", flavor });
}

/** The year facet of a component record, string-normalized. */
function structuralYear(components: Record<string, unknown>): string | undefined {
  const year = components["year"];
  if (typeof year === "string") return year;
  if (typeof year === "number") return String(year);
  return undefined;
}

/**
 * Parse one identifier: the structured components per parse, the
 * canonical render, the URN and the lane keys in one result. Rejections
 * raise {@link ParseError} — the surfaced failure class the verdict
 * helper {@link parseOk} folds to `false`.
 *
 * The flavor must be named: grammar-ported flavors parse open-endedly;
 * the rest resolve over the bundled corpus (the same coverage the
 * conformance surface offers). URN spellings parse where the reference
 * implements a URN parser.
 */
export function parse(input: string, flavor: string): ParseResult {
  let identifier;
  try {
    identifier = implementationFor(flavor).parse(input);
  } catch (cause) {
    // Unknown-flavor ParseErrors carry no input (implementationFor sees
    // only the flavor) - rebuild with the input, preserving the cause.
    if (cause instanceof ParseError) {
      throw new ParseError(cause.message, { input, flavor, cause });
    }
    throw new ParseError(`cannot parse ${JSON.stringify(input)} as ${flavor}`, {
      input,
      flavor,
      cause,
    });
  }
  const canonical = identifier.toHuman();
  const urn = identifier.toUrn();
  const components = identifier.toHash();
  const year = structuralYear(components);
  const part = structuralPart(components);
  return {
    flavor,
    input,
    canonical,
    ...(urn !== undefined ? { urn } : {}),
    components,
    ...(year !== undefined ? { year } : {}),
    ...(part !== undefined ? { part } : {}),
    keys: laneKeysFrom(laneCanonicalOf(identifier), components),
  };
}

/**
 * The verdict helper: true when the input parses under the flavor, false
 * when it is rejected (the citation-validation primitive — never an
 * exception path).
 */
export function parseOk(input: string, flavor: string): boolean {
  try {
    parse(input, flavor);
    return true;
  } catch {
    return false;
  }
}

/**
 * The canonical render: the normalized human form of one identifier.
 * Rejections raise {@link ParseError}.
 */
export function render(input: string, flavor: string): string {
  return parse(input, flavor).canonical;
}

/**
 * The lane keys of one identifier: `dated` / `undated` / `all_parts`,
 * derived through the full parse — the corpus lane semantics (see
 * {@link norm}, {@link undatedNorm}, {@link allPartsNorm}). Rejections
 * raise {@link ParseError}.
 */
export function laneKeys(input: string, flavor: string): LaneKeys {
  return parse(input, flavor).keys;
}
