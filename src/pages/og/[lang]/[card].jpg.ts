// Share images of the main pages, in German and English: table, scorers, jersey numbers, seasons, head-to-head,
// league teams, titles, videos, and the team photo for Home and Join. Everything comes from the league data.
import type { APIRoute } from 'astro';
import { join } from 'node:path';
import sharp from 'sharp';
import { type Lang, LANGS } from '../../../i18n/index.ts';
import { TEAM, isOurTeam } from '../../../config/team.ts';
import { derived, ourSeasons, season as getSeason, currentSeasonId, highlights, teamName } from '../../../lib/data.ts';
import { opponents, headToHead, tally } from '../../../lib/teams.ts';
import { seasonHistory, achievements } from '../../../lib/history.ts';
import { teamColor } from '../../../lib/team-colors.ts';
import { W, H, BLUE, ORANGE, WHITE, text, fit, jerseyNumber, triangles, stripeBar, logo, jpg } from '../../../lib/share-card.ts';

const SOFT = '#b9b9b9';
const LINE = '#333333';
const year = (sid: string) => sid.replace('-', '/');
const root = process.cwd();

type Picture = sharp.OverlayOptions;
type Drawing = { svg: string; pictures?: Picture[]; background?: Buffer };
type Card = (lang: Lang) => Promise<Drawing>;

/** Our logo and the page title at the top left. */
async function head(title: string, max = 700): Promise<Drawing> {
  return {
    svg: text(title.toUpperCase(), 160, 112, fit(title.toUpperCase(), 72, max), WHITE, 'start'),
    pictures: [{ input: await logo('logo.svg', 76), left: 66, top: 48 }],
  };
}
const corners = (scale = 1.12) => `${triangles('bottom-left', BLUE, scale)}${triangles('top-right', ORANGE, scale)}${stripeBar}`;

const tableCard =
  (sid: string): Card =>
  async (lang) => {
    const h = await head(`${lang === 'de' ? 'Tabelle' : 'Standings'} ${year(sid)}`);
    const tables = [...(getSeason(sid)?.standings ?? [])].sort(
      (a, b) => Number(b.rows.some((r) => isOurTeam(r.team))) - Number(a.rows.some((r) => isOurTeam(r.team))) || b.divisionId - a.divisionId,
    );
    const rows = [...(tables[0]?.rows ?? [])].sort((a, b) => a.rank - b.rank);
    const us = rows.find((r) => isOurTeam(r.team));
    const shown = rows.slice(0, 5);
    if (us && !shown.includes(us)) shown[4] = us;
    const pictures: Picture[] = [...h.pictures!];
    let svg = corners(0.9) + h.svg + text('GP', 960, 176, 32, SOFT) + text('PTS', 1090, 176, 32, SOFT);
    for (const [i, r] of shown.entries()) {
      const y = 194 + i * 78;
      const c = r === us ? ORANGE : WHITE;
      const name = teamName(r.team).toUpperCase();
      svg += `<rect x="66" y="${y}" width="1068" height="2" fill="${LINE}"/>`;
      svg += text(String(r.rank), 96, y + 57, 50, c) + text(name, 226, y + 57, fit(name, 50, 640), c, 'start');
      svg += text(String(r.gp), 960, y + 57, 46, SOFT) + text(String(r.pts), 1090, y + 57, 56, c);
      if (r.team.logo) pictures.push({ input: await logo(r.team.logo, 58), left: 142, top: y + 11 });
    }
    return { svg, pictures };
  };

