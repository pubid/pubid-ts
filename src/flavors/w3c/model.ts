import { ParseFailed } from "../../grammar/engine.js";
import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The w3c model — moved verbatim from the former hand entry. "W3C
 * [TYPE-]slug[-date]"; the grammar splits only the maturity token, the
 * builder applies the fixed-width trailing-date split (8/6/4 digits —
 * slugs like "url-1" or "DSIG-label-971024.html" never mis-split).
 * Eleven kinds, one per W3C maturity level; `date` is a plain string in
 * Ruby (never a PubidDate).
 */

export const W3C_KINDS = [
  "standard",
  "note",
  "draft-note",
  "working-draft",
  "candidate-recommendation",
  "candidate-recommendation-draft",
  "recommendation",
  "proposed-recommendation",
  "proposed-edited-recommendation",
  "superseded-recommendation",
  "obsolete-recommendation",
] as const;

export type W3cKind = (typeof W3C_KINDS)[number];

// Printed token -> kind; DNOTE before NOTE, CRD before CR, PER before PR.
export const TOKEN_KINDS: [token: string, kind: W3cKind][] = [
  ["DNOTE", "draft-note"],
  ["NOTE", "note"],
  ["WD", "working-draft"],
  ["CRD", "candidate-recommendation-draft"],
  ["CR", "candidate-recommendation"],
  ["REC", "recommendation"],
  ["PER", "proposed-edited-recommendation"],
  ["PR", "proposed-recommendation"],
  ["SPSD", "superseded-recommendation"],
  ["OBSL", "obsolete-recommendation"],
];

export const KIND_TOKENS: Record<W3cKind, string | undefined> = {
  standard: undefined,
  note: "NOTE",
  "draft-note": "DNOTE",
  "working-draft": "WD",
  "candidate-recommendation": "CR",
  "candidate-recommendation-draft": "CRD",
  recommendation: "REC",
  "proposed-recommendation": "PR",
  "proposed-edited-recommendation": "PER",
  "superseded-recommendation": "SPSD",
  "obsolete-recommendation": "OBSL",
};

const KIND_CLASSES: Record<W3cKind, IdentifierStatic> = {} as Record<W3cKind, IdentifierStatic>;

function w3cClass(kind: W3cKind): IdentifierStatic {
  const token = KIND_TOKENS[kind];
  class W3cKindIdentifier extends BaseIdentifier {
    static polymorphicName = `pubid:w3c:${kind}`;
    static attributes = extendAttributes(BaseIdentifier, {
      number: { type: "string" },
      date: { type: "string" },
    });
    static mappings = keyValue(
      { wire: "number", to: "number" },
      { wire: "date", to: "date" },
    );

    declare readonly number: string;
    declare readonly date: string | undefined;

    render(): string {
      let body = token === undefined ? "" : `${token}-`;
      body += this.number;
      if (this.date !== undefined) body += `-${this.date}`;
      return `W3C ${body}`;
    }
  }
  registerType(W3cKindIdentifier as unknown as IdentifierStatic);
  return W3cKindIdentifier as unknown as IdentifierStatic;
}

for (const kind of W3C_KINDS) {
  KIND_CLASSES[kind] = w3cClass(kind);
}

class W3cUrnGenerator extends BaseUrnGenerator {
  generate(): string {
    const id = this.identifier as unknown as { number: string; date?: string };
    const kind = (this.identifier.constructor.polymorphicName.slice("pubid:w3c:".length)) as W3cKind;
    const parts = ["urn", "w3c"];
    const token = KIND_TOKENS[kind];
    if (token !== undefined) parts.push(token.toLowerCase());
    parts.push(id.number);
    if (id.date !== undefined) parts.push(id.date);
    return parts.join(":");
  }
}
for (const kind of W3C_KINDS) {
  (KIND_CLASSES[kind] as unknown as { urnGenerator?: unknown }).urnGenerator = W3cUrnGenerator;
}

export function kindForToken(token: string | undefined): W3cKind {
  if (token === undefined) return "standard";
  const entry = TOKEN_KINDS.find(([t]) => t === token);
  if (!entry) throw new ParseFailed(`W3C: unknown type token ${token}`, 0);
  return entry[1];
}

export function w3cClassForKind(kind: W3cKind): IdentifierStatic {
  return KIND_CLASSES[kind];
}
