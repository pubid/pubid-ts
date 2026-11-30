//! The iho semantic delta over the generated substrate
//! (pubid/pubid-grammar#158): the builder. The grammar's declared wire
//! binds the S-158 colon member directly as `product`; the builder
//! keeps the semantic laws the artifact does not carry — the S-158
//! series-device restriction (a colon form on any other anchor
//! rejects), the draft-era part-face rebind onto product (pubid#774)
//! with its spelling face, the component-year attachment, the edition
//! mutual exclusion (assert_edition_mode!) and the S-4 spec citation
//! resolution (ruby resolve_spec_citation!). Pure — no `node:*`
//! module, no engine import — so both entries (the node barrel over
//! the wasm artifact runtime, the worker entry over the pure-TS worker
//! engine) run the same delta.
//!
//! The parse function is injected: the entry binds it to
//! `substrate.boundToWire(substrate.parseBound(body))` (node) or the
//! worker engine's equivalent (worker), both producing the artifact's
//! declared wire — the flat bound map of iho.parg edition 2.

import type { TreeObject } from "../../grammar/engine.js";
import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseBuilder } from "../../model/builder.js";
import { BaseIdentifier } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { KIND_CLASSES, LETTER_TO_CLASS } from "./model.js";

function padEditionShorthand(value: string): string {
  const segments = value.split(".");
  while (segments.length < 3) segments.push("0");
  return segments.join(".");
}

class IhoBuilder extends BaseBuilder {
  // The S-4 anchor: the loose-leaf publication every spec citation
  // resolves through (bare "B-401" carries it implicitly).
  static S4_TYPE = "S";
  static S4_NUMBER = "4";
  // The S-158 framework publication: its series members (the colon
  // designator and the series-reference part faces) re-key into
  // product (pubid#774).
  static S158_NUMBER = "158";
  // The two publication modes are mutually exclusive (the gem's
  // assert_edition_mode!): a base edition and any component edition
  // cannot ride together.
  static COMPONENT_EDITIONS = [
    "part_edition",
    "supplement_edition",
    "annex_edition",
    "appendix_edition",
    "volume_edition",
  ];
  // A citation letter is one of S-4's lettered Parts; the section
  // vocabulary (100-600, Part C 100-500) is theirs.
  static SPEC_LETTERS = ["A", "B", "C"];
  // Components an S-4 spec citation cannot carry: the citation is a
  // leaf of the Part, not a wrappable publication.
  static SPEC_FOREIGN_COMPONENTS = [
    "supplement", "annex", "appendix", "appendix_subnumber", "volume", "issue",
  ];

  protected selectClass(data: Record<string, unknown>): IdentifierStatic {
    const kind = LETTER_TO_CLASS.get(String(data["type"]));
    if (kind === undefined) {
      throw new ParseFailed(`IHO: unknown series ${String(data["type"])}`, 0);
    }
    return kind;
  }

  protected defaultIdentifierClass(): IdentifierStatic {
    return KIND_CLASSES["standard"];
  }

