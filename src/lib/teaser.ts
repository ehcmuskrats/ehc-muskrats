// One or two sentences under a recap headline: how the game went, and a player the headline does not mention.
// Everything is read off the goal list and the player lines of the game report, nothing is guessed.
import type { Game } from '../types/models.ts';
import type { Lang } from '../i18n/index.ts';
import { teamName } from './data.ts';
import { isOurTeam } from '../config/team.ts';

const DE = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
const EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export function teaser(game: Game, lang: Lang, title: string): string {
  const de = lang === 'de';
  const L = (d: string, e: string) => (de ? d : e);
  const side = isOurTeam(game.home) ? 'home' : 'away';
  const opp = teamName(side === 'home' ? game.away : game.home);
  const us = (side === 'home' ? game.homeScore : game.awayScore) ?? 0;
  const them = (side === 'home' ? game.awayScore : game.homeScore) ?? 0;
  const goals = [...game.goals].filter((g) => g.period !== 'SO').sort((a, b) => a.time - b.time);
  const score = (a: number, b: number) => L(`${a}:${b}`, `${a}–${b}`);
  const minute = (t: number) => Math.floor(t / 60) + 1;
  const out: string[] = [];

  // Score after every goal, ours first.
  let a = 0;
  let b = 0;
  const steps = goals.map((g) => (g.team === side ? a++ : b++, { a, b, t: g.time }));
  const last = steps.at(-1);
  // Only when the goal list matches the final score (forfeits and shootouts do not).
  if (last && last.a === us && last.b === them) {
    const low = steps.reduce((m, s) => (s.a - s.b < m.a - m.b ? s : m));
    const high = steps.reduce((m, s) => (s.a - s.b > m.a - m.b ? s : m));
    const ties = steps.filter((s) => s.a === s.b);
    const tie = ties.at(-1);
    if (us > them) {
      if (low.a < low.b)
        out.push(L(`Die Muskrats lagen ${score(low.a, low.b)} zurück und haben das Spiel noch gedreht.`, `The Muskrats were down ${score(low.a, low.b)} and turned the game around.`));
      else if (!tie)
        out.push(L(`Die Muskrats gingen in der ${minute(steps[0].t)}. Minute in Führung und gaben sie nicht mehr her.`, `The Muskrats went ahead in minute ${minute(steps[0].t)} and never gave up the lead.`));
      else
        out.push(L(`Beim ${score(tie.a, tie.b)} war noch alles offen, dann zogen die Muskrats davon.`, `It was still ${score(tie.a, tie.b)} before the Muskrats pulled away.`));
    } else if (us < them) {
      if (high.a > high.b && high.a === us)
        out.push(L(`Nach dem ${score(high.a, high.b)} für die Muskrats traf nur noch ${opp}.`, `After the Muskrats went up ${score(high.a, high.b)}, only ${opp} scored.`));
      else if (high.a > high.b)
        out.push(L(`Die Muskrats führten schon ${score(high.a, high.b)}, am Ende reichte es nicht.`, `The Muskrats led ${score(high.a, high.b)}, but it wasn't enough in the end.`));
      else if (tie)
        out.push(L(`Die Muskrats kamen zum ${score(tie.a, tie.b)} zurück, dann ging ${opp} endgültig in Führung.`, `The Muskrats fought back to ${score(tie.a, tie.b)} before ${opp} went ahead for good.`));
      else
        out.push(L(`${opp} traf in der ${minute(steps[0].t)}. Minute zuerst und lag bis zum Schluss vorne.`, `${opp} scored first in minute ${minute(steps[0].t)} and led until the end.`));
    } else out.push(L('Am Ende konnte sich keine der beiden Mannschaften durchsetzen.', 'Neither team could find a winner.'));
  }

  const lines = [...game.skaters[side]].filter((l) => l.g + l.a > 0).sort((x, y) => y.g + y.a - (x.g + x.a) || y.g - x.g);
  const star = lines.find((l) => !title.toLowerCase().includes(l.player.last.toLowerCase()));
  if (star) {
    const n = (k: number, one: string, many: string, article: string) => (k === 1 ? `${article} ${one}` : `${(de ? DE : EN)[k] ?? k} ${many}`);
    const bits = [
      star.g > 0 && n(star.g, L('Tor', 'goal'), L('Tore', 'goals'), L('ein', 'one')),
      star.a > 0 && n(star.a, 'Assist', 'Assists', L('einen', 'one')),
    ].filter(Boolean) as string[];
    const what = bits.join(L(' und ', ' and '));
    const name = `${star.player.first} ${star.player.last}`;
    if (us === 1 && star.g === 1) out.push(L(`Das einzige Tor der Muskrats erzielte ${name}.`, `${name} scored the only Muskrats goal.`));
    else if (!star.a) out.push(L(`${name} erzielte ${what}.`, `${name} scored ${what}.`));
    else out.push(L(`${name} kam auf ${what}.`, `${name} had ${what.replace(/Assist/g, 'assist')}.`));
  }
  return out.join(' ');
}
