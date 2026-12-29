// Share image of a player: name, number and flag, with blue and orange triangles. The captain gets the C.
import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { PlayerProfile } from '../../../types/models.ts';
import { derived } from '../../../lib/data.ts';
import { isoCode } from '../../../lib/flags.ts';
import { TEAM } from '../../../config/team.ts';
import { BLUE, ORANGE, WHITE, text, fit, jerseyNumber, triangles, stripeBar, logo, card } from '../../../lib/share-card.ts';

const LEFT = 80;

export function getStaticPaths() {
  return derived.players.map((p) => ({ params: { slug: p.slug }, props: { p } }));
}

async function flag(iso: string): Promise<Buffer | null> {
  try {
    const svg = readFileSync(join(process.cwd(), `node_modules/flag-icons/flags/4x3/${iso}.svg`));
    const mask = Buffer.from('<svg width="104" height="78"><rect width="104" height="78" rx="8" fill="#fff"/></svg>');
    const img = await sharp(svg, { density: 200 }).resize(104, 78, { fit: 'cover' }).png().toBuffer();
    return sharp(img).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  } catch {
    return null;
  }
}

export const GET: APIRoute = async ({ props }) => {
  const p = props.p as PlayerProfile;
  const number = p.currentNumber != null ? String(p.currentNumber) : '';
  const big = jerseyNumber(number, 1200 - 70, 450, 380, ORANGE);
  const nameWidth = 1200 - LEFT - 70 - (number ? big.width + 50 : 0);
  const last = p.last.toUpperCase();
  const lastSize = fit(last, 190, nameWidth);
  const iso = isoCode(p.nation);
  const nation = iso ? await flag(iso) : null;
  const cx = LEFT + (nation ? 104 + 24 : 0);
  const captain = p.id === TEAM.captainId;
  const drawing = `${triangles('bottom-left', BLUE, 1.7)}${triangles('top-right', ORANGE, 1.7)}${stripeBar}
    ${big.svg}
    ${captain ? `<rect x="${cx}" y="168" width="78" height="78" rx="8" fill="${ORANGE}"/>${text('C', cx + 39, 229, 66, '#111111')}` : ''}
    ${text(p.first.toUpperCase(), LEFT, 322, fit(p.first.toUpperCase(), 68, nameWidth), '#c9c9c9', 'start')}
    ${text(last, LEFT, 340 + lastSize * 0.72, lastSize, WHITE, 'start')}
    ${text('MUSKRATS.AT', LEFT + 92, 104, 44, WHITE, 'start')}`;
  return card(drawing, [
    { input: await logo('logo.svg', 72), left: LEFT, top: 52 },
    ...(nation ? [{ input: nation, left: LEFT, top: 168 }] : []),
  ]);
};
