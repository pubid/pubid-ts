import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { Publisher } from "../../model/component.js";
import {
  AiaMilitaryStandard,
  AiaPartStandard,
  AiaReport,
  AiaSpecification,
} from "./model.js";

/** The semantic delta over the artifact's wire shape (the port of
 * lib/pubid/aia/builder.rb). Pure — no `node:*` module, no engine
 * import — so both entries run the same delta over an injected parse lane.
 *
 * The series token drives the type dispatch — "MS" is a military
 * standard, "AIA"/"SGC" a specification, and every other series a part
 * standard — so the tree needs no separate type marker. */

// The separators are significant (series_separator is the space of the
// spaced "NAS 1149" face; revision_marker the glued "Rev"), so this must
// not trim.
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
  "series",
  "series_separator",
  "number",
  "dash_number",
  "style",
  "range_end",
  "revision",
  "revision_marker",
  "report_series",
] as const;

function selectClass(parsed: Record<string, unknown>): Ctor {
  if (parsed["report_series"] !== undefined) {
    return AiaReport as unknown as Ctor;
  }
  switch (strv(parsed["series"])) {
    case "MS":
      return AiaMilitaryStandard as unknown as Ctor;
    case "AIA":
    case "SGC":
      return AiaSpecification as unknown as Ctor;
    default:
      return AiaPartStandard as unknown as Ctor;
  }
}

function extractAttributes(parsed: Record<string, unknown>): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  // One co-publisher captures per joint face ("AIA/NAS 979"); the
  // inherited collection carries it.
  const copublisher = strv(parsed["copublisher"]);
  if (copublisher !== undefined) attrs["copublishers"] = [new Publisher({ body: copublisher })];
  for (const field of SCALAR_FIELDS) {
    if (parsed[field] !== undefined) attrs[field] = strv(parsed[field]);
  }
  return attrs;
}

export function buildAiaIdentifier(tree: Tree): Identifier {
  const parsed = flatten(tree) as Record<string, unknown>;
  return new (selectClass(parsed))(extractAttributes(parsed));
}

export function makeAiaGrammarImplementation(
  parseWire: (input: string) => unknown,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildAiaIdentifier(parseWire(input) as Tree);
    },
  };
}
