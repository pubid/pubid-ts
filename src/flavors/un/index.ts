import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { PubidRuntime } from "../../parg/runtime.js";
import { makeUnGrammarImplementation } from "./implementation.js";

substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function unGrammarImplementation(): FlavorImplementation {
  return makeUnGrammarImplementation((body) =>
    substrate.boundToWire(substrate.parseBound(body)),
  );
}
