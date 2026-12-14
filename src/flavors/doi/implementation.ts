import { ParseFailed } from "../../grammar/engine.js";
import type { FlavorImplementation, Identifier } from "../../conformance/implementation.js";
import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseBuilder } from "../../model/builder.js";



/** The semantic delta over the artifact's wire shape (the port of
 * lib/pubid/doi/builder.rb). Pure — no `node:*` module, no engine
 * import — so both entries run the same delta over an injected
 * parse lane. */

export class DoiIdentifier extends BaseIdentifier {
  static polymorphicName = "pubid:doi:resource";
  static attributes = extendAttributes(BaseIdentifier, {
    prefix: { type: "string" },
    suffix: { type: "string" },
  });
  static mappings = keyValue(
    { wire: "prefix", to: "prefix" },
    { wire: "suffix", to: "suffix" },
  );

  render(): string {
    return `doi:${this.prefix}/${this.suffix}`;
  }

  declare readonly prefix: string;
  declare readonly suffix: string;
}
registerType(DoiIdentifier as unknown as IdentifierStatic);

class DoiBuilder extends BaseBuilder {
  protected defaultIdentifierClass() {
    return DoiIdentifier as unknown as IdentifierStatic;
  }

  protected cast(key: string, value: unknown): unknown {
    // The artifact binds the bare registrant digits ("1000"); Ruby
    // renders the prefix as "10.<digits>" (lib/pubid/doi/builder.rb).
    if (key === "prefix") return { prefix: `10.${String(value)}` };
    return value;
  }
}


const builder = new DoiBuilder();

/** The semantic builder over the artifact's wire shape. */
export function buildDoi(tree: unknown): Identifier {
  if (typeof tree !== "object" || tree === null || Array.isArray(tree)) {
  throw new ParseFailed("DOI: unexpected parse tree", 0);
}
return builder.build(tree as Record<string, unknown>) as unknown as Identifier;

}

export function makeDoiGrammarImplementation(
  parseWire: (input: string) => unknown,
): FlavorImplementation {
  return {
    parse(input: string): Identifier {
      return buildDoi(parseWire(input)) as Identifier;
    },
  };
}
