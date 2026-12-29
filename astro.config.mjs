// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

// On GitHub Pages the site lives at https://<user>.github.io/<repo>/ unless you use a custom
// domain. The deploy workflow sets SITE_URL and BASE_PATH automatically (also for a custom domain).
const site = process.env.SITE_URL || 'https://example.github.io';
const base = process.env.BASE_PATH || '/';

// Newest season we play in. Its pages are the same as roster/, schedule/, standings/ and stats/, so only those are listed.
const currentSeason = readdirSync('data/seasons')
  .filter((f) => f.endsWith('.json'))
  .sort()
  .reverse()
  .map((f) => JSON.parse(readFileSync(`data/seasons/${f}`, 'utf8')).info)
  .find((i) => i.muskratsPlays)?.id;

/**
 * When each page's content last changed, for the sitemap: the end of the latest game it covers. Only pages with a known
 * date get one, since search engines ignore dates that aren't true.
 */
/** @param {string} p */
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
/** @param {{ timestamp: number }} g */
const ended = (g) => g.timestamp + 3 * 3600_000;
/** @param {{ timestamp: number, status: string }[]} list */
const latest = (list) => Math.max(0, ...list.filter((g) => g.status === 'final' && g.timestamp).map(ended));
const lastmod = new Map();
const ourDays = new Map();
for (const f of readdirSync('data/seasons').filter((x) => x.endsWith('.json'))) {
  const s = readJson(`data/seasons/${f}`);
  const isCurrent = s.info.id === currentSeason;
  const t = latest(s.games);
  for (const g of s.games) if (g.status === 'final' && g.timestamp) lastmod.set(`games/${g.id}/`, ended(g));
  for (const p of ['schedule', 'standings', 'stats', 'roster']) lastmod.set(isCurrent ? `${p}/` : `${p}/${s.info.id}/`, t);
  for (const p of ['regular', 'playoffs']) lastmod.set(`stats/${s.info.id}/${p}/`, t);
  if (isCurrent) for (const p of ['', 'news/', 'teams/', 'stats/all-time/', 'stats/players/']) lastmod.set(p, t);
}
for (const f of readdirSync('data/games')) {
  const g = readJson(`data/games/${f}`);
  if (g.timestamp) ourDays.set(g.date.slice(0, 10), ended(g));
}
for (const p of readJson('data/derived.json').players)
  lastmod.set(`players/${p.slug}/`, Math.max(0, ...p.games.map((/** @type {{ date?: string }} */ x) => ourDays.get(x.date?.slice(0, 10) ?? '') ?? 0)));

// The running season once had a second address (roster/2026-27/ next to roster/). Send it to the short one.
/** @type {Record<string, string>} */
const redirects = {};
if (currentSeason)
  for (const l of ['de', 'en'])
    for (const p of ['roster', 'schedule', 'standings', 'stats']) redirects[`/${l}/${p}/${currentSeason}/`] = `${base.replace(/\/?$/, '/')}${l}/${p}/`;
for (const l of ['de', 'en']) redirects[`/${l}/teams/ehc-vienna-rangers-2/`] = `${base.replace(/\/?$/, '/')}${l}/teams/ehc-vienna-rangers/`; // merged, see teamFixes in src/lib/data.ts

lastmod.set('eishockey-wien/', Date.parse('2026-12-29T12:00:00Z'));

export default defineConfig({
  redirects,
  site,
  base,
  trailingSlash: 'always',
  output: 'static',
  i18n: {
    locales: ['de', 'en'],
    defaultLocale: 'de',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [
    // sitemap-index.xml + sitemap-0.xml for search engines, with de/en alternates per page.
    sitemap({
      i18n: { defaultLocale: 'de', locales: { de: 'de-AT', en: 'en' } },
      serialize(item) {
        const path = new URL(item.url).pathname.replace(base, '/').replace(/^\/+(de|en)\//, '');
        const day = path.match(/^news\/(\d{4}-\d{2}-\d{2})/)?.[1];
        const time = day ? ourDays.get(day) : lastmod.get(path);
        if (time) item.lastmod = new Date(time).toISOString();
        return item;
      },
      // Leave out the language-redirect root page and the 404 page.
      // The search page is noindex, so it stays out too.
      filter: (page) =>
        !page.endsWith(`/${currentSeason}/`) &&
        !/\/(404|search)\/?$/.test(page) && new URL(page).pathname.replace(base, '/') !== '/',
    }),
  ],
  build: { format: 'directory' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
});
