import { BaseIdentifier, registerType } from "../../model/identifier.js";
import type { IdentifierStatic } from "../../model/identifier.js";
import { extendAttributes, keyValue } from "../../model/attribute.js";
import { BaseUrnGenerator } from "../../model/urn-generator.js";

/**
 * The tgpp model — moved verbatim from the former hand entry. Release
 * tokens are colon/slash-free by grammar; a version-shaped segment
 * after ":" is rejected (mistyped separator). URN drops TRAILING empty
 * segments but keeps interior ones ("urn:3gpp:ts:29.215::2.0.0").
 * `parts` uses initializeEmpty (always []).
 */

export type TgppKind = "technical-report" | "technical-specification";

export const PUBLISHER = "3GPP";

export const KIND_PREFIXES: Record<TgppKind, string> = {
  "technical-report": "TR",
  "technical-specification": "TS",
};

export function tgppClass(kind: TgppKind): IdentifierStatic {
  const prefix = KIND_PREFIXES[kind];
  class TgppKindIdentifier extends BaseIdentifier {
    static polymorphicName = `pubid:3gpp:${kind}`;
    static attributes = extendAttributes(BaseIdentifier, {
      number: { type: "string" },
      suffix: { type: "string" },
      parts: { type: "string", collection: true, initializeEmpty: true },
      release: { type: "string" },
      version: { type: "string" },
    });
    static mappings = keyValue(
      { wire: "number", to: "number" },
      { wire: "suffix", to: "suffix" },
      { wire: "parts", to: "parts" },
      { wire: "release", to: "release" },
      { wire: "version", to: "version" },
    );

    declare readonly number: string;
    declare readonly suffix: string | undefined;
    declare readonly parts: string[];
    declare readonly release: string | undefined;
    declare readonly version: string | undefined;

    code(): string {
      let result = this.number + (this.suffix ?? "");
      if (this.parts.length > 0) result += this.parts.map((p) => `-${p}`).join("");
      return result;
    }

    toHuman(opts?: { withPublisher?: boolean }): string {
      const human = super.toHuman();
      return opts?.withPublisher === true ? `${PUBLISHER} ${human}` : human;
    }

    laneCanonical(): string {
      return this.toHuman({ withPublisher: true });
    }

    render(): string {
      let result = `${prefix} ${this.code()}`;
      if (this.release !== undefined && this.release !== "") result += `:${this.release}`;
      if (this.version !== undefined && this.version !== "") result += `/${this.version}`;
      return result;
    }
  }
  class TgppUrnGenerator extends BaseUrnGenerator<TgppKindIdentifier> {
    generate(): string {
      const id = this.identifier;
      const tail: (string | undefined)[] = [id.release, id.version];
      while (tail.length > 0 && (tail[tail.length - 1] === undefined || tail[tail.length - 1] === "")) {
        tail.pop();
      }
      return ["urn", "3gpp", prefix.toLowerCase(), id.code(), ...tail.map((s) => s ?? "")].join(":");
    }
  }
  (TgppKindIdentifier as unknown as Record<string, unknown>).urnGenerator = TgppUrnGenerator;
  registerType(TgppKindIdentifier as unknown as IdentifierStatic);
  return TgppKindIdentifier as unknown as IdentifierStatic;
}

export const KIND_CLASSES: Record<TgppKind, IdentifierStatic> = {
  "technical-report": tgppClass("technical-report"),
  "technical-specification": tgppClass("technical-specification"),
};
