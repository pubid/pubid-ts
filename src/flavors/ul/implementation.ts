import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { Publisher } from "../../model/component.js";
import { UlStandard } from "./model.js";

/** The semantic delta over the artifact's wire shape (the port of
 * lib/pubid/ul/builder.rb). Pure — no `node:*` module, no engine
 * import — so both entries run the same delta over an injected parse lane. */

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const strv = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = String(v);
  return s.length > 0 ? s : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

type Ctor = new (attrs?: Record<string, unknown>) => Identifier;

function extractAttributes(parsed: Record<string, unknown>): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  // The publisher is the mark the designation prints: UL, or ULC for the UL
  // Canada standards the BSI storefront resells (pubid#930).
  if (parsed["publisher"] !== undefined) {
    attrs["publisher"] = new Publisher({ body: strv(parsed["publisher"]) });
  }
  if (parsed["number"] !== undefined) attrs["number"] = strv(parsed["number"]);
  if (parsed["year"] !== undefined) attrs["year"] = strv(parsed["year"]);
  return attrs;
}

export function buildUlIdentifier(tree: Tree): Identifier {
  const parsed = flatten(tree) as Record<string, unknown>;
  return new (UlStandard as unknown as Ctor)(extractAttributes(parsed));
}

export function makeUlGrammarImplementation(
  parseWire: (input: string) => unknown,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildUlIdentifier(parseWire(input) as Tree);
    },
  };
}
