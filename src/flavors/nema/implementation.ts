import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { Publisher } from "../../model/component.js";
import { NemaStandard } from "./model.js";

/** The semantic delta over the artifact's wire shape (the port of
 * lib/pubid/nema/builder.rb). Pure — no `node:*` module, no engine
 * import — so both entries run the same delta over an injected parse lane. */

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// The separators are significant (the space " " and the colon are spelling
// facets), so this must not trim.
const strv = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = String(v);
  return s.length > 0 ? s : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

type Ctor = new (attrs?: Record<string, unknown>) => Identifier;

const SCALAR_FIELDS = [
  "number",
  "series",
  "series_separator",
  "year",
  "date_separator",
  "standard_keyword",
  "affirmation_kind",
  "affirmation_year",
] as const;

function extractAttributes(parsed: Record<string, unknown>): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  if (parsed["publisher"] !== undefined) {
    attrs["publisher"] = new Publisher({ body: strv(parsed["publisher"]) });
  }
  if (Array.isArray(parsed["copublishers"])) {
    const list = (parsed["copublishers"] as unknown[])
      .map((entry) => (isObj(entry) ? strv(entry["copublisher"]) : strv(entry)))
      .filter((v): v is string => v !== undefined)
      .map((body) => new Publisher({ body }));
    if (list.length > 0) attrs["copublishers"] = list;
  }
  for (const field of SCALAR_FIELDS) {
    if (parsed[field] !== undefined) attrs[field] = strv(parsed[field]);
  }
  return attrs;
}

export function buildNemaIdentifier(tree: Tree): Identifier {
  const parsed = flatten(tree) as Record<string, unknown>;
  return new (NemaStandard as unknown as Ctor)(extractAttributes(parsed));
}

export function makeNemaGrammarImplementation(
  parseWire: (input: string) => unknown,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildNemaIdentifier(parseWire(input) as Tree);
    },
  };
}