const scorerCard =
  (sid: string | null): Card =>
  async (lang) => {
    const h = await head(sid ? `${lang === 'de' ? 'Topscorer' : 'Top scorers'} ${year(sid)}` : lang === 'de' ? 'Ewige Bestenliste' : 'All-time leaders');
    const lines = derived.players
      .map((p) => ({ p, l: sid ? p.seasons.find((s) => s.season === sid) : p.career }))
      .filter((x) => x.l && x.l.p > 0)
      .sort((a, b) => b.l!.p - a.l!.p || b.l!.g - a.l!.g)
      .slice(0, 4);
    let svg = corners(0.9) + h.svg;
    for (const [i, { p, l }] of lines.entries()) {
      const y = 170 + i * 100;
      const n = (sid && p.seasons.find((s) => s.season === sid)?.number) || p.currentNumber;
      const name = `${p.first} ${p.last}`.toUpperCase();
      svg += `<rect x="66" y="${y}" width="1068" height="2" fill="${LINE}"/>`;
      if (n != null) svg += jerseyNumber(String(n), 176, y + 74, 66, ORANGE).svg;
      svg += text(name, 212, y + 70, fit(name, 60, 500), WHITE, 'start');
      svg += text(`${l!.g} G  ${l!.a} A`, 930, y + 68, 42, SOFT, 'end') + text(`${l!.p} PTS`, 1134, y + 72, 66, WHITE, 'end');
    }
    return { svg, pictures: h.pictures };
  };

/** Every jersey number of the season, like a wall of jerseys. */
const numbersCard =
  (sid: string): Card =>
  async (lang) => {
    const h = await head(`${lang === 'de' ? 'Unser Team' : 'Our team'} ${year(sid)}`);
    const list = derived.players
      .map((p) => p.seasons.find((s) => s.season === sid)?.number)
      .filter((n): n is number => n != null)
      .sort((a, b) => a - b);
    const cols = Math.max(6, Math.ceil(list.length / 3));
    const cell = (W - 132) / cols;
    const size = Math.min(110, cell / 1.55);
    const rows = Math.ceil(list.length / cols);
    const step = Math.min(130, 390 / rows);
    let svg = corners(0.9) + h.svg;
    list.forEach((n, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, list.length - row * cols);
      const cx = W / 2 + cell * (col - inRow / 2 + 0.5);
      const half = jerseyNumber(String(n), 0, 0, size, WHITE).width / 2;
      svg += jerseyNumber(String(n), cx + half, 265 + row * step, size, (col + row) % 2 ? WHITE : ORANGE).svg;
    });
    return { svg, pictures: h.pictures };
  };

const OUTCOME: Record<string, [string, string]> = {
  champion: ['Meister', 'Champions'],
  final: ['Vizemeister', 'Runners-up'],
  semifinal: ['Halbfinale', 'Semifinal'],
  quarterfinal: ['Viertelfinale', 'Quarterfinal'],
};
const TROPHY = 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4';

const seasonCard =
  (sid: string): Card =>
  async (lang) => {
    const i = lang === 'de' ? 0 : 1;
    const h = await head(`${['Saison', 'Season'][i]} ${year(sid)}`);
    const s = seasonHistory().find((x) => x.season === sid);
    if (!s) return { svg: corners(1.7) + h.svg, pictures: h.pictures };
    const champion = s.playoffs === 'champion';
    const big = ((s.playoffs && OUTCOME[s.playoffs]?.[i]) || (s.regular ? `${['Platz', 'Place'][i]} ${s.regular.rank}` : ['Saison', 'Season'][i])).toUpperCase();
    const left = champion ? 270 : 66;
    const record = `${s.record.w}–${s.record.l}${s.record.t ? `–${s.record.t}` : ''}`;
    const svg = `${corners(1.7)}${h.svg}
      ${champion ? `<g transform="translate(52 196) scale(8.6)" fill="none" stroke="${ORANGE}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${TROPHY}"/></g>` : ''}
      ${text(big, left, 362, fit(big, 200, 1134 - left), champion ? ORANGE : WHITE, 'start')}
      ${text(record, 1134, 510, 110, WHITE, 'end')}
      ${text(s.record.t ? 'W–L–T' : 'W–L', 1134, 556, 36, SOFT, 'end')}`;
    return { svg, pictures: h.pictures };
  };

