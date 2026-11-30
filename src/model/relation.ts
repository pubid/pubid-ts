/**
 * Relation — the TS mirror of Pubid::Components::Relation
 * (lib/pubid/components/relation.rb, the document graph, pubid#806).
 *
 * One typed edge of the document graph, carried on the additive wire key
 * `relations`: the consolidated bundles (iec, bsi, cen_cenelec and their
 * PFS aliases) state `consolidates` toward their first member and the ISO
 * amendment states `amends` toward its base. The key serializes on
 * to_hash (it is what the corpus rows carry), equality skips it
 * (`equalityIgnored` — a parsed face and a stored row stay one document
 * to a search), and render never reads it.
 *
 * The canonical verbs the attested faces name: `supersedes`, `amends`,
 * `consolidates`, `revises`.
 */

import { Component } from "./component.js";
import { BaseIdentifier, resolveType } from "./identifier.js";

export const SUPERSEDES = "supersedes";
export const AMENDS = "amends";
export const CONSOLIDATES = "consolidates";
export const REVISES = "revises";

/** Components::Relation::TYPE_NAME. */
const TYPE_NAME = /^[a-z][a-z0-9_]*$/;

/** The edges one identifier's own relation-bearing attributes state. */
export class Relation extends Component {
  readonly type: string;
  readonly targets: BaseIdentifier[];
  readonly intermediateAmendments: BaseIdentifier[];
  readonly approvedAmendmentsFlag: boolean | undefined;

  constructor(attrs: Record<string, unknown>) {
    super();
    const type = attrs["type"];
    if (typeof type !== "string" || !TYPE_NAME.test(type)) {
      throw new Error(`Invalid relation type: ${JSON.stringify(type)}`);
    }
    this.type = type;
    this.targets = identifierList(attrs["targets"]);
    this.intermediateAmendments = identifierList(attrs["intermediate_amendments"]);
    this.approvedAmendmentsFlag =
      attrs["approved_amendments_flag"] === true ? true : undefined;
    if (this.targets.length === 0) {
      throw new Error(`a relation edge needs targets: ${this.type} states none`);
    }
  }

  /** The wire form: `{type, targets}`, then the face clauses an
   *  "as amended by …" edge carries — the key order the reference
   *  serializes (and the corpus rows show). */
  toWire(): Record<string, unknown> {
    const wire: Record<string, unknown> = { type: this.type };
    wire["targets"] = this.targets.map((target) => target.toHashNested());
    if (this.intermediateAmendments.length > 0) {
      wire["intermediate_amendments"] =
        this.intermediateAmendments.map((target) => target.toHashNested());
    }
    if (this.approvedAmendmentsFlag === true) wire["approved_amendments_flag"] = true;
    return wire;
  }

  /** Components::Relation#to_s. Never reached by a render path — the
   *  relation edges are additive identity, not spelling. */
  render(_context?: unknown): string {
    let rendered = `${this.type} ${this.targets.map((t) => t.toString()).join(", ")}`;
    if (this.intermediateAmendments.length > 0) {
      rendered += ` as amended by ${this.intermediateAmendments.map((t) => t.toString()).join(", ")}`;
    }
    if (this.approvedAmendmentsFlag === true) rendered += " and its approved amendments";
    return rendered;
  }
}

/** Ruby Relation.identifier_list: an Identifier passes through, a Hash
 *  routes through the polymorphic from_hash, anything else is dropped
 *  (a target that is not an identifier cannot sit on the wire). */
function identifierList(value: unknown): BaseIdentifier[] {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : [value];
  const out: BaseIdentifier[] = [];
  for (const item of list) {
    if (item instanceof BaseIdentifier) {
      out.push(item);
    } else if (item !== null && typeof item === "object") {
      const hash = item as Record<string, unknown>;
      const type = typeof hash["_type"] === "string" ? resolveType(hash["_type"] as string) : undefined;
      if (type === undefined) {
        throw new Error(`unknown relation target _type: ${JSON.stringify(hash["_type"])}`);
      }
      out.push(type.fromHash(hash));
    }
  }
  return out;
}
