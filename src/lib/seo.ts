// Structured data (schema.org JSON-LD) for search engines and AI answer engines.
// Only facts that are on the page anyway: team, venue, games, articles, FAQ.
import type { Lang } from '../i18n/index.ts';
import { url } from '../i18n/index.ts';
import { TEAM } from '../config/team.ts';
import { SITE } from '../config/site.ts';
import { venueFor } from '../config/venues.ts';
import { teamName, gameImage } from './data.ts';
import type { GameSummary, TeamRef } from '../types/models.ts';

type Ld = Record<string, unknown>;
const abs = (site: URL | undefined, path: string) => new URL(path, site).toString();

const homePlace = (): Ld => ({
  '@type': 'Place',
  name: SITE.homeRink,
  address: { '@type': 'PostalAddress', streetAddress: 'Attemsgasse 1', postalCode: '1220', addressLocality: 'Wien', addressCountry: 'AT' },
});

/** The club: one node, referenced by @id from games and articles. */
export function teamLd(site: URL | undefined, lang: Lang, homeUrl: string): Ld {
  return {
    '@type': 'SportsTeam',
    '@id': `${abs(site, homeUrl)}#team`,
    name: TEAM.displayName,
    alternateName: 'Muskrats',
    sport: lang === 'de' ? 'Eishockey' : 'Ice hockey',
    url: abs(site, homeUrl),
    logo: abs(site, url('logo.png')),
    location: homePlace(),
    memberOf: { '@type': 'SportsOrganization', name: `${TEAM.leagueName} (Wiener Eishockeyverband, WEHV)`, url: 'https://www.wehv.at/' },
    sameAs: [TEAM.facebookUrl, TEAM.youtube.channelUrl],
  };
}

export function websiteLd(site: URL | undefined, lang: Lang, homeUrl: string): Ld {
  return {
    '@type': 'WebSite',
    '@id': `${abs(site, homeUrl)}#website`,
    name: TEAM.displayName,
    url: abs(site, homeUrl),
    inLanguage: lang === 'de' ? 'de-AT' : 'en',
    publisher: { '@id': `${abs(site, homeUrl)}#team` },
  };
}

const teamNode = (t: TeamRef, site: URL | undefined, homeUrl: string): Ld =>
  t.name && TEAM.leagueNames.some((n) => n.toLowerCase() === t.name!.toLowerCase())
    ? { '@id': `${abs(site, homeUrl)}#team` }
    : { '@type': 'SportsTeam', name: teamName(t) };

/** A game as a SportsEvent (scheduled or played). */
export function gameLd(g: GameSummary, site: URL | undefined, pageUrl: string, homeUrl: string, lang: Lang): Ld {
  const v = venueFor(g.venue);
  const start = g.timestamp != null ? new Date(g.timestamp).toISOString() : g.date ?? undefined;
  // Our games end about 85-90 minutes after the listed start (median of our game reports).
  const end = g.timestamp != null ? new Date(g.timestamp + 90 * 60_000).toISOString() : g.date ?? undefined;
  const teams = [teamNode(g.home, site, homeUrl), teamNode(g.away, site, homeUrl)];
  return {
    '@type': 'SportsEvent',
    name: `${teamName(g.home)} – ${teamName(g.away)}`,
    sport: lang === 'de' ? 'Eishockey' : 'Ice hockey',
    url: abs(site, pageUrl),
    startDate: start,
    endDate: end,
    description:
      lang === 'de'
        ? `${teamName(g.home)} gegen ${teamName(g.away)} in der ${TEAM.leagueName}. Eintritt frei.`
        : `${teamName(g.home)} vs ${teamName(g.away)} in the ${TEAM.leagueName}. Free entry.`,
    image: abs(site, url(gameImage(g).path)),
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: abs(site, pageUrl), validFrom: `${g.season.slice(0, 4)}-09-01` },
    performer: teams,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    isAccessibleForFree: true,
    location: v
      ? { '@type': 'Place', name: g.venue?.replace(/^Wien - /, '') ?? v.name, address: v.address }
      : g.venue
        ? { '@type': 'Place', name: g.venue }
        : undefined,
    homeTeam: teamNode(g.home, site, homeUrl),
    awayTeam: teamNode(g.away, site, homeUrl),
    competitor: teams,
    organizer: { '@type': 'SportsOrganization', name: 'Wiener Eishockeyverband (WEHV)', url: 'https://www.wehv.at/' },
  };
}

export function articleLd(a: { title: string; summary: string; date: Date; pageUrl: string; image?: string }, site: URL | undefined, homeUrl: string, lang: Lang): Ld {
  return {
    '@type': 'NewsArticle',
    headline: a.title,
    description: a.summary,
    datePublished: a.date.toISOString(),
    inLanguage: lang === 'de' ? 'de-AT' : 'en',
    url: abs(site, a.pageUrl),
    image: abs(site, url(a.image ?? 'og-image.png')),
    author: { '@id': `${abs(site, homeUrl)}#team` },
    publisher: { '@id': `${abs(site, homeUrl)}#team` },
  };
}

/** A player page: who it is about, with the share card as the picture. No birthdays or other personal data. */
export function playerLd(p: { first: string; last: string; pageUrl: string; image: string }, site: URL | undefined, homeUrl: string, lang: Lang): Ld {
  const page = abs(site, p.pageUrl);
  return {
    '@type': 'ProfilePage',
    url: page,
    inLanguage: lang === 'de' ? 'de-AT' : 'en',
    primaryImageOfPage: { '@type': 'ImageObject', url: abs(site, url(p.image)), width: 1200, height: 630 },
    mainEntity: {
      '@type': 'Person',
      '@id': `${page}#player`,
      name: `${p.first} ${p.last}`,
      url: page,
      image: abs(site, url(p.image)),
      memberOf: { '@id': `${abs(site, homeUrl)}#team` },
    },
  };
}

/** One of our highlight videos on YouTube. */
export function videoLd(v: { id: string; title: string; publishedAt: string }, site: URL | undefined, lang: Lang): Ld {
  return {
    '@type': 'VideoObject',
    name: v.title,
    description: lang === 'de' ? `Highlights der Muskrats aus der ${TEAM.leagueName}. ${v.title}` : `Muskrats highlights from the ${TEAM.leagueName}. ${v.title}`,
    thumbnailUrl: abs(site, url(`thumbs/${v.id}.jpg`)),
    uploadDate: v.publishedAt,
    embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`,
  };
}

export function faqLd(items: { q: string; a: string }[]): Ld {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
  };
}

/** Wrap nodes in one @graph document. */
export function graph(nodes: (Ld | null | undefined)[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) }).replace(/</g, '\\u003c');
}
