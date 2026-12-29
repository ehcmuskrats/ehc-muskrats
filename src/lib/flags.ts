// League codes are IOC-style; flag-icons uses ISO 3166 alpha-2.
const IOC_TO_ISO: Record<string, string> = {
  AUT: 'at', GER: 'de', SUI: 'ch', CAN: 'ca', USA: 'us', SVK: 'sk', CZE: 'cz', FIN: 'fi', SWE: 'se', NOR: 'no',
  DEN: 'dk', RUS: 'ru', UKR: 'ua', BLR: 'by', LAT: 'lv', LTU: 'lt', EST: 'ee', POL: 'pl', HUN: 'hu', SLO: 'si',
  CRO: 'hr', SRB: 'rs', BIH: 'ba', ROU: 'ro', BUL: 'bg', ITA: 'it', FRA: 'fr', ESP: 'es', POR: 'pt', NED: 'nl',
  BEL: 'be', GBR: 'gb', IRL: 'ie', AUS: 'au', NZL: 'nz', KAZ: 'kz', JPN: 'jp', KOR: 'kr', CHN: 'cn', ISR: 'il',
  TUR: 'tr', GRE: 'gr', MEX: 'mx', BRA: 'br', ARG: 'ar', RSA: 'za', ISL: 'is', LUX: 'lu', LIE: 'li', SVN: 'si',
};

/** "AUT" → "at"; null when the country is unknown. */
export function isoCode(code: string | null | undefined): string | null {
  if (!code) return null;
  return IOC_TO_ISO[code.toUpperCase()] ?? (code.length === 2 ? code.toLowerCase() : null);
}
