// Share image of a game (WhatsApp, Facebook, Google): both logos, the score or the start time, and the date.
// No words that need translating, so both languages share one image.
import type { APIRoute } from 'astro';
import type { GameSummary, TeamRef } from '../../types/models.ts';
import { ourGames, hasGamePage, teamName } from '../../lib/data.ts';
import { teamColor } from '../../lib/team-colors.ts';
import { isOurTeam } from '../../config/team.ts';
import { W, BLUE, ORANGE, WHITE, text, triangles, stripeBar, logo, card } from '../../lib/share-card.ts';

const LOGO = 220;

export function getStaticPaths() {
  return ourGames()
    .filter(hasGamePage)
    .map((g) => ({ params: { id: g.id }, props: { game: g } }));
}

export const GET: APIRoute = async ({ props }) => {
  const g = props.game as GameSummary;
  const played = g.status === 'final' || g.status === 'live';
  const color = (t: TeamRef) => (isOurTeam(t) ? BLUE : teamColor(t));
  const code = (t: TeamRef) => (t.short || teamName(t).slice(0, 3)).toUpperCase();
  const date = g.date ? g.date.split('-').reverse().join('.') : '';
  const middle = played && g.homeScore != null ? `${g.homeScore}:${g.awayScore}` : (g.time ?? 'VS');
  const drawing = `${triangles('bottom-left', color(g.home))}${triangles('bottom-right', color(g.away))}${stripeBar}
    ${text(date, W / 2, 104, 54, '#c9c9c9')}
    ${text(middle, W / 2, 372, played ? 270 : 190, WHITE)}
    ${text(code(g.home), 200, 460, 96, isOurTeam(g.home) ? ORANGE : WHITE)}
    ${text(code(g.away), W - 200, 460, 96, isOurTeam(g.away) ? ORANGE : WHITE)}
    ${text('MUSKRATS.AT', W / 2, 560, 44, WHITE)}`;
  return card(drawing, [
    ...(g.home.logo ? [{ input: await logo(g.home.logo, LOGO), left: 200 - LOGO / 2, top: 140 }] : []),
    ...(g.away.logo ? [{ input: await logo(g.away.logo, LOGO), left: W - 200 - LOGO / 2, top: 140 }] : []),
  ]);
};