const teamCard =
  (o: ReturnType<typeof opponents>[number]): Card =>
  async (lang) => {
    const t = tally(headToHead(o.key));
    const LOGO = 230;
    const mid = t.gp ? `${t.w}–${t.l}${t.t ? `–${t.t}` : ''}` : 'VS';
    const name = o.name.toUpperCase();
    const sub = t.gp ? (lang === 'de' ? `UNSERE BILANZ · ${t.gp} ${t.gp === 1 ? 'SPIEL' : 'SPIELE'}` : `OUR RECORD · ${t.gp} ${t.gp === 1 ? 'GAME' : 'GAMES'}`) : '';
    return {
      svg: `${triangles('bottom-left', BLUE)}${triangles('bottom-right', teamColor(o.team))}${stripeBar}
        ${text(`MUSKRATS VS ${name}`, W / 2, 108, fit(`MUSKRATS VS ${name}`, 64, 1060), WHITE)}
        ${text(mid, W / 2, 352, fit(mid, 190, 520), WHITE)}
        ${text(sub, W / 2, 430, 42, SOFT)}
        ${text('MUSKRATS.AT', W / 2, 560, 44, WHITE)}`,
      pictures: [
        { input: await logo('logo.svg', LOGO), left: 76, top: 176 },
        ...(o.team.logo ? [{ input: await logo(o.team.logo, LOGO), left: W - 76 - LOGO, top: 176 }] : []),
      ],
    };
  };

/** The logos of every team in this season's league. */
const leagueCard: Card = async (lang) => {
  const h = await head(lang === 'de' ? 'Die Teams der Landesliga 4' : 'The teams of Landesliga 4', 800);
  const s = getSeason(currentSeasonId);
  const teams = [...new Map((s?.standings ?? []).flatMap((x) => x.rows).map((r) => [r.team.id, r.team])).values()].filter((x) => x.logo);
  const cols = Math.ceil(teams.length / 2);
  const cell = (W - 132) / cols;
  const size = Math.round(Math.min(165, cell - 30));
  const pictures = await Promise.all(
    teams.map(async (x, i) => {
      const second = i >= cols;
      const inRow = second ? teams.length - cols : cols;
      const start = (W - inRow * cell) / 2;
      return { input: await logo(x.logo!, size), left: Math.round(start + (i % cols) * cell + (cell - size) / 2), top: second ? 370 : 180 };
    }),
  );
  return { svg: corners(1) + h.svg, pictures: [...h.pictures!, ...pictures] };
};

const aboutCard: Card = async (lang) => {
  const i = lang === 'de' ? 0 : 1;
  const a = achievements();
  const h = await head(TEAM.displayName);
  const cols = [
    { n: a.titles.length, l: a.titles.length === 1 ? ['Meistertitel', 'Championship'] : ['Meistertitel', 'Championships'] },
    { n: a.finals.length, l: ['Vizemeister', 'Runner-up'] },
    { n: a.seasons, l: [`Saisonen seit ${a.firstSeason.slice(0, 4)}`, `Seasons since ${a.firstSeason.slice(0, 4)}`] },
  ].filter((x) => x.n > 0);
  const cell = (W - 132) / cols.length;
  return {
    svg:
      corners(1.4) +
      h.svg +
      cols.map((c, k) => {
        const cx = 66 + cell * (k + 0.5);
        const half = jerseyNumber(String(c.n), 0, 0, 230, WHITE).width / 2;
        return jerseyNumber(String(c.n), cx + half, 390, 230, k ? WHITE : ORANGE).svg + text(c.l[i].toUpperCase(), cx, 460, 50, SOFT);
      }).join(''),
    pictures: h.pictures,
  };
};

