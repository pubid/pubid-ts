import type { FlavorImplementation, Identifier } from "../conformance/implementation.js";
import { lookupUrnParser, parseUrnFor } from "../urn/parsers.js";
import { oimlGrammarImplementation } from "./oiml/index.js";
import { xsfGrammarImplementation } from "./xsf/index.js";
import { doiGrammarImplementation } from "./doi/index.js";
import { doiPfsGrammarImplementation } from "./doi_pfs/index.js";
import { ianaGrammarImplementation } from "./iana/index.js";
import { unGrammarImplementation } from "./un/index.js";
import { plateauGrammarImplementation } from "./plateau/index.js";
import { w3cGrammarImplementation } from "./w3c/index.js";
import { omgGrammarImplementation } from "./omg/index.js";
import { ogcGrammarImplementation } from "./ogc/index.js";
import { isbnGrammarImplementation } from "./isbn/index.js";
import { eascGrammarImplementation } from "./easc/index.js";
import { ecmaGrammarImplementation } from "./ecma/index.js";
import { tgppGrammarImplementation } from "./tgpp/index.js";
import { ansiGrammarImplementation } from "./ansi/index.js";
import { oasisGrammarImplementation } from "./oasis/index.js";
import { ihoGrammarImplementation } from "./iho/index.js";
import { calconnectGrammarImplementation } from "./calconnect/index.js";
import { calconnectPfsGrammarImplementation } from "./calconnect_pfs/index.js";
import { gbGrammarImplementation } from "./gb/index.js";
import { jcgmGrammarImplementation } from "./jcgm/index.js";
import { etsiGrammarImplementation } from "./etsi/index.js";
import { etsiPfsGrammarImplementation } from "./etsi_pfs/index.js";
import { jisGrammarImplementation } from "./jis/index.js";
import { iecGrammarImplementation } from "./iec/index.js";
import { cieGrammarImplementation } from "./cie/index.js";
import { bipmGrammarImplementation } from "./bipm/index.js";
import { isoGrammarImplementation } from "./iso/index.js";
import { nemaGrammarImplementation } from "./nema/index.js";
import { aamiGrammarImplementation } from "./aami/index.js";
import { ulGrammarImplementation } from "./ul/index.js";
import { asdStanGrammarImplementation } from "./asd_stan/index.js";
import { aiaGrammarImplementation } from "./aia/index.js";
import { nistGrammarImplementation } from "./nist/index.js";
import { ccsdsGrammarImplementation } from "./ccsds/index.js";
import { ieeeGrammarImplementation } from "./ieee/index.js";
import { cenCenelecGrammarImplementation } from "./cen_cenelec/index.js";
import { cenPfsGrammarImplementation } from "./cen_pfs/index.js";
import { astmGrammarImplementation } from "./astm/index.js";
import { idfGrammarImplementation } from "./idf/index.js";
import { gostGrammarImplementation } from "./gost/index.js";
import { evsGrammarImplementation } from "./evs/index.js";
import { ashraeGrammarImplementation } from "./ashrae/index.js";
import { bsiGrammarImplementation } from "./bsi/index.js";
import { bsiPfsGrammarImplementation } from "./bsi_pfs/index.js";
import { csaGrammarImplementation } from "./csa/index.js";
import { asmeGrammarImplementation } from "./asme/index.js";
import { amcaGrammarImplementation } from "./amca/index.js";
import { apiGrammarImplementation } from "./api/index.js";
import { ituGrammarImplementation } from "./itu/index.js";
import { ietfGrammarImplementation } from "./ietf/index.js";
import { ialaGrammarImplementation } from "./iala/index.js";
import { euGrammarImplementation } from "./eu/index.js";
import { arxivGrammarImplementation } from "./arxiv/index.js";
import { wmoGrammarImplementation } from "./wmo/index.js";
import { saeGrammarImplementation } from "./sae/index.js";

/**
 * The grammar-wave registry: flavors whose Ruby grammar has been ported
 * to a TypeScript implementation. A flavor listed here parses
 * open-endedly (real-world spellings beyond the corpus); the
 * conformance gate enforces parity with the corpus floor for it. Every
 * flavor NOT listed falls back to corpus mode.
 */
