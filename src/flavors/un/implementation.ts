import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseBuilder } from "../../model/builder.js";
import { PubidDate } from "../../model/component.js";
import type { Tree } from "../../grammar/engine.js";


/** The semantic delta over the artifact's wire shape (the port of
 * lib/pubid/un/builder.rb). Pure — no `node:*` module, no engine
 * import — so both entries run the same delta over an injected
 * parse lane. */

export class UnIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:un:document";
  static attributes = extendAttributes(BaseIdentifier, {
    path: { type: "string", collection: true, default: [] },
    number: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "path", to: "path" },
    { wire: "number", to: "number" },
  );

  declare readonly path: string[];
  declare readonly number: string;

  render(): string {
    return [...this.path, this.number].join("/");
  }
}
registerType(UnIdentifier as unknown as IdentifierStatic);

class UnBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return UnIdentifier as unknown as IdentifierStatic;
  }

  protected cast(key: string, value: unknown): unknown {
    if (key !== "token") return value;
    void value;
    return null; // handled in handleKey below (needs the full token list)
  }

  protected handleKey(_identifier: BaseIdentifier, key: string, value: unknown): boolean {
    return key === "token";
  }

  build(data: Record<string, unknown> | Record<string, unknown>[] | Tree): BaseIdentifier {
    // The parslet tree is a top-level ARRAY of {token: …} hashes (the
    // repeat-of-captures shape); extract directly — merging would
    // collide the repeated key (Ruby's builder iterates the array too).
    const tokens = this.extractTokens(Array.isArray(data) ? data : (data as Record<string, unknown>)["token"]);
    if (tokens.length === 0) throw new ParseFailed("UN identifier has no tokens", 0);
    const path = tokens.slice(0, -1);
    // Only a PATH token is the date year ("TRADE/WP.4/1068" has none —
    // a 4-digit NUMBER is not a year).
    const yearToken = [...path].reverse().find((t) => /^\d{4}$/.test(t));
    const attrs: Record<string, unknown> = {
      number: tokens[tokens.length - 1]!,
      path,
    };
    if (yearToken) attrs["date"] = new PubidDate({ year: yearToken });
    return new UnIdentifier(attrs);
  }

  private extractTokens(raw: unknown): string[] {
    const toStrings = (v: unknown): string[] =>
      Array.isArray(v)
        ? v.flatMap(toStrings)
        : typeof v === "object" && v !== null
          ? toStrings((v as Record<string, unknown>)["token"])
          : v === undefined || v === null
            ? []
            : [String(v)];
    return toStrings(raw);
  }
}


const builder = new UnBuilder();

/** The semantic builder over the artifact's wire shape. */
export function buildUn(tree: unknown): Identifier {
  return builder.build(tree as Tree) as unknown as Identifier;
}

export function makeUnGrammarImplementation(
  parseWire: (input: string) => unknown,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildUn(parseWire(input)) as Identifier;
    },
  };
}
