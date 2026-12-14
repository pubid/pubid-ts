import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { PubidRuntime } from "../../parg/runtime.js";
import { makeDoiGrammarImplementation } from "./implementation.js";

substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function doiGrammarImplementation(): FlavorImplementation {
  return makeDoiGrammarImplementation((body) =>
    substrate.boundToWire(substrate.parseBound(body)),
  );
}

export { DoiIdentifier } from "./implementation.js";
