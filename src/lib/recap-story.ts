// "How it unfolded": a short, factual story of a game, built only from the WEHV game report
// (goal times, scorers, situations, time leading/tied/trailing, penalty kill). Nothing is guessed:
// every sentence states something that can be read off the goal list or the official team stats.
import type { Game, Goal, PlayerRef } from '../types/models.ts';
import type { Lang } from '../i18n/index.ts';
import { teamName } from './data.ts';
import { isOurTeam } from '../config/team.ts';

const nm = (p: PlayerRef | null) => (p ? `${p.first} ${p.last}` : '?');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Game clock without a leading zero: "1:48", "37:10". */
const clock = (g: Goal) => g.timeLabel.replace(/^0(?=\d)/, '');
const DE_TIMES = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const EN_NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** "fünfmal" / "5-mal" for larger numbers. */
const times = (n: number) => (DE_TIMES[n] ? `${DE_TIMES[n]}mal` : `${n}-mal`);
const num = (n: number) => EN_NUM[n] ?? String(n);

/** Minutes, rounded, with the right noun: "24 Minuten" / "1 minute". */
function mins(lang: Lang, sec: number): string {
  const n = Math.max(1, Math.round(sec / 60));
  return lang === 'de' ? `${n} ${n === 1 ? 'Minute' : 'Minuten'}` : `${n} ${n === 1 ? 'minute' : 'minutes'}`;
}

function situation(lang: Lang, g: Goal): string {
  const de = lang === 'de';
  if (g.emptyNet) return de ? ' ins leere Tor' : ' into the empty net';
  if (g.penaltyShot) return de ? ' per Penalty' : ' on a penalty shot';
  if (/^SH/.test(g.situation)) return de ? ' in Unterzahl' : ' shorthanded';
  if (/^PP/.test(g.situation)) return de ? ' im Power Play' : ' on the power play';
  return '';
}

