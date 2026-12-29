// Share image of a game (WhatsApp, Facebook, Google): both logos, the score or the start time, and the date.
// No words that need translating, so both languages share one image. Text is drawn as outlines,
// because the build server does not have our fonts installed.
import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import opentype from 'opentype.js';
import sharp from 'sharp';
import type { GameSummary, TeamRef } from '../../types/models.ts';
import { ourGames, hasGamePage, teamName } from '../../lib/data.ts';
import { teamColor } from '../../lib/team-colors.ts';
import { isOurTeam } from '../../config/team.ts';

const W = 1200;
const H = 630;
const BLUE = '#2a418b';
const ORANGE = '#f6a000';
const LOGO = 220;

export function getStaticPaths() {
  return ourGames()
    .filter(hasGamePage)
    .map((g) => ({ params: { id: g.id }, props: { game: g } }));
}

const fontFile = createRequire(join(process.cwd(), 'package.json')).resolve('@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff');
const bytes = readFileSync(fontFile);
const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const triangles = readFileSync(join(process.cwd(), 'public/hero/triangles.svg'), 'utf8').match(/<path[^>]* d="([^"]+)"/)![1];

/** Text centred on x, as an SVG path. */
function text(s: string, x: number, y: number, size: number, fill: string): string {
  const w = font.getAdvanceWidth(s, size);
  return `<path fill="${fill}" d="${font.getPath(s, x - w / 2, y, size).toPathData(1)}"/>`;
}

const logos = new Map<string, Promise<Buffer>>();
function logo(team: TeamRef): Promise<Buffer> | null {
  if (!team.logo) return null;
  const file = team.logo;
  if (!logos.has(file)) {
    const circle = (r: number) => Buffer.from(`<svg width="${LOGO}" height="${LOGO}"><circle cx="${LOGO / 2}" cy="${LOGO / 2}" r="${r}" fill="#fff"/></svg>`);
    logos.set(
      file,
      (async () => {
        const inner = await sharp(join(process.cwd(), 'public', file), { density: 300 })
          .resize(LOGO - 16, LOGO - 16, { fit: 'contain', background: '#ffffff00' })
          .png()
          .toBuffer();
        const round = await sharp(circle(LOGO / 2)).composite([{ input: inner }]).png().toBuffer();
        return sharp(round).composite([{ input: circle(LOGO / 2), blend: 'dest-in' }]).png().toBuffer();
      })(),
    );
  }
  return logos.get(file)!;
}

export const GET: APIRoute = async ({ props }) => {
  const g = props.game as GameSummary;
  const played = g.status === 'final' || g.status === 'live';
  const color = (t: TeamRef) => (isOurTeam(t) ? BLUE : teamColor(t));
  const code = (t: TeamRef) => (t.short || teamName(t).slice(0, 3)).toUpperCase();
  const date = g.date ? g.date.split('-').reverse().join('.') : '';
  const middle = played && g.homeScore != null ? `${g.homeScore}:${g.awayScore}` : (g.time ?? 'VS');
  const sweep = 'scale(1.12)';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="#0e0e0e"/>
    <g transform="translate(0 ${H - 12 - 132 * 1.12})"><path transform="${sweep}" fill="${color(g.home)}" d="${triangles}"/></g>
    <g transform="translate(${W} ${H - 12 - 132 * 1.12}) scale(-1 1)"><path transform="${sweep}" fill="${color(g.away)}" d="${triangles}"/></g>
    <rect y="${H - 12}" width="${W}" height="12" fill="${BLUE}"/>
    <rect x="${W * 0.22}" y="${H - 12}" width="${W * 0.56}" height="12" fill="#fff"/>
    <rect x="${W * 0.34}" y="${H - 12}" width="${W * 0.32}" height="12" fill="${ORANGE}"/>
    ${text(date, W / 2, 104, 54, '#c9c9c9')}
    ${text(middle, W / 2, 372, played ? 270 : 190, '#f2f2f2')}
    ${text(code(g.home), 200, 460, 96, isOurTeam(g.home) ? ORANGE : '#f2f2f2')}
    ${text(code(g.away), W - 200, 460, 96, isOurTeam(g.away) ? ORANGE : '#f2f2f2')}
    ${text('MUSKRATS.AT', W / 2, 560, 44, '#f2f2f2')}
  </svg>`;
  const [home, away] = await Promise.all([logo(g.home), logo(g.away)]);
  const png = await sharp(Buffer.from(svg))
    .composite([
      ...(home ? [{ input: home, left: 200 - LOGO / 2, top: 140 }] : []),
      ...(away ? [{ input: away, left: W - 200 - LOGO / 2, top: 140 }] : []),
    ])
    .png({ palette: true, quality: 90 })
    .toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