  build(
    data: Record<string, unknown> | Record<string, unknown>[],
  ): BaseIdentifier {
    const flat: Record<string, unknown> = Array.isArray(data)
      ? Object.assign({}, ...data)
      : { ...data };
    // A component year without its component edition attaches to the
    // nearest preceding edition node — the base ("IHO S-100 1.0.0
    // Part A (2024)" binds the base year, never part_year). With the
    // component's own edition present it stays component-scoped
    // ("IHO S-98 Part A 1.0.0 (2024)" keeps part_year).
    for (const component of ["part", "supplement", "annex", "appendix", "volume"]) {
      const yearKey = `${component}_year`;
      if (
        flat[yearKey] !== undefined &&
        flat[`${component}_edition`] === undefined &&
        flat["edition"] !== undefined
      ) {
        if (flat["year"] === undefined) flat["year"] = flat[yearKey];
        delete flat[yearKey];
      }
    }
    // The S-158 family laws (pubid#774, the gem's Builder). The colon
    // designator "S-158:<NNN>" is the PRIMARY face and the grammar
    // binds it as `product` directly: the member designator is the
    // S-158 series device — a colon form on any other anchor rejects
    // ("S-44:5", "C-16:2"). A draft-era part face on the S-158 family —
    // a series reference ("Part S-102"), the compact face
    // ("S-158-S-102") or the bare member number ("Part 102") — rebinds
    // onto product while product is UNBOUND (a bound member keeps
    // a genuine part: "S-158:100 Part 2"); a lettered or compound part
    // value ("Part A", "Part 4a") never rebinds. The edition/year that
    // follow the draft-era part face are the BASE ones (the pubid#775
    // mis-bind fix), and the spelling face records the part value as
    // written so the render keeps the input's spelling (equality/URN
    // canonical).
    const product = flat["product"];
    if (product !== undefined) {
      const type = flat["type"];
      if (flat["number"] !== IhoBuilder.S158_NUMBER || (type !== undefined && type !== "S")) {
        throw new ParseFailed(
          `IHO: the product member designator is the S-158 series device: ${String(type ?? "S")}-${String(flat["number"])}:${String(product)} cannot carry it`,
          0,
        );
      }
    }
    if (
      flat["number"] === IhoBuilder.S158_NUMBER &&
      flat["product"] === undefined &&
      typeof flat["part"] === "string"
    ) {
      const partValue = flat["part"];
      const seriesRef = /^([SPMBC])-(\d+)$/.exec(partValue);
      const digits =
        seriesRef !== null ? seriesRef[2] : /^\d+$/.test(partValue) ? partValue : undefined;
      if (digits !== undefined) {
        flat["product"] = digits;
        flat["product_face"] = partValue;
        delete flat["part"];
        const edition = flat["part_edition"];
        const year = flat["part_year"];
        delete flat["part_edition"];
        delete flat["part_year"];
        if (flat["edition"] !== undefined && edition !== undefined) {
          throw new ParseFailed(
            `IHO: duplicate edition: the base edition ${String(flat["edition"])} and the member edition ${String(edition)} cannot both ride S-158:${digits}`,
            0,
          );
        }
        if (flat["year"] !== undefined && year !== undefined) {
          throw new ParseFailed(
            `IHO: duplicate year: the base year ${String(flat["year"])} and the member year ${String(year)} cannot both ride S-158:${digits}`,
            0,
          );
        }
        if (flat["edition"] === undefined && edition !== undefined) flat["edition"] = edition;
        if (flat["year"] === undefined && year !== undefined) flat["year"] = year;
      }
    }
    if (flat["edition"] !== undefined) {
      const owned = IhoBuilder.COMPONENT_EDITIONS.filter((k) => flat[k] !== undefined);
      if (owned.length > 0) {
        throw new ParseFailed(
          `IHO: a base edition and a component edition are mutually exclusive: ${owned.join(", ")} cannot ride edition ${String(flat["edition"])}`,
          0,
        );
      }
    }
    // The S-4 spec citation resolution (ruby resolve_spec_citation!):
    // the citation letter folds into `part` (a Part-rule capture must
    // agree), and the long form's spelled section becomes the spec
    // alone — beside a citation it only cross-checks the citation's
    // derived section ("Part B, Section 400, B-401" stores spec 401;
    // "Part B, Section 500, B-401" is rejected).
    const letter = flat["spec_part"];
    const spelled = flat["spec_section"];
    delete flat["spec_part"];
    delete flat["spec_section"];
    if (letter !== undefined) {
      if (flat["part"] === undefined || flat["part"] === letter) {
        flat["part"] = letter;
      } else {
        throw new ParseFailed(
          `IHO: the citation letter ${String(letter)} conflicts with part ${String(flat["part"])}`,
          0,
        );
      }
    }
    if (spelled !== undefined) {
      if (flat["spec"] === undefined) {
        flat["spec"] = spelled;
      } else {
        const section = `${String(flat["spec"])[0]}00`;
        if (spelled !== section) {
          throw new ParseFailed(
            `IHO: the spelled section ${String(spelled)} disagrees with the citation ${String(flat["part"])}-${String(flat["spec"])}`,
            0,
          );
        }
      }
    }
    if (flat["spec"] !== undefined) {
      if (!IhoBuilder.SPEC_LETTERS.includes(String(flat["part"]))) {
        throw new ParseFailed(
          `IHO: an S-4 spec citation needs a lettered Part (A/B/C), not ${JSON.stringify(flat["part"])}`,
          0,
        );
      }
      if (flat["part_edition"] !== undefined || flat["part_year"] !== undefined) {
        throw new ParseFailed(
          "IHO: a spec citation rides the S-4 edition, not a part edition",
          0,
        );
      }
      const foreign = IhoBuilder.SPEC_FOREIGN_COMPONENTS.filter((k) => flat[k] !== undefined);
      if (foreign.length > 0) {
        throw new ParseFailed(
          `IHO: an S-4 spec citation is a leaf of its Part and cannot carry ${foreign.join(", ")}`,
          0,
        );
      }
      // The series letter: a bare citation branch parse has no series
      // capture, and its anchor is implicitly the S-4 publication (the
      // number binds with it). An explicit series must BE the anchor.
      if (flat["type"] === undefined) {
        flat["type"] = IhoBuilder.S4_TYPE;
        flat["number"] = IhoBuilder.S4_NUMBER;
      } else if (
        flat["type"] !== IhoBuilder.S4_TYPE ||
        flat["number"] !== IhoBuilder.S4_NUMBER
      ) {
        throw new ParseFailed(
          `IHO: an S-4 spec citation requires the S-4 anchor: ${String(flat["type"])}-${String(flat["number"])} cannot carry spec ${String(flat["spec"])}`,
          0,
        );
      }
    }
    return super.build(flat);
  }

  protected cast(key: string, value: unknown): unknown {
    if (key === "type") return null; // the kind is encoded in _type
    if (key === "edition_shorthand") {
      return { edition: padEditionShorthand(String(value)) };
    }
    return value;
  }
}

/** The bound → wire lane is injected so the node entry (the generated
 * substrate over the wasm artifact runtime) and the worker entry (the
 * pure-TS worker engine) share this delta byte for byte. */
export function makeIhoGrammarImplementation(
  parseWire: (body: string) => TreeObject,
): FlavorImplementation {
  const builder = new IhoBuilder();
  return {
    parse(input: string): Identifier {
      let bound: TreeObject;
      try {
        bound = parseWire(input);
      } catch (err) {
        if (err instanceof ParseFailed) throw err;
        throw new ParseFailed("IHO: the artifact rejected the input", 0);
      }
      if (typeof bound !== "object" || bound === null || Array.isArray(bound)) {
        throw new ParseFailed("IHO: unexpected parse tree", 0);
      }
      return builder.build(bound as Record<string, unknown>) as unknown as Identifier;
    },
  };
}
