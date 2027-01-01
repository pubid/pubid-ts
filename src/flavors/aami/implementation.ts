import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { Publisher } from "../../model/component.js";
import { AamiStandard, type AamiAmendment } from "./model.js";

/** The semantic delta over the artifact's wire shape (the port of
 * lib/pubid/aami/builder.rb). Pure — no `node:*` module, no engine
 * import — so both entries run the same delta over an injected parse lane. */

const isObj = (v: unknown): v is TreeObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// The separators are significant (the amendment separator carries the space
// of the ampersand chain), so this must not trim.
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
  "number",
  "year",
  "reaffirmation",
  "variant",
  "adoption",
  "corrigendum",
  "amendments_note",
  "historical",
] as const;

function publisherList(parsed: Record<string, unknown>, key: string): Publisher[] | undefined {
  const raw = parsed[key];
  if (!Array.isArray(raw)) return undefined;
  const list = (raw as unknown[])
    .map((entry) => (isObj(entry) ? strv(entry[key === "copublishers" ? "copublisher" : "accreditor"]) : strv(entry)))
    .filter((v): v is string => v !== undefined)
    .map((body) => new Publisher({ body }));
  return list.length > 0 ? list : undefined;
}

function amendments(parsed: Record<string, unknown>): AamiAmendment[] | undefined {
  const raw = parsed["amendments"];
  if (!Array.isArray(raw)) return undefined;
  const list = (raw as unknown[])
    .filter(isObj)
    .map((row) => ({
      separator: strv(row["amendment_separator"]),
      kind: strv(row["amendment_kind"]),
      number: strv(row["amendment_number"]),
      year: strv(row["amendment_year"]),
      reaffirmation: strv(row["amendment_reaffirmation"]),
    }));
  return list.length > 0 ? list : undefined;
}

function extractAttributes(parsed: Record<string, unknown>): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  if (parsed["publisher"] !== undefined) {
    attrs["publisher"] = new Publisher({ body: strv(parsed["publisher"]) });
  }
  const copublishers = publisherList(parsed, "copublishers");
  if (copublishers !== undefined) attrs["copublishers"] = copublishers;
  const accreditors = publisherList(parsed, "accreditors");
  if (accreditors !== undefined) attrs["accreditors"] = accreditors;
  // The grammar captures the printed "(PS)"; the mark itself is "PS", so the
  // URN carries the mark and the renderer sets it.
  const psMarker = strv(parsed["ps_marker"]);
  if (psMarker !== undefined) attrs["ps_marker"] = psMarker.replace(/[()]/g, "");
  for (const field of SCALAR_FIELDS) {
    if (parsed[field] !== undefined) attrs[field] = strv(parsed[field]);
  }
  const amendmentList = amendments(parsed);
  if (amendmentList !== undefined) attrs["amendments"] = amendmentList;
  return attrs;
}

export function buildAamiIdentifier(tree: Tree): Identifier {
  const parsed = flatten(tree) as Record<string, unknown>;
  return new (AamiStandard as unknown as Ctor)(extractAttributes(parsed));
}

// The AAMI deposit's residual title spellings (relaton-data-aami#1, pubid#1017):
// the performance-specification mark printed with a space before it and a
// corrigendum printed in words before its base designation, where the grammar
// reads the mark unspaced and the corrigendum as a tail.
const PS_SPACE = /\s+(?=\(PS\))/g;
const CORRIGENDUM_PREFIX = /^Corrigendum (\d+) to (.+)$/;

export function preprocessAami(input: string): string {
  const folded = input.replace(PS_SPACE, "");
  return folded.replace(CORRIGENDUM_PREFIX, "$2 Corrigendum $1");
}

export function makeAamiGrammarImplementation(
  parseWire: (input: string) => unknown,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildAamiIdentifier(parseWire(preprocessAami(input)) as Tree);
    },
  };
}
