//! The etsi semantic delta over the generated substrate
//! (pubid/pubid-grammar#162): the builder. Pure — no `node:*` module,
//! no engine import — so both entries (the node barrel over the wasm
//! artifact runtime, the worker entry over the pure-TS worker engine)
//! run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire. Wire deltas against the retired hand grammar.ts (the
//! artifact wins, the corpus decides): the number binds as ONE composed
//! string ("300 175" / "GSM 02.01" / "NFV-EVE 008") where the hand
//! grammar nested prefix/main/sub captures; empty parts bind absent
//! (the hand bound an empty string); and the supplements rows are flat
//! {supplement_kind: "/A"|"/C", supplement_number} pairs where the hand
//! nested {amendment|corrigendum: {number}} wrappers.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier } from "../../model/identifier.js";
import { PubidDate } from "../../model/component.js";
import { KIND_CLASSES, EtsiVersion, isObj } from "./model.js";

function composeNumber(numberData: unknown): string {
  return String(numberData);
}

function extractParts(partsData: Tree | TreeObject | undefined): string[] {
  if (Array.isArray(partsData)) {
    return partsData.map((p) => (isObj(p) ? String(p["part"]) : String(p)));
  }
  if (isObj(partsData) && partsData["part"] !== undefined) return [String(partsData["part"])];
  return [];
}

class EtsiBuilder {
  build(data: Tree | TreeObject): BaseIdentifier {
    const tree = (Array.isArray(data) ? Object.assign({}, ...data) : data) as TreeObject;
    if (tree["supplements"] !== undefined) return this.buildWithSupplements(tree);
    return this.buildStandard(tree);
  }

  private buildStandard(data: TreeObject): BaseIdentifier {
    const attrs: Record<string, unknown> = {
      type: String(data["type"]),
      number: composeNumber(data["number"]),
      parts: extractParts(data["parts"]),
    };
    if (data["minor"] !== undefined && data["minor"] !== null) {
      attrs["minor"] = String(data["minor"]);
    }
    if (data["version"] !== undefined && data["version"] !== null) {
      attrs["version"] = new EtsiVersion({ version: String(data["version"]), is_edition: false });
    } else if (data["edition"] !== undefined && data["edition"] !== null) {
      attrs["version"] = new EtsiVersion({ version: String(data["edition"]), is_edition: true });
    }
    if (data["year"] !== undefined && data["year"] !== null) {
      attrs["date"] = new PubidDate({ year: String(data["year"]), month: data["month"] === undefined || data["month"] === null ? undefined : String(data["month"]) });
    }
    return new (KIND_CLASSES["etsi-standard"] as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)(attrs);
  }

  private buildWithSupplements(data: TreeObject): BaseIdentifier {
    const baseData = { ...data };
    delete baseData["supplements"];
    let base = this.buildStandard(baseData);
    const supplements = Array.isArray(data["supplements"]) ? data["supplements"] : [data["supplements"]];
    for (const supp of supplements) {
      if (!isObj(supp)) continue;
      // The artifact's flat supplement row: supplement_kind "/A" or
      // "/C" plus the ordinal (the hand grammar wrapped these as
      // {amendment|corrigendum: {number}}).
      const kind = String(supp["supplement_kind"] ?? "");
      const ordinal = supp["supplement_number"];
      if (kind === "/A") {
        base = new (KIND_CLASSES["amendment"] as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)({
          base,
          number: Number(ordinal),
        });
      } else if (kind === "/C") {
        base = new (KIND_CLASSES["corrigendum"] as unknown as new (a?: Record<string, unknown>) => BaseIdentifier)({
          base,
          number: Number(ordinal),
        });
      }
    }
    return base;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeEtsiGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new EtsiBuilder();
  return {
    parse(input: string): Identifier {
      let tree: Tree;
      try {
        tree = parseWire(input) as Tree;
      } catch (err) {
        // The artifact's rejection surfaces as the parse-failure class
        // the flavor's error contract pins (the grammar lane threw
        // ParseFailed before the substrate drove this lane).
        throw new ParseFailed(
          `ETSI: cannot parse ${JSON.stringify(input)}: ${(err as Error).message}`,
          0,
        );
      }
      if (typeof tree !== "object" || tree === null) {
        throw new ParseFailed("ETSI: unexpected parse tree", 0);
      }
      return builder.build(tree) as unknown as Identifier;
    },
  };
}
