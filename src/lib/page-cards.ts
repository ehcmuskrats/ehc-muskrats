// Which share image belongs to which page (drawn in src/pages/og/[lang]/[card].jpg.ts).
import type { Lang } from '../i18n/index.ts';
import { ourGames } from './data.ts';

/** The number of games played is part of the address, so apps that keep a copy fetch the new image after a game. */
const played = ourGames().filter((g) => g.status === 'final').length;

export function pageCard(lang: Lang, card: string, alt: string): { path: string; alt: string } {
  return { path: `og/${lang}/${card}.jpg?v=${played}`, alt };
}
