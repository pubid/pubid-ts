import type { Tree, TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import {
  AsdStanEuropeanStandard,
  AsdStanIpsSpecification,
  AsdStanProposedEuropeanStandard,
  AsdStanSafetyManagementStandard,
  AsdStanSimplifiedTechnicalEnglish,
  AsdStanTechnicalReport,
} from "./model.js";

/** The semantic delta over the artifact's wire shape (the port of
 * lib/pubid/asd_stan/builder.rb). Pure — no `node:*` module, no engine
 * import — so both entries run the same delta over an injected parse lane.
 *
 * The tree carries one dispatch key per face (the European type marker,
 * the STE marker, the SMS marker); the dispatch keys are parse-only and
 * never reach the model — the concrete class already carries the type,
 * and `_type` serializes it. */

// The separators are significant (the issue separator carries the dash of
// the glued "ASD-STE100-Issue 8" spelling), so this must not trim.
const strv = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = String(v);
  return s.length > 0 ? s : undefined;
};

function flatten(data: Tree): TreeObject {
  return Array.isArray(data) ? (Object.assign({}, ...data) as TreeObject) : (data as TreeObject);
}

type Ctor = new (attrs?: Record<string, unknown>) => Identifier;

/** The prEN/EN/TR marker of the European faces, by the class it names. */
const EUROPEAN_TYPES: Record<string, Ctor> = {
  prEN: AsdStanProposedEuropeanStandard as unknown as Ctor,
  EN: AsdStanEuropeanStandard as unknown as Ctor,
  TR: AsdStanTechnicalReport as unknown as Ctor,
};

/** The face a bound tree names: the European type marker, the STE marker,
 * the SMS marker, or (no marker at all) an S-Series specification. */
function selectClass(parsed: Record<string, unknown>): Ctor {
  const europeanType = strv(parsed["european_type"]);
  if (europeanType !== undefined) {
    const klass = EUROPEAN_TYPES[europeanType];
    if (klass === undefined) {
      throw new Error(`asd_stan: unknown European type ${JSON.stringify(europeanType)}`);
    }
    return klass;
  }
  if (parsed["ste_marker"] !== undefined) {
    return AsdStanSimplifiedTechnicalEnglish as unknown as Ctor;
  }
  if (parsed["sms_marker"] !== undefined) {
    return AsdStanSafetyManagementStandard as unknown as Ctor;
  }
  return AsdStanIpsSpecification as unknown as Ctor;
}

const SCALAR_FIELDS = [
  "number",
  "year",
  "date_separator",
  "provisional_edition",
  "corrigendum",
  "corrigendum_number",
  "corrigendum_separator",
  "spec_letter",
  "code_separator",
  "issue",
  "issue_marker",
  "issue_separator",
  "supplement",
] as const;

function extractAttributes(parsed: Record<string, unknown>): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  // The captured prefix carries the space that joins it to the code; the
  // model keeps the token and the renderer prints the join.
  const publisherPrefix = strv(parsed["publisher_prefix"]);
  if (publisherPrefix !== undefined) attrs["publisher_prefix"] = publisherPrefix.trim();
  for (const field of SCALAR_FIELDS) {
    if (parsed[field] !== undefined) attrs[field] = strv(parsed[field]);
  }
  return attrs;
}

export function buildAsdStanIdentifier(tree: Tree): Identifier {
  const parsed = flatten(tree) as Record<string, unknown>;
  return new (selectClass(parsed))(extractAttributes(parsed));
}

export function makeAsdStanGrammarImplementation(
  parseWire: (input: string) => unknown,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildAsdStanIdentifier(parseWire(input) as Tree);
    },
  };
}
