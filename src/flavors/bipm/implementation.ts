//! The bipm semantic delta over the generated substrate
//! (pubid/pubid-grammar#164): the builder (the family dispatch and the
//! committee/meeting attribute extraction) and the parseUrn inversion.
//! Pure — no `node:*` module, no engine import — so both entries (the
//! node barrel over the wasm artifact runtime, the worker entry over
//! the pure-TS worker engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire shape.

import type { Tree, TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import type { BaseIdentifier } from "../../model/identifier.js";
import {
  BipmCommitteeDocument,
  BipmGuide,
  BipmMeeting,
  BipmMetrologiaArticle,
  BipmMep,
  BipmSiBrochure,
  TYPE_WORD_TO_CODE,
  normalizeGroup,
  normalizeLanguage,
  UPDATE_CODES,
  flatten,
  isObj,
  s,
} from "./model.js";

class BipmBuilder {
  build(data: Tree): BaseIdentifier {
    const tree = flatten(data);
    const node = (key: string): TreeObject => {
      const v = tree[key];
      return isObj(v) ? flatten(v) : {};
    };

    if (tree["committee_short"] !== undefined) return this.buildCommittee(node("committee_short"), "short");
    if (tree["committee_prefixed"] !== undefined) {
      // The corpus's "BIPM DECN CIPM/101-1 (2012, EN)" publisher-prefixed
      // spelling names the same document as the unprefixed short form; the
      // BIPM lead is the constant publisher, so it carries no attribute.
      return this.buildCommittee(node("committee_prefixed"), "short");
    }
    if (tree["committee_long_en"] !== undefined) return this.buildCommittee(node("committee_long_en"), "long", "E");
    if (tree["committee_bare"] !== undefined) return this.buildCommittee(node("committee_bare"), "short");
    if (tree["committee_long_fr"] !== undefined) return this.buildCommittee(node("committee_long_fr"), "long", "F");
    if (tree["meeting_en"] !== undefined) return this.buildMeeting(node("meeting_en"));
    if (tree["meeting_fr"] !== undefined) return this.buildMeeting(node("meeting_fr"), "F");
    if (tree["metrologia"] !== undefined) {
      const n = node("metrologia");
      return new BipmMetrologiaArticle({
        number: s(n["volume"]),
        issue: s(n["issue"]),
        article: s(n["article"]),
      });
    }
    if (tree["si_brochure"] !== undefined) {
      const n = node("si_brochure");
      const edition = s(n["edition"])!;
      return new BipmSiBrochure({
        number: edition,
        edition,
        version: s(n["version"]),
        years: s(n["years"]),
        language: normalizeLanguage(s(n["language"])),
      });
    }
    if (tree["si_brochure_variant"] !== undefined) {
      const variant = s(node("si_brochure_variant")["variant"])!;
      return new BipmSiBrochure({ number: variant, variant });
    }
    if (tree["si_brochure_section"] !== undefined) {
      const n = node("si_brochure_section");
      return new BipmSiBrochure({ part: s(n["part"]) });
    }
    if (tree["si_brochure_ordinal_edition"] !== undefined) {
      // The guide prints the edition "9e"; the corpus-cited "9th edition"
      // spelling is the English ordinal form of the same edition,
      // normalized onto the canonical "9e" value. The version is absent
      // from the input, so it stays nil and drops from the hash.
      const n = node("si_brochure_ordinal_edition");
      const edition = `${(s(n["ordinal_edition"]) ?? "").replace(/(st|nd|rd|th)$/, "")}e`;
      const year = s(n["year"]);
      return new BipmSiBrochure({
        number: edition,
        edition,
        ...(year !== undefined ? { years: year } : {}),
        language: normalizeLanguage(s(n["language"])),
      });
    }
    if (tree["si_brochure_bare_edition"] !== undefined) {
      // The proposal drops the trailing "e"; the builder appends it back
      // so the bare-number spellings are parse-in aliases of the canonical
      // "9e" edition (pubid#694 ruling R1). The year and the language sit
      // in separate parentheses; an absent year stays undefined (a partial
      // reference, like "SI Brochure 9th edition" without a year).
      const n = node("si_brochure_bare_edition");
      const edition = `${s(n["bare_edition"])}e`;
      const year = s(n["year"]);
      const language = normalizeLanguage(s(n["language"]));
      return new BipmSiBrochure({
        number: edition,
        edition,
        ...(year !== undefined ? { years: year } : {}),
        ...(language !== undefined ? { language } : {}),
      });
    }
    if (tree["mep"] !== undefined) {
      const n = node("mep");
      const mepCode = s(n["mep_code"]);
      const reportCode = s(n["report_code"]);
      return new BipmMep({
        number: mepCode ?? reportCode,
        mep_code: mepCode,
        report_code: reportCode,
        appendix: s(n["appendix"]),
        annex: s(n["annex"]),
        part: s(n["part"]),
      });
    }
    if (tree["guide"] !== undefined) {
      const n = node("guide");
      return new BipmGuide({
        group: normalizeGroup(s(n["group"])!),
        guide_kind: s(n["guide_kind"])!,
        number: s(n["number"])!,
        appendix: s(n["appendix"]),
        part: s(n["part"]),
      });
    }
    throw new ParseFailed(`Unrecognized BIPM parse tree: ${JSON.stringify(tree)}`, 0);
  }

  private buildCommittee(n: TreeObject, form: string, language?: string): BaseIdentifier {
    const year = s(n["year"]);
    return new BipmCommitteeDocument({
      group: normalizeGroup(s(n["group"])!),
      type_code: TYPE_WORD_TO_CODE[s(n["type_word"]) ?? ""],
      number: s(n["number"]),
      ...(year !== undefined ? { year: Number(year) } : {}),
      language: normalizeLanguage(language ?? s(n["language"])),
      form,
      appendix: s(n["appendix"]),
      annex: s(n["annex"]),
    });
  }

  private buildMeeting(n: TreeObject, language?: string): BaseIdentifier {
    const year = s(n["year"]);
    return new BipmMeeting({
      group: normalizeGroup(s(n["group"])!),
      number: s(n["number"])!,
      ...(year !== undefined ? { year: Number(year) } : {}),
      language: normalizeLanguage(language ?? s(n["language"])),
    });
  }
}

/** The bound -> wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeBipmGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new BipmBuilder();
  return {
    // Inverse of BipmUrnGenerator (lib/pubid/bipm/urn_parser.rb): rebuild
    // the identifier DIRECTLY from the URN fields — the printed forms carry
    // surface detail (meeting ordinals, French wording) the URN omits.
    //
    // Two URN generations parse (pubid#694): the canonical face leads with
    // the guide's `v1` version segment; the pre-adoption face this flavor
    // emitted for years stays parseable as a documented parse-in alias of
    // the same identity. The EMITTER is the new shape; an alias never
    // renders back as itself, it rebuilds the identifier whose toUrn is
    // the v1 face.
    parseUrn(urn: string): Identifier {
      const body = urn.replace(/^urn:bipm:/, "");
      // Keep trailing empty segments (gem splits with -1).
      const parts = body.split(":");
      const presence = (v: string | undefined) =>
        v === undefined || v === "" ? undefined : v;
      const canonical = parts[0] === "v1";
      const p = canonical ? parts.slice(1) : parts;
      if (p[0] === "metrologia") {
        return new BipmMetrologiaArticle({
          number: presence(p[1]),
          issue: p[2],
          article: p[3],
        }) as unknown as Identifier;
      }
      if (canonical && p[0] === "bipm") {
        // `bipm:si-brochure:<edition-number>:<version-number>:<year>` —
        // the guide strips the "e" off the edition and the "v" off the
        // version and drops the language segment, so they are restored
        // here; the year stores back verbatim (idempotent emission).
        const edition = presence(p[2]);
        const version = presence(p[3]);
        return new BipmSiBrochure({
          number: edition ? `${edition}e` : undefined,
          edition: edition ? `${edition}e` : undefined,
          version: version ? `v${version}` : undefined,
          years: presence(p[4]),
        }) as unknown as Identifier;
      }
      if (p[0] === "si-brochure") {
        // Legacy face: `si-brochure:<lang>:<edition>:<version>:<years>`.
        return new BipmSiBrochure({
          number: presence(p[2]),
          language: (p[1] ?? "").toUpperCase(),
          edition: p[2],
          version: p[3],
          years: p[4],
        }) as unknown as Identifier;
      }
      const group = (p[0] ?? "").toUpperCase();
      if (p[1] === "meeting") {
        return new BipmMeeting({
          group,
          number: p[2] ?? "",
          year: p[3] ? Number(p[3]) : undefined,
        }) as unknown as Identifier;
      }
      // The legacy face carried the lowercase type abbreviation ("res");
      // the v1 face carries the lowercase English type name ("resolution").
      // Both resolve through TYPE_WORD_TO_CODE, so an empty segment (the
      // bare MRA form) stays a nil type_code on either face.
      const segment = presence(p[1]);
      const word = segment === undefined
        ? undefined
        : canonical
        ? segment.charAt(0).toUpperCase() + segment.slice(1)
        : segment.toUpperCase();
      // Inverse of committeeNumberSegment: split the folded
      // "-a{appendix}[.{annex}]" tail back out of the identifier segment.
      // A bare number is digits and dashes only, so the letter-prefixed
      // tail is unambiguous.
      const raw = p[2] ?? "";
      const folded = /^(.+?)-a(\d+)(?:\.(\d+))?$/.exec(raw);
      const number = folded ? folded[1] : raw;
      return new BipmCommitteeDocument({
        group,
        type_code: word === undefined ? undefined : TYPE_WORD_TO_CODE[word],
        number: presence(number),
        year: p[3] ? Number(p[3]) : undefined,
        ...(folded
          ? { appendix: folded[2], ...(folded[3] !== undefined ? { annex: folded[3] } : {}) }
          : {}),
      }) as unknown as Identifier;
    },

    parse(input: string): Identifier {
      const normalized = UPDATE_CODES[input] ?? input;
      const tree = parseWire(normalized);
      if (typeof tree !== "object" || tree === null) {
        throw new ParseFailed("BIPM: unexpected parse tree", 0);
      }
      return builder.build(tree as Tree) as unknown as Identifier;
    },
  };
}
