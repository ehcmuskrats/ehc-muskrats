// Shared parts of the share images (src/pages/og): size, colours, triangles, stripe bar and text.
// Text is drawn as outlines, because the build server does not have our fonts installed.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import opentype from 'opentype.js';
import { create, type Font } from 'fontkitten';
import sharp from 'sharp';

export const W = 1200;
export const H = 630;
export const BLUE = '#2a418b';
export const ORANGE = '#f6a000';
export const WHITE = '#f2f2f2';

const root = process.cwd();
const require = createRequire(join(root, 'package.json'));
const file = (name: string) => readFileSync(require.resolve(name));
const bytes = file('@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff');
const display = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
// The number font of the jerseys only comes as woff2, which opentype.js cannot read.
const jersey = create(file('@fontsource/russo-one/files/russo-one-latin-400-normal.woff2')) as Font;

/** Text as an SVG path; x is the left edge, the centre or the right edge. */
export function text(s: string, x: number, y: number, size: number, fill: string, anchor: 'start' | 'middle' | 'end' = 'middle'): string {
  const w = display.getAdvanceWidth(s, size);
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return `<path fill="${fill}" d="${display.getPath(s, left, y, size).toPathData(1)}"/>`;
}
/** The largest size (up to max) at which the text fits the width. */
export const fit = (s: string, max: number, width: number) => Math.min(max, (max * width) / display.getAdvanceWidth(s, max));

/** A jersey number in the number font, ending at the right edge x. */
export function jerseyNumber(n: string, right: number, y: number, size: number, fill: string): { svg: string; width: number } {
  const k = size / jersey.unitsPerEm;
  const glyphs = jersey.glyphsForString(n);
  const width = glyphs.reduce((sum, g) => sum + g.advanceWidth * k, 0);
  let x = right - width;
  let svg = '';
  for (const g of glyphs) {
    svg += `<path fill="${fill}" transform="translate(${x} ${y}) scale(${k} ${-k})" d="${g.path.toSVG()}"/>`;
    x += g.advanceWidth * k;
  }
  return { svg, width };
}

const tri = readFileSync(join(root, 'public/hero/triangles.svg'), 'utf8').match(/<path[^>]* d="([^"]+)"/)![1];
const BAR = 12;
/** Triangle field growing out of a corner. */
export function triangles(corner: 'bottom-left' | 'bottom-right' | 'top-right', color: string, scale = 1.12): string {
  const flipX = corner !== 'bottom-left';
  const flipY = corner === 'top-right';
  const y = flipY ? 132 * scale : H - BAR - 132 * scale;
  return `<g transform="translate(${flipX ? W : 0} ${y}) scale(${flipX ? -scale : scale} ${flipY ? -scale : scale})"><path fill="${color}" d="${tri}"/></g>`;
}
export const stripeBar = `<rect y="${H - BAR}" width="${W}" height="${BAR}" fill="${BLUE}"/>
  <rect x="${W * 0.22}" y="${H - BAR}" width="${W * 0.56}" height="${BAR}" fill="#fff"/>
  <rect x="${W * 0.34}" y="${H - BAR}" width="${W * 0.32}" height="${BAR}" fill="${ORANGE}"/>`;

const logos = new Map<string, Promise<Buffer>>();
/** A club logo (path under public/) on a white circle. */
export function logo(file: string, size: number): Promise<Buffer> {
  const key = `${file}@${size}`;
  if (!logos.has(key)) {
    const circle = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`);
    const pad = Math.round(size * 0.07);
    logos.set(
      key,
      (async () => {
        const inner = await sharp(join(root, 'public', file), { density: 300 })
          .resize(size - pad, size - pad, { fit: 'contain', background: '#ffffff00' })
          .png()
          .toBuffer();
        const round = await sharp(circle).composite([{ input: inner }]).png().toBuffer();
        return sharp(round).composite([{ input: circle, blend: 'dest-in' }]).png().toBuffer();
      })(),
    );
  }
  return logos.get(key)!;
}

/** The finished PNG: dark background, the drawing, then the pictures on top. */
export async function card(drawing: string, pictures: sharp.OverlayOptions[]): Promise<Response> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#0e0e0e"/>${drawing}</svg>`;
  const png = await sharp(Buffer.from(svg)).composite(pictures).png({ palette: true, quality: 90 }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}

/** The same as a JPEG, which stays small with a photo in it. The photo, if any, replaces the dark background. */
export async function jpg(drawing: string, pictures: sharp.OverlayOptions[], background?: Buffer): Promise<Response> {
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${background ? '' : `<rect width="${W}" height="${H}" fill="#0e0e0e"/>`}${drawing}</svg>`);
  const layers = background ? [{ input: svg }, ...pictures] : pictures;
  const out = await sharp(background ?? svg).composite(layers).jpeg({ quality: 86, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(out), { headers: { 'Content-Type': 'image/jpeg' } });
}