const videoCard: Card = async () => {
  const h = await head('Highlights');
  const latest = highlights.items.find((x) => x.status !== 'ambiguous' && x.status !== 'unmatched');
  const w = 660;
  const hh = 371;
  const play = Buffer.from(`<svg width="${w}" height="${hh}"><circle cx="${w / 2}" cy="${hh / 2}" r="62" fill="${ORANGE}"/><path d="M${w / 2 - 20} ${hh / 2 - 34}l56 34-56 34z" fill="#111"/></svg>`);
  const pictures: Picture[] = [...h.pictures!];
  try {
    if (latest) pictures.push({ input: await sharp(join(root, `public/thumbs/${latest.video.id}.jpg`)).resize(w, hh, { fit: 'cover' }).composite([{ input: play }]).png().toBuffer(), left: W - 66 - w, top: 166 });
  } catch {}
  const count = String(highlights.items.length);
  const half = jerseyNumber(count, 0, 0, 190, ORANGE).width / 2;
  return { svg: `${corners(1.4)}${h.svg}${jerseyNumber(count, 256 + half, 350, 190, ORANGE).svg}${text('VIDEOS', 256, 430, 72, WHITE)}`, pictures };
};

const photo = (big: [string, string], small: [string, string]): Card => async (lang) => {
  const i = lang === 'de' ? 0 : 1;
  const background = await sharp(join(root, 'public/hero/team-2025.jpg')).resize(W, H, { fit: 'cover', position: 'top' }).toBuffer();
  const line = big[i].toUpperCase();
  return {
    background,
    svg: `<defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="#0e0e0e" stop-opacity="0"/><stop offset="0.78" stop-color="#0e0e0e" stop-opacity="0.92"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#d)"/>${stripeBar}
      ${text(line, 226, 522, fit(line, 104, 900), WHITE, 'start')}
      ${text(small[i].toUpperCase(), 228, 580, fit(small[i].toUpperCase(), 44, 900), ORANGE, 'start')}`,
    pictures: [{ input: await logo('logo.svg', 136), left: 66, top: 448 }],
  };
};

const words = (big: [string, string], small: [string, string]): Card => async (lang) => {
  const i = lang === 'de' ? 0 : 1;
  const h = await head('Muskrats.at');
  const line = big[i].toUpperCase();
  return {
    svg: `${corners(1.7)}${h.svg}${text(line, 66, 356, fit(line, 190, 1068), WHITE, 'start')}${text(small[i].toUpperCase(), 70, 432, fit(small[i].toUpperCase(), 56, 1000), ORANGE, 'start')}`,
    pictures: h.pictures,
  };
};

const CARDS = new Map<string, Card>([
  ['home', photo(['EHC Muskrats', 'EHC Muskrats'], ['Eishockey in Wien · Landesliga 4', 'Ice hockey in Vienna · Landesliga 4'])],
  ['join', photo(['Hobby-Eishockey in Wien', 'Play hockey in Vienna'], ['Das erste Training ist gratis', 'Your first practice is free'])],
  ['guide', words(['Eishockey in Wien', 'Hockey in Vienna'], ['Teams · Ligen · Eishallen · Ausrüstung', 'Teams · Leagues · Rinks · Gear'])],
  ['matchday', words(['Eintritt frei', 'Free entry'], ['Landesliga live in der neuro.io arena', 'League hockey live at the neuro.io arena'])],
  ['about', aboutCard],
  ['highlights', videoCard],
  ['teams', leagueCard],
  ['stats-all', scorerCard(null)],
  ...ourSeasons.flatMap(({ info: { id } }): [string, Card][] => [
    [`table-${id}`, tableCard(id)],
    [`stats-${id}`, scorerCard(id)],
    [`team-${id}`, numbersCard(id)],
    [`season-${id}`, seasonCard(id)],
  ]),
  ...opponents().map((o): [string, Card] => [`vs-${o.key}`, teamCard(o)]),
]);

export function getStaticPaths() {
  return LANGS.flatMap((lang) => [...CARDS.keys()].map((card) => ({ params: { lang, card } })));
}

export const GET: APIRoute = async ({ params }) => {
  const d = await CARDS.get(params.card!)!(params.lang as Lang);
  return jpg(d.svg, d.pictures ?? [], d.background);
};
