//! The oiml semantic delta over the generated substrate
//! (pubid/pubid-grammar#164): the builder dispatch and the
//! co-published routing. Pure — no `node:*` module, no engine import —
//! so both entries (the node barrel over the wasm artifact runtime, the
//! worker entry over the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire shape.

import type { TreeObject } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { ParseFailed } from "../../grammar/engine.js";
import { buildOimlIdentifier, OimlDualPublished } from "./model.js";
import type { BaseIdentifier } from "../../model/identifier.js";

// The co-published side resolver, injected: the node entry (./index.js)
// routes through the grammar barrel, the worker entry (./worker.js)
// routes to the parg-free iso implementation (pubid-ts#232).
export type OimlCoPublisherRouter = (flavor: string) => FlavorImplementation | undefined;

// The co-publisher prefix (only ISO confirmed so far; the gem routes via
// Pubid.parse's prefix table).
function flavorOf(input: string): string {
  return input.toUpperCase().startsWith("ISO ") ? "iso" : "iso";
}

/**
 * Grammar-backed OIML on the unified model: the model classes are
 * BaseIdentifier subclasses, so they satisfy the Identifier adapter
 * directly (toHash/toHuman/toUrn/fromHash come from the model).
 */
export function makeOimlGrammarImplementation(
  parseWire: (body: string) => TreeObject,
  router: OimlCoPublisherRouter,
): FlavorImplementation {
  return {
    // Inverse of OimlUrnGenerator (lib/pubid/oiml/urn_parser.rb): strip the
    // "urn:oiml:" namespace, rebuild the human head "OIML <TYPE> <locator>",
    // and re-parse. Mirrors the reference exactly — the year and language
    // URN segments are not carried back (the reference parser reads only
    // the type and the number-part locator).
    parseUrn(urn: string): Identifier {
      const body = urn.replace(/^urn:oiml:/i, "");
      const parts = body.split(":");
      const typeToken = parts[0] ?? "";
      const number = parts[1];
      const displayType =
        typeToken.toLowerCase() === "bulletin" ? "Bulletin" : typeToken.toUpperCase();
      let text = `OIML ${displayType}`;
      if (number !== undefined && number !== "") text += ` ${number}`;
      return this.parse(text);
    },

    parse(input: string): Identifier {
      // The co-published form carries both identifiers joined by "|":
      // "ISO 4064-1:2024|OIML R 49-1:2024". The first side is another
      // flavor's identifier (routed by prefix, the Ruby Pubid.parse
      // counterpart); the second is the OIML side.
      if (input.includes("|") && !input.startsWith("|") && !input.endsWith("|")) {
        // Each side may be either flavor ("ISO …|OIML R …" and the
        // reversed print): the OIML side parses through the artifact
        // wire, the co-publisher's through its own (routed by prefix).
        const parts = input.split("|");
        const members = parts.map((part) => {
          const s = part.trim();
          if (s.toUpperCase().startsWith("OIML")) {
            return buildOimlIdentifier(parseWire(s)) as unknown as BaseIdentifier;
          }
          const impl = router(flavorOf(s));
          if (impl === undefined) throw new ParseFailed(`OIML: no flavor for ${s}`, 0);
          return impl.parse(s) as unknown as BaseIdentifier;
        });
        if (members.length === 2 && members[0] !== undefined && members[1] !== undefined) {
          return new OimlDualPublished({ first: members[0], second: members[1] }) as unknown as Identifier;
        }
      }
      return buildOimlIdentifier(parseWire(input)) as unknown as Identifier;
    },
  };
}

export { ParseFailed };