export function recapStory(game: Game, lang: Lang): string[] {
  const de = lang === 'de';
  const usSide: 'home' | 'away' = isOurTeam(game.home) ? 'home' : 'away';
  const opp = teamName(usSide === 'home' ? game.away : game.home);
  const goals = [...game.goals].filter((g) => g.period !== 'SO').sort((a, b) => a.time - b.time);
  if (!goals.length) return [];
  const usName = de ? 'die Muskrats' : 'the Muskrats';
  const who = (side: string) => (side === usSide ? usName : opp);
  const end = Math.max((game.numberOfPeriods || 3) * (game.periodLength || 0), goals.at(-1)!.time);

  // Chronological sentences, keyed by game time so they read in order.
  const events: { t: number; s: string }[] = [];
  const add = (t: number, s: string) => events.push({ t, s: cap(s) });

  // 1) The opening goal.
  const first = goals[0];
  add(
    first.time,
    first.team === usSide
      ? de
        ? `nach ${clock(first)} Minuten brachte ${nm(first.scorer)} die Muskrats${situation(lang, first)} in Führung.`
        : `${nm(first.scorer)} put the Muskrats ahead${situation(lang, first)} at ${clock(first)}.`
      : de
        ? `${opp} ging nach ${clock(first)} Minuten durch ${nm(first.scorer)}${situation(lang, first)} in Führung.`
        : `${opp} took the lead at ${clock(first)} through ${nm(first.scorer)}${situation(lang, first)}.`,
  );

  // 2) Walk the game state between goals (diff = our goals minus theirs).
  let diff = 0;
  let from = 0;
  let leadChanges = 0;
  let maxLead = 0;
  let lastLeader = 0;
  let heldBefore = false;
  // When the current state (ahead / level / behind) began: a lead or deficit can span several goals
  // (1:0, 2:0, 2:1 …), so its length is measured from the goal that broke the tie, not the last goal.
  let since = 0;
  for (const g of goals) {
    const len = g.time - from;
    const stateLen = g.time - since;
    const next = diff + (g.team === usSide ? 1 : -1);
    const scorer = nm(g.scorer);
    const before = events.length;
    if (diff !== 0 && next === 0 && stateLen >= 5 * 60) {
      // A lead held for a while, then the equaliser.
      add(
        g.time,
        diff > 0
          ? de
            ? `${heldBefore ? 'auch diese Führung' : 'die Führung'} hielt ${mins(lang, stateLen)}, dann glich ${scorer} für ${opp} bei ${clock(g)} zum ${g.score} aus.`
            : `${heldBefore ? 'that lead also' : 'the lead'} lasted ${mins(lang, stateLen)} until ${scorer} tied it for ${opp} at ${clock(g)} (${g.score.replace(':', '–')}).`
          : de
            ? `nach ${mins(lang, stateLen)} Rückstand glich ${scorer} bei ${clock(g)} zum ${g.score} aus.`
            : `after ${mins(lang, stateLen)} behind, ${scorer} tied it at ${clock(g)} (${g.score.replace(':', '–')}).`,
      );
      if (diff > 0) heldBefore = true;
    } else if (diff === 0 && from > 0 && len >= 10 * 60) {
      // A long stretch at a tie, broken by a goal.
      const [h] = g.score.split(':').map(Number);
      const level = g.team === 'home' ? h - 1 : h; // the tied score before this goal
      add(
        g.time,
        de
          ? `danach blieb es ${mins(lang, len)} lang beim ${level}:${level}, bis ${scorer} ${who(g.team)}${situation(lang, g)} bei ${clock(g)} in Führung brachte.`
          : `it stayed ${level}–${level} for ${mins(lang, len)} until ${scorer} put ${who(g.team)} ahead${situation(lang, g)} at ${clock(g)}.`,
      );
    }
    const leader = Math.sign(next);
    // A team goes ahead from a tie and nothing above told it yet ("wieder" if it had led before).
    if (g !== first && diff === 0 && events.length === before) {
      const again = leader === lastLeader;
      add(
        g.time,
        de
          ? `bei ${clock(g)} ${g.team === usSide ? 'gingen' : 'ging'} ${who(g.team)} durch ${scorer}${situation(lang, g)} ${again ? 'wieder ' : ''}in Führung.`
          : `at ${clock(g)} ${scorer} put ${who(g.team)} ${again ? 'back ' : ''}ahead${situation(lang, g)}.`,
      );
    }
    if (leader !== 0 && lastLeader !== 0 && leader !== lastLeader) leadChanges++;
    if (leader !== 0) lastLeader = leader;
    if (Math.sign(next) !== Math.sign(diff)) since = g.time;
    diff = next;
    maxLead = Math.max(maxLead, diff);
    from = g.time;
  }
  // A tie that lasted to the end.
  if (diff === 0 && end - from >= 5 * 60 && from > 0)
    add(end, de ? `danach fielen keine Tore mehr.` : `there were no more goals after that.`);

  // 3) The longest scoring run (3+ goals in a row by one team), with how fast it came.
  let best: Goal[] = [];
  let cur: Goal[] = [];
  for (const g of goals) {
    cur = cur.length && cur[0].team === g.team ? [...cur, g] : [g];
    if (cur.length >= best.length) best = cur;
  }
  if (best.length >= 3) {
    const [a, z] = [best[0], best.at(-1)!];
    // Told as a summary once the run is over, so it doesn't jump ahead of the story.
    add(
      z.time + 0.5,
      best[0].team === usSide
        ? de
          ? `insgesamt trafen die Muskrats zwischen ${clock(a)} und ${clock(z)} ${times(best.length)} in Folge.`
          : `in all, the Muskrats scored ${num(best.length)} unanswered goals between ${clock(a)} and ${clock(z)}.`
        : de
          ? `insgesamt traf ${opp} zwischen ${clock(a)} und ${clock(z)} ${times(best.length)} in Folge.`
          : `in all, ${opp} scored ${num(best.length)} unanswered goals between ${clock(a)} and ${clock(z)}.`,
    );
  }

  // 4) Two goals by the same team within a minute (first time it happened).
  for (let i = 1; i < goals.length; i++) {
    const [p, q] = [goals[i - 1], goals[i]];
    const gap = q.time - p.time;
    if (q.team !== p.team || gap > 60) continue;
    const same = p.scorer && q.scorer && nm(p.scorer) === nm(q.scorer);
    add(
      q.time + 0.6,
      same
        ? de
          ? `${nm(q.scorer)} traf dabei zweimal innerhalb von ${gap} Sekunden (${clock(p)}, ${clock(q)}).`
          : `${nm(q.scorer)} scored twice within ${gap} seconds (${clock(p)}, ${clock(q)}).`
        : de
          ? `${nm(p.scorer)} und ${nm(q.scorer)} trafen innerhalb von ${gap} Sekunden (${clock(p)}, ${clock(q)}).`
          : `${nm(p.scorer)} and ${nm(q.scorer)} scored ${gap} seconds apart (${clock(p)}, ${clock(q)}).`,
    );
    break;
  }

  const out: string[] = [events.sort((a, b) => a.t - b.t).map((e) => e.s).join(' ')];

  // Second paragraph: the numbers behind it.
  const facts: string[] = [];
  const byScorer = new Map<string, { n: number; side: string }>();
  for (const g of goals) {
    if (!g.scorer) continue;
    const k = nm(g.scorer);
    byScorer.set(k, { n: (byScorer.get(k)?.n ?? 0) + 1, side: g.team });
  }
  for (const [k, v] of byScorer)
    if (v.n >= 3)
      facts.push(
        v.side === usSide
          ? de
            ? `${k} traf ${times(v.n)}${v.n === 3 ? ' (Hattrick)' : ''}.`
            : `${k} scored ${num(v.n)} goals${v.n === 3 ? ' (a hat trick)' : ''}.`
          : de
            ? `Bei ${opp} traf allein ${k} ${times(v.n)}.`
            : `${k} alone scored ${num(v.n)} for ${opp}.`,
      );
  if (leadChanges >= 2)
    facts.push(de ? `Die Führung wechselte ${times(leadChanges)}.` : `The lead changed hands ${leadChanges === 2 ? 'twice' : `${num(leadChanges)} times`}.`);
  const ts = game.teamStats?.[usSide];
  if (ts && ts.timeLeading + ts.timeTied + ts.timeTrailing > 0) {
    const parts: string[] = [];
    if (ts.timeLeading > 0) parts.push(de ? `${mins(lang, ts.timeLeading)} in Führung` : `led for ${mins(lang, ts.timeLeading)}`);
    if (ts.timeTied > 0) parts.push(de ? `${mins(lang, ts.timeTied)} unentschieden` : `were level for ${mins(lang, ts.timeTied)}`);
    if (ts.timeTrailing > 0) parts.push(de ? `${mins(lang, ts.timeTrailing)} im Rückstand` : `trailed for ${mins(lang, ts.timeTrailing)}`);
    const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')}${de ? ' und ' : ' and '}${xs.at(-1)}` : xs[0]);
    facts.push(de ? `Unterm Strich lagen die Muskrats ${join(parts)}.` : `Overall the Muskrats ${join(parts)}.`);
  }
  if (maxLead >= 2 && diff <= 0)
    facts.push(de ? `Dabei hatten die Muskrats zwischenzeitlich mit ${maxLead} Toren geführt.` : `At one point the Muskrats had led by ${maxLead}.`);
  if (ts && ts.pkSituations >= 2 && ts.pkKilled === ts.pkSituations)
    facts.push(
      de
        ? `In Unterzahl blieben die Muskrats ohne Gegentor (${ts.pkKilled} von ${ts.pkSituations} überstanden).`
        : `The penalty kill was perfect: ${ts.pkKilled} for ${ts.pkSituations}.`,
    );
  if (facts.length) out.push(facts.join(' '));
  return out;
}