export function grammarImplementation(flavor: string): FlavorImplementation | undefined {
  const impl = grammarImplementationSwitch(flavor);
  if (impl === undefined) return undefined;
  // "urn:" inputs route to the flavor's URN parser where the reference
  // implements one (impl.parseUrn or the registry in src/urn/parsers.ts
  // mirroring lib/pubid/<flavor>/urn_parser.rb); flavors without one whose
  // own grammar accepts URN spellings keep parsing them natively
  // (pubid/pubid-ts#1).
  const urnDef = lookupUrnParser(flavor);
  if (impl.parseUrn === undefined && urnDef === undefined) return impl;
  return {
    parse(input: string): Identifier {
      if (/^urn:/i.test(input)) {
        if (impl.parseUrn) return impl.parseUrn(input);
        return parseUrnFor(urnDef!, input, impl.parse);
      }
      return impl.parse(input);
    },
    ...(impl.parseUrn
      ? { parseUrn: impl.parseUrn }
      : { parseUrn: (urn: string) => parseUrnFor(urnDef!, urn, impl.parse) }),
  };
}

function grammarImplementationSwitch(flavor: string): FlavorImplementation | undefined {
  switch (flavor) {
    case "oiml":
      return oimlGrammarImplementation();
    case "xsf":
      return xsfGrammarImplementation();
    case "doi":
      return doiGrammarImplementation();
    case "doi_pfs":
      return doiPfsGrammarImplementation();
    case "iana":
      return ianaGrammarImplementation();
    case "un":
      return unGrammarImplementation();
    case "plateau":
      return plateauGrammarImplementation();
    case "w3c":
      return w3cGrammarImplementation();
    case "omg":
      return omgGrammarImplementation();
    case "ogc":
      return ogcGrammarImplementation();
    case "isbn":
      return isbnGrammarImplementation();
    case "easc":
      return eascGrammarImplementation();
    case "ecma":
      return ecmaGrammarImplementation();
    case "tgpp":
      return tgppGrammarImplementation();
    case "ansi":
      return ansiGrammarImplementation();
    case "oasis":
      return oasisGrammarImplementation();
    case "iho":
      return ihoGrammarImplementation();
    case "calconnect":
      return calconnectGrammarImplementation();
    case "calconnect_pfs":
      return calconnectPfsGrammarImplementation();
    case "gb":
      return gbGrammarImplementation();
    case "jcgm":
      return jcgmGrammarImplementation();
    case "etsi":
      return etsiGrammarImplementation();
    case "etsi_pfs":
      return etsiPfsGrammarImplementation();
    case "jis":
      return jisGrammarImplementation();
    case "iec":
      return iecGrammarImplementation();
    case "cie":
      return cieGrammarImplementation();
    case "bipm":
      return bipmGrammarImplementation();
    case "iso":
      return isoGrammarImplementation();
    case "nema":
      return nemaGrammarImplementation();
    case "aami":
      return aamiGrammarImplementation();
    case "ul":
      return ulGrammarImplementation();
    case "asd_stan":
      return asdStanGrammarImplementation();
    case "aia":
      return aiaGrammarImplementation();
    case "nist":
      return nistGrammarImplementation();
    case "ccsds":
      return ccsdsGrammarImplementation();
    case "ieee":
      return ieeeGrammarImplementation();
    case "cen_cenelec":
      return cenCenelecGrammarImplementation(grammarImplementation);
    case "cen_pfs":
      return cenPfsGrammarImplementation();
    case "astm":
      return astmGrammarImplementation();
    case "idf":
      return idfGrammarImplementation();
    case "gost":
      return gostGrammarImplementation(grammarImplementation);
    case "evs":
      return evsGrammarImplementation(grammarImplementation);
    case "ashrae":
      return ashraeGrammarImplementation();
    case "bsi":
      return bsiGrammarImplementation(grammarImplementation);
    case "bsi_pfs":
      return bsiPfsGrammarImplementation();
    case "csa":
      return csaGrammarImplementation(grammarImplementation);
    case "asme":
      return asmeGrammarImplementation();
    case "amca":
      return amcaGrammarImplementation();
    case "api":
      return apiGrammarImplementation();
    case "itu":
      return ituGrammarImplementation();
    case "ietf":
      return ietfGrammarImplementation();
    case "iala":
      return ialaGrammarImplementation();
    case "eu":
      return euGrammarImplementation();
    case "arxiv":
      return arxivGrammarImplementation();
    case "wmo":
      return wmoGrammarImplementation();
    case "sae":
      return saeGrammarImplementation();
    default:
      return undefined;
  }
}
