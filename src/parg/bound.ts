//! The substrate reject contract over a runtime the caller owns. The
//! worker entries and the worker registry parse through their own
//! runtime instance and never register it in the shared generated
//! substrate: the substrate caches the first runtime it builds, so a
//! registered worker engine would answer for the node entry too, or
//! the reverse (relaton-api-js#188). This module imports nothing, so
//! the pure-TS worker graphs stay relative-only.

/** The part of a runtime that parses and binds one input. */
export interface BindingRuntime {
  parseAndBind(input: string): Record<string, unknown> | null | undefined;
}

/** Parse and bind through the given runtime, with the generated
 * substrate's reject contract. */
export function parseBoundWith(
  runtime: BindingRuntime,
  flavor: string,
  input: string,
): Record<string, unknown> {
  const bound = runtime.parseAndBind(input);
  if (bound === null || bound === undefined) {
    throw new Error(`${flavor}: cannot parse ${JSON.stringify(input)}`);
  }
  return bound;
}

/** A runtime that the load builds on the first parse, not before. */
export function lazyRuntime(load: () => BindingRuntime): BindingRuntime {
  let runtime: BindingRuntime | undefined;
  return {
    parseAndBind: (input) => (runtime ??= load()).parseAndBind(input),
  };
}
