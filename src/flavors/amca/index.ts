import type { FlavorImplementation } from "../../conformance/implementation.js";
import * as substrate from "./generated/substrate.js";
import { PubidRuntime } from "../../parg/runtime.js";
import { makeAmcaGrammarImplementation } from "./implementation.js";

substrate.registerRuntime(() =>
  PubidRuntime.load(substrate.FLAVOR, substrate.ENTRY),
);

export function amcaGrammarImplementation(): FlavorImplementation {
  return makeAmcaGrammarImplementation((body) =>
    substrate.boundToWire(substrate.parseBound(body)),
  );
}
