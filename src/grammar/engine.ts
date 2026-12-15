//! The parse failure and tree types every flavor's semantic delta shares.
//! The grammar itself lives ONLY in pubid-grammar (the .parg files, baked
//! to checksummed artifacts the engines consume): the hand parser-combinator
//! engine that once transcribed it was deleted with the hand grammars
//! (pubid/pubid-ts, the PARG SSOT wave), so what remains here is the
//! failure type the builders throw and the tree shape the wire arrives in.

export class ParseFailed extends Error {
  readonly pos: number;
  constructor(message: string, pos: number) {
    super(`${message} at line 1 char ${pos + 1}`);
    this.name = "ParseFailed";
    this.pos = pos;
  }
}

export type Tree = string | number | TreeObject | Tree[] | null | undefined;
export interface TreeObject {
  [key: string]: Tree;
}
