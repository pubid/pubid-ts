import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const COMPILED_SOURCE_ROOT = fileURLToPath(new URL("../src/", import.meta.url));
const LEGAL_LINE_COMMENT = /\/\/(!.*|.*@(?:license|preserve).*)$/;

function compiledModules(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((dirent) => {
    const path = join(directory, dirent.name);
    if (dirent.isDirectory()) return compiledModules(path);
    return dirent.name.endsWith(".js") ? [path] : [];
  });
}

test("no legal comment carries a block-comment terminator", () => {
  const offenders = compiledModules(COMPILED_SOURCE_ROOT).flatMap((path) =>
    readFileSync(path, "utf8")
      .split(/\r?\n/)
      .flatMap((line, index) => {
        const commentText = LEGAL_LINE_COMMENT.exec(line)?.[1];
        return commentText?.includes("*/")
          ? [`${relative(COMPILED_SOURCE_ROOT, path)}:${index + 1}: ${line.trim()}`]
          : [];
      }),
  );
  assert.deepEqual(
    offenders,
    [],
    "esbuild moves legal comments (//!, @license, @preserve) into one /*! ... */ block at the end of a bundle; a */ in one closes that block early",
  );
});
