import { isOurTeam } from '../config/team.ts';
import type { TeamRef } from '../types/models.ts';

// Three colours per team, taken from its logo (very dark blues and greens lifted a little so they show on black; black itself is a dark grey).
// Order: outer stripes, thin inner stripes, middle stripe. Laid out like our own jersey stripe (--stripes in global.css).
// `main` is the single colour for the triangles on the game page; it has to show on both black and white.
interface Colors {
  main: string;
  stripes: [string, string, string];
}
const COLORS: Record<string, Colors> = {
  CSH: { main: '#1f93a0', stripes: ['#2992a7', '#ffffff', '#454545'] },
  DRA: { main: '#1f8a3b', stripes: ['#1f7a2e', '#ffffff', '#0b4a12'] },
  DUK: { main: '#ffd800', stripes: ['#ffd800', '#ffffff', '#1b2196'] },
  EVE: { main: '#c8342b', stripes: ['#0f4c8f', '#ffffff', '#fca201'] },
  HZB: { main: '#f05a1e', stripes: ['#fd4e04', '#ffffff', '#454545'] },
  RAB: { main: '#e8622a', stripes: ['#e87028', '#454545', '#7d7c80'] },
  RAC: { main: '#d8232a', stripes: ['#939597', '#ffffff', '#fe0404'] },
  RAN: { main: '#1fc41f', stripes: ['#00d800', '#454545', '#008a00'] },
  SBL: { main: '#1d6a80', stripes: ['#0a6480', '#f9c503', '#ea8a1f'] },
  SCO: { main: '#3b5c94', stripes: ['#2b4a86', '#ffffff', '#778194'] },
  SÜD: { main: '#8c8c8c', stripes: ['#a0a0a0', '#454545', '#ffffff'] },
  TFL: { main: '#d7372f', stripes: ['#d12e29', '#ffffff', '#454545'] },
  TOK: { main: '#8c8c8c', stripes: ['#817d7a', '#ffffff', '#3a322d'] },
  TST: { main: '#c8232c', stripes: ['#ba2025', '#ffffff', '#5d6038'] },
  UNO: { main: '#5aa5dc', stripes: ['#4487ea', '#ffffff', '#a1bfce'] },
  UTD: { main: '#c8102e', stripes: ['#c00926', '#ffffff', '#0d3f7d'] },
  WIZ: { main: '#2f86c9', stripes: ['#0179c7', '#454545', '#f77623'] },
  WOF: { main: '#2b3fb0', stripes: ['#2b3fb0', '#ffffff', '#8a8e8c'] },
  WSC: { main: '#8c8c8c', stripes: ['#8c8c8c', '#454545', '#ffffff'] },
};
const OURS: Colors = { main: 'var(--brand-blue)', stripes: ['var(--brand-blue)', '#ffffff', 'var(--orange)'] };
const UNKNOWN: Colors = { main: '#8c8c8c', stripes: ['#8c8c8c', '#ffffff', '#5a5a5a'] };

// Second teams ("RAN2", "TOK 3") share the colours of the club.
const colors = (team: TeamRef): Colors =>
  isOurTeam(team) ? OURS : (COLORS[(team.short ?? '').replace(/[\s\d]/g, '')] ?? UNKNOWN);

export const teamColor = (team: TeamRef): string => colors(team).main;

/** Blue or blue-ish, so it would be mistaken for our own blue in a chart. */
function isBlueish(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d < 0.15) return false;
  const hue = max === r ? (((g - b) / d + 6) % 6) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return hue >= 180 && hue <= 265;
}

/** Chart colours for one of our games: the opponent in its colour, we in blue, or in orange when the opponent is blue. */
export function gameColors(opponent: TeamRef): string {
  const them = colors(opponent).main;
  // Orange stays solid in the graph: see-through on black it turns brown.
  return `--us:${isBlueish(them) ? 'var(--orange);--us-fill:0.92' : 'var(--blue)'};--them:${them}`;
}

/** Inline style that turns every jersey stripe inside the element into this team's stripes. */
export function teamStripes(team: TeamRef): string {
  const [a, b, c] = colors(team).stripes;
  const g = `${a} 0 22%,${b} 22% 34%,${c} 34% 66%,${b} 66% 78%,${a} 78%`;
  return `--stripes:linear-gradient(to bottom,${g});--stripes-h:linear-gradient(to right,${g})`;
}
