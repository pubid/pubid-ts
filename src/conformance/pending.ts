import { readFileSync, existsSync } from "node:fs";
import { parse as parseYaml } from "yaml";

/**
 * The pending registry mirrors the Ruby format exactly
 * (conformance/pending.yaml in the reference): cases this port
 * explicitly cannot handle yet. A pending case that PASSES raises the
 * pending-satisfied alarm - the marker must then be removed, never left
 * to rot while the case actually passes.
 */
export class PendingRegistry {
  private readonly entries = new Map<string, { reason: string; ref: string }>();

  static load(path: string): PendingRegistry {
    const registry = new PendingRegistry();
    if (!existsSync(path)) return registry;

    const doc = parseYaml(readFileSync(path, "utf8")) as Record<
      string,
      { reason?: string; ref?: string } | null
    > | null;
    for (const [id, entry] of Object.entries(doc ?? {})) {
      if (!entry?.reason || !entry?.ref) {
        throw new Error(
          `pending entry ${id} needs reason + ref (same format as the Ruby reference)`,
        );
      }
      registry.entries.set(id, { reason: entry.reason, ref: entry.ref });
    }
    return registry;
  }

  has(id: string): boolean {
    if (this.entries.has(id)) return true;
    for (const pattern of this.entries.keys()) {
      if (fnmatchPattern(pattern).test(id)) return true;
    }
    return false;
  }

  get size(): number {
    return this.entries.size;
  }
}

function fnmatchPattern(pattern: string): RegExp {
  const source = [...pattern]
    .map((character) => {
      if (character === "*") return ".*";
      if (character === "?") return ".";
      return character.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    })
    .join("");
  return new RegExp(`^${source}$`, "s");
}
