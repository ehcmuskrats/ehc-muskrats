// Things you will want to edit by hand. See README.md.

export const SITE = {
  /** "Join us" page: season and fee. Update each year. */
  membership: {
    season: '2026/27',
    feeEur: 700,
  },
  /**
   * Impressum / Offenlegung (§ 25 MedienG): the Verein is the owner (Medieninhaber) of the site.
   * From the Vereinsregisterauszug of 01.12.2026. Update the representative after each election (term ends 31.08.2027).
   * No street address on purpose: the register's delivery address is a private flat.
   */
  impressum: {
    name: 'Eishockeyverein EHC Muskrats',
    zvr: '811452313',
    city: 'Wien',
    authority: 'Landespolizeidirektion Wien',
    representative: { de: 'Obmann', en: 'Chairman (Obmann)', name: 'Thomas Preisinger' },
  },
  /**
   * "Über uns / About us" page: the club's story in your own words. One paragraph per array entry.
   * Empty = the page shows a short intro built from league data only.
   */
  about: {
    de: [] as string[],
    en: [] as string[],
  },
  /** Leave empty to hide every email reference. When set, the imprint and privacy pages show it after a click. */
  // Joined at build time and shown only via <Email> (encoded), so bots scraping this public repo or the pages don't find it.
  contactEmail: ['office', 'muskrats.at'].join('@'),
  /**
   * Web3Forms access key for the contact form (Join page). Public by design: it can only send to the address it was
   * created for (the club email). Empty = no form, only the Facebook button.
   */
  formAccessKey: '14a58627-699d-4faf-908a-c2b35c689916',
  homeRink: 'neuro.io arena',
  homeRinkAddress: 'Attemsgasse 1, 1220 Wien',
  /** Credits shown on pages with league data / videos. */
  dataCredit: { label: 'Daten: WEHV', url: 'https://www.wehv.at/' },
  /** The season the site treats as "current". Auto-detected from data if null. */
  currentSeasonOverride: null as string | null,
  timeZone: 'Europe/Vienna',
} as const;
