// Headlines for the automatic recaps: several angles per game, best first (comeback, a player's big night, a streak …).
// recaps.ts picks one that the last few recaps did not use, so the news list doesn't read the same on every line.
import type { Game } from '../types/models.ts';
import type { Lang } from '../i18n/index.ts';
import { side, teamName, ourScore } from './data.ts';

const DE = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
const EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const DE_ORD = ['', 'Erster', 'Zweiter', 'Dritter', 'Vierter', 'Fünfter', 'Sechster', 'Siebter', 'Achter', 'Neunter', 'Zehnter'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export interface Headline {
  angle: string;
  title: string;
}

/** @param before Our earlier games this season, oldest first. */
export function headlines(game: Game, before: Game[], lang: Lang): Headline[] {
  const de = lang === 'de';
  const us = side(game);
  const { us: f, them: a } = ourScore(game);
  if (f == null || a == null) return [];
  const opp = teamName(us === 'home' ? game.away : game.home);
  const s = de ? `${f}:${a}` : `${f}–${a}`;
  const n = (x: number) => (de ? DE : EN)[x] ?? String(x);
  const out: Headline[] = [];
  const add = (angle: string, d: string, e: string) => out.push({ angle, title: de ? d : e });

  const result = (g: Game) => Math.sign((ourScore(g).us ?? 0) - (ourScore(g).them ?? 0));
  let streak = 0;
  for (const g of [...before].reverse()) if (result(g) > 0) streak++;
  else break;
  let diff = 0;
  let worst = 0;
  let best = 0;
  for (const g of game.goals.filter((x) => x.period !== 'SO').sort((x, y) => x.time - y.time)) {
    diff += g.team === us ? 1 : -1;
    worst = Math.min(worst, diff);
    best = Math.max(best, diff);
  }
  const top = [...game.skaters[us]].sort((x, y) => y.g - x.g || y.a - x.a)[0];
  const points = [...game.skaters[us]].sort((x, y) => y.g + y.a - (x.g + x.a))[0];
  const late = game.shootout ? (de ? ' im Penaltyschießen' : ' in a shootout') : game.overtime ? (de ? ' nach Verlängerung' : ' in overtime') : '';

  if (f > a) {
    if (late) add('late', `Muskrats gewinnen${late} ${s} gegen ${opp}`, `Muskrats win ${s}${late} against ${opp}`);
    if (worst <= -2) add('comeback', `Nach ${n(-worst)} Toren Rückstand noch ${s} gegen ${opp} gewonnen`, `Muskrats come back from ${n(-worst)} down to beat ${opp} ${s}`);
    if (a === 0) add('shutout', `${opp} bleibt beim ${s} ohne Tor`, `Muskrats shut out ${opp} ${s}`);
    if (top?.g >= 3) add('goals', `${cap(n(top.g))} Tore von ${top.player.last} beim ${s} gegen ${opp}`, `${cap(n(top.g))} goals for ${top.player.last} in ${s} win over ${opp}`);
    if (streak >= 2) add('streak', `${DE_ORD[streak + 1] ?? `${streak + 1}.`} Sieg in Folge, diesmal ${s} gegen ${opp}`, `${s} over ${opp} makes it ${n(streak + 1)} wins in a row`);
    if (f - a >= 5) add('rout', `Klare Sache gegen ${opp}, ${s}`, `No contest as Muskrats roll past ${opp} ${s}`);
    if (f - a === 1) add('close', `Knapper ${s}-Sieg gegen ${opp}`, `Muskrats edge ${opp} ${s}`);
    if (points && points.g + points.a >= 4) add('points', `${points.player.last} mit ${n(points.g + points.a)} Punkten beim ${s} gegen ${opp}`, `${cap(n(points.g + points.a))}-point night for ${points.player.last} in ${s} win over ${opp}`);
    if (f >= 7) add('goalfest', `${cap(n(f))} Tore gegen ${opp}, Endstand ${s}`, `Muskrats put ${n(f)} past ${opp}`);
    add('win', `${s}-Sieg gegen ${opp}`, `${s} win over ${opp}`);
    add('win2', `Muskrats schlagen ${opp} ${s}`, `Muskrats beat ${opp} ${s}`);
  } else if (f < a) {
    if (late) add('late', `Muskrats verlieren${late} ${s} gegen ${opp}`, `Muskrats fall ${s}${late} against ${opp}`);
    if (best >= 2) add('lead', `${cap(n(best))} Tore Vorsprung reichen gegen ${opp} nicht`, `${cap(n(best))}-goal lead not enough against ${opp}`);
    if (streak >= 3) add('streak-end', `Siegesserie endet mit einem ${s} gegen ${opp}`, `Winning streak ends with ${s} loss to ${opp}`);
    if (a - f >= 4) add('heavy', `Nichts zu holen gegen ${opp}, ${s}`, `Tough night against ${opp} ends ${s}`);
    if (a - f === 1) add('close', `Knappe ${s}-Niederlage gegen ${opp}`, `Muskrats fall just short against ${opp}, ${s}`);
    if (top?.g >= 2) add('goals', `${cap(n(top.g))} Tore von ${top.player.last} reichen gegen ${opp} nicht`, `${cap(n(top.g))} goals from ${top.player.last} not enough against ${opp}`);
    add('loss', `${s}-Niederlage gegen ${opp}`, `${s} loss to ${opp}`);
    add('loss2', `Muskrats verlieren ${s} gegen ${opp}`, `Muskrats lose ${s} to ${opp}`);
  } else {
    if (worst <= -2) add('comeback', `Rückstand aufgeholt, ${s} gegen ${opp}`, `Muskrats rally to tie ${opp} ${s}`);
    add('tie', `Punkteteilung beim ${s} gegen ${opp}`, `Muskrats and ${opp} share the points, ${s}`);
    add('tie2', `Kein Sieger beim ${s} gegen ${opp}`, `No winner in ${s} tie with ${opp}`);
  }
  return out;
}
