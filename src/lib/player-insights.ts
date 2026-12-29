// Build-time insights for the player dashboard: tiles, chart data, split cards and fun facts.
// Only uses data WEHV provides (goals, assists, PIM, GWG, PP/SH, periods, opponents, results).
import type { GameSummary, PlayerGameLine, PlayerProfile, TeamRef } from '../types/models.ts';
import type { Lang } from '../i18n/index.ts';
import { formatDate, formatNumber } from '../i18n/index.ts';
import { crazyFacts } from './fun-facts.ts';
import { seasonPath, games, ourGames, sortByDate, opponent, teamName, currentSeasonId, derived } from './data.ts';

export type Metric = 'p' | 'g' | 'a' | 'pim' | 'ga';

export interface ChartBar {
  label: string; // opponent code or season "25/26"
  sub: string; // date or GP
  href: string | null; // game page (relative, without lang) or null
  values: Partial<Record<Metric, number>>;
  result?: string | null;
}

export interface SplitCard {
  key: string;
  title: string;
  main: string; // big value, e.g. "1.94"
  unit: string; // e.g. "PTS/GP"
  detail: string; // e.g. "33 PTS in 17 GP"
  tone: 'good' | 'bad' | 'neutral' | 'accent';
}

export interface Fact {
  /** Higher = more interesting; the no-JS fallback shows the top ones. */
  weight: number;
  icon: 'target' | 'clock' | 'fire' | 'trophy' | 'link' | 'bolt' | 'shield' | 'star';
  title: string;
  text: string;
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const pts = (g: PlayerGameLine) => g.g + g.a;
const shortSeason = (s: string) => s.slice(2).replace('-', '/');

export function nextOpponentGame(): GameSummary | undefined {
  const now = Date.now();
  return sortByDate(ourGames()).find((g) => g.status === 'scheduled' && g.timestamp != null && g.timestamp > now);
}

/**
 * @param sid Season to focus tiles, "last 10" chart and split cards on (default: player's latest season).
 *            Career chart and fun facts are always career-wide.
 */
export function playerInsights(p: PlayerProfile, lang: Lang, sid?: string) {
  const de = lang === 'de';
  const L = (d: string, e: string) => (de ? d : e);
  const fmt = (n: number | null, d = 2) => formatNumber(lang, n, d);
  const latestSid = p.seasons[0]?.season;
  const focus = sid ?? latestSid;
  const isLatest = focus === latestSid;

  // Games with a report, oldest → newest. Goalie games use the goalie line.
  const fullLog = [...p.games].filter((g) => g.date).sort((a, b) => (a.date! < b.date! ? -1 : 1));
  const log = isLatest ? fullLog : fullLog.filter((g) => g.season === focus);
  const skaterLog = log.filter((g) => !g.goalie);
  const goalieLog = log.filter((g) => g.goalie && g.goalie.toi > 0);
  const careerSkaterLog = fullLog.filter((g) => !g.goalie);
  const careerGoalieLog = fullLog.filter((g) => g.goalie && g.goalie.toi > 0);
  const isGoalie = p.isGoalie;

  // ---------- chart: last 10 games ----------
  const recentSrc = (isGoalie ? goalieLog : skaterLog).slice(-10);
  // Early in a season the last ten games reach back into an earlier one: the chart says since when.
  const oldest = recentSrc[0]?.season;
  const recentSince = isLatest && oldest && oldest !== focus ? oldest.replace('-', '/') : null;
  const recent: ChartBar[] = recentSrc.map((g) => ({
    label: g.opponent.short || teamName(g.opponent).slice(0, 3),
    sub: g.date ? `${g.date.slice(8, 10)}.${g.date.slice(5, 7)}.` : '',
    href: `games/${g.gameId}/`,
    values: isGoalie ? { ga: g.goalie!.ga } : { p: pts(g), g: g.g, a: g.a, pim: g.pim },
    result: g.result,
  }));

  // ---------- chart: per season (career view) ----------
  const seasonBars: ChartBar[] = [...p.seasons]
    .sort((a, b) => a.season.localeCompare(b.season))
    .filter((s) => (isGoalie ? s.goalieGp > 0 : s.gp > 0))
    .map((s) => ({
      label: shortSeason(s.season),
      sub: `${isGoalie ? s.goalieGp : s.gp} GP`,
      href: seasonPath('stats', s.season),
      values: isGoalie ? { ga: s.ga } : { p: s.p, g: s.g, a: s.a, pim: s.pim },
    }));

  // ---------- tiles ----------
  const cur = p.seasons.find((s) => s.season === focus) ?? p.seasons.find((s) => s.season === currentSeasonId) ?? p.seasons[0];
  const last5 = skaterLog.slice(-5);
  const last10 = skaterLog.slice(-10);
  const sum = (list: PlayerGameLine[], f: (g: PlayerGameLine) => number) => list.reduce((n, g) => n + f(g), 0);
  // current point streak (consecutive most recent games with ≥1 point)
  let streak = 0;
  for (let i = skaterLog.length - 1; i >= 0 && pts(skaterLog[i]) > 0; i--) streak++;
  const tiles = isGoalie
    ? [
        { k: 'GP', v: String(cur?.goalieGp ?? 0), sub: cur ? shortSeason(cur.season) : '', accent: false },
        { k: 'GAA', v: fmt(cur?.gaa ?? null), sub: cur ? shortSeason(cur.season) : '', accent: true },
        { k: 'GA', v: String(cur?.ga ?? 0), sub: cur ? shortSeason(cur.season) : '', accent: false },
        { k: L('KARRIERE', 'CAREER'), v: String(p.career.goalieGp), sub: 'GP', accent: false },
      ]
    : [
        { k: 'PTS', v: String(cur?.p ?? 0), sub: cur ? shortSeason(cur.season) : '', accent: true },
        { k: 'PTS/GP', v: cur && cur.gp ? fmt(cur.p / cur.gp) : '–', sub: cur ? shortSeason(cur.season) : '', accent: false },
        { k: 'L5 PTS', v: String(sum(last5, pts)), sub: last5[0] && last5[0].season !== last5.at(-1)!.season ? L(`letzte 5 seit ${shortSeason(last5[0].season)}`, `last 5 since ${shortSeason(last5[0].season)}`) : L('letzte 5', 'last 5'), accent: false },
        { k: L('SERIE', 'STREAK'), v: String(streak), sub: L('Spiele mit Punkt', 'games with a point'), accent: streak >= 3 },
        { k: L('KARRIERE', 'CAREER'), v: String(p.career.p), sub: 'PTS', accent: false },
      ];

  // ---------- split cards ----------
  const splits: SplitCard[] = [];
  if (!isGoalie) {
    const seasonsDesc = [...p.seasons]
      .filter((s) => s.gp > 0 && s.season <= (focus ?? '9999'))
      .sort((a, b) => b.season.localeCompare(a.season));
    const [thisS, lastS] = seasonsDesc;
    if (thisS) {
      const a = thisS.p / thisS.gp;
      const b = lastS ? lastS.p / lastS.gp : null;
      splits.push({
        key: 'this',
        title: `${L('Diese Saison', 'This season')} ${shortSeason(thisS.season)}`,
        main: fmt(a),
        unit: 'PTS/GP',
        detail: `${thisS.p} PTS · ${thisS.gp} GP`,
        tone: b == null ? 'neutral' : a >= b ? 'good' : 'bad',
      });
    }
    if (lastS) {
      splits.push({
        key: 'last',
        title: `${L('Saison davor', 'Previous season')} ${shortSeason(lastS.season)}`,
        main: fmt(lastS.p / lastS.gp),
        unit: 'PTS/GP',
        detail: `${lastS.p} PTS · ${lastS.gp} GP`,
        tone: 'neutral',
      });
    }
    const overall = p.career.gp ? p.career.p / p.career.gp : 0;
    for (const [key, list, title] of [
      ['l5', last5, L('Letzte 5', 'Last 5')],
      ['l10', last10, L('Letzte 10', 'Last 10')],
    ] as const) {
      if (!list.length) continue;
      const v = sum(list, pts) / list.length;
      splits.push({
        key,
        title,
        main: `${sum(list, pts)}`,
        unit: 'PTS',
        detail: `${fmt(v)} PTS/GP · ${sum(list, (g) => g.g)} G · ${sum(list, (g) => g.a)} A`,
        tone: v > overall * 1.1 ? 'good' : v < overall * 0.9 ? 'bad' : 'neutral',
      });
    }
  }
  const next = isLatest ? nextOpponentGame() : undefined;
  if (next) {
    const opp = opponent(next);
    const vs = (isGoalie ? careerGoalieLog : careerSkaterLog).filter((g) => teamName(g.opponent) === teamName(opp));
    const detail = vs.length
      ? isGoalie
        ? `${vs.length} GP · ${vs.reduce((n, g) => n + g.goalie!.ga, 0)} GA`
        : `${vs.length} GP · ${sum(vs, (g) => g.g)} G · ${sum(vs, (g) => g.a)} A`
      : L('Noch kein Spiel gegen sie', 'No games against them yet');
    splits.push({
      key: 'next',
      title: `vs ${opp.short || teamName(opp)} · ${formatDate(lang, next.date)}`,
      main: vs.length ? (isGoalie ? fmt(vs.reduce((n, g) => n + g.goalie!.ga, 0) / vs.length) : String(sum(vs, pts))) : '–',
      unit: isGoalie ? 'GA/GP' : 'PTS',
      detail,
      tone: 'accent',
    });
  }

  // ---------- fun facts ----------
  const facts: Fact[] = [];
  const goals = p.goals;
  const byOpp = new Map<string, { team: TeamRef; g: number; pts: number; gp: number }>();
  for (const g of careerSkaterLog) {
    const e = byOpp.get(teamName(g.opponent)) ?? { team: g.opponent, g: 0, pts: 0, gp: 0 };
    e.g += g.g;
    e.pts += pts(g);
    e.gp++;
    byOpp.set(teamName(g.opponent), e);
  }
  const oppList = [...byOpp.values()];
  const favGoals = [...oppList].sort((a, b) => b.g - a.g || a.gp - b.gp)[0];
  if (favGoals && favGoals.g >= 2) {
    facts.push({
      weight: 9,
      icon: 'target',
      title: L('Lieblingsgegner', 'Favourite opponent'),
      text: L(
        `${favGoals.g} Tore gegen ${teamName(favGoals.team)} – in ${favGoals.gp} Spielen. Mehr als gegen jedes andere Team.`,
        `${favGoals.g} goals against ${teamName(favGoals.team)} in ${favGoals.gp} games – more than against anyone else.`,
      ),
    });
  }
  const bestPpg = oppList.filter((o) => o.gp >= 3).sort((a, b) => b.pts / b.gp - a.pts / a.gp)[0];
  if (bestPpg && bestPpg !== favGoals && bestPpg.pts / bestPpg.gp >= 1) {
    facts.push({
      weight: 6,
      icon: 'star',
      title: L('Punktegarant', 'Point machine'),
      text: L(
        `${fmt(bestPpg.pts / bestPpg.gp)} Punkte pro Spiel gegen ${teamName(bestPpg.team)} (${bestPpg.gp} Spiele).`,
        `${fmt(bestPpg.pts / bestPpg.gp)} points per game against ${teamName(bestPpg.team)} (${bestPpg.gp} games).`,
      ),
    });
  }
  // Favourite period
  const perCount = new Map<string, number>();
  for (const g of goals) perCount.set(g.period, (perCount.get(g.period) ?? 0) + 1);
  const favPer = [...perCount.entries()].sort((a, b) => b[1] - a[1])[0];
  if (favPer && goals.length >= 4) {
    const pct = Math.round((favPer[1] / goals.length) * 100);
    const perName = /^\d$/.test(favPer[0]) ? L(`${favPer[0]}. Drittel`, `period ${favPer[0]}`) : favPer[0];
    facts.push({
      weight: pct >= 45 ? 7 : 4,
      icon: 'clock',
      title: L('Sein Drittel', 'His period'),
      text: L(`${pct} % seiner Tore fallen im ${perName} (${favPer[1]} von ${goals.length}).`, `${pct}% of his goals come in ${perName} (${favPer[1]} of ${goals.length}).`),
    });
  }
  // Best game
  const best = [...careerSkaterLog].sort((a, b) => pts(b) - pts(a) || b.g - a.g)[0];
  if (best && pts(best) >= 3) {
    facts.push({
      weight: 8,
      icon: 'fire',
      title: L('Bestes Spiel', 'Best game'),
      text: L(
        `${pts(best)} Punkte (${best.g} T, ${best.a} A) gegen ${teamName(best.opponent)} am ${formatDate(lang, best.date)}.`,
        `${pts(best)} points (${best.g} G, ${best.a} A) against ${teamName(best.opponent)} on ${formatDate(lang, best.date)}.`,
      ),
    });
  }
  // Hat tricks
  const hats = careerSkaterLog.filter((g) => g.g >= 3).length;
  if (hats > 0) {
    facts.push({
      weight: 9,
      icon: 'trophy',
      title: 'Hattrick',
      text: L(`${hats} ${hats === 1 ? 'Hattrick' : 'Hattricks'} in seiner Muskrats-Karriere.`, `${hats} hat trick${hats === 1 ? '' : 's'} in his Muskrats career.`),
    });
  }
  // Game winners
  const gwg = goals.filter((g) => g.gwg).length;
  if (gwg >= 1) {
    facts.push({
      weight: gwg >= 3 ? 8 : 5,
      icon: 'trophy',
      title: L('Game Winner', 'Game winner'),
      text: L(`${gwg} Game Winning ${gwg === 1 ? 'Goal' : 'Goals'} (GWG).`, `${gwg} game-winning goal${gwg === 1 ? '' : 's'} (GWG).`),
    });
  }
  // Special teams
  const ppg = goals.filter((g) => /^PP/.test(g.situation)).length;
  const shg = goals.filter((g) => /^SH/.test(g.situation)).length;
  if (shg >= 1) {
    facts.push({
      weight: 7,
      icon: 'shield',
      title: L('Shorthanded-Gefahr', 'Shorthanded threat'),
      text: L(`${shg} Shorthanded ${shg === 1 ? 'Goal' : 'Goals'}.`, `${shg} shorthanded goal${shg === 1 ? '' : 's'}.`),
    });
  }
  if (ppg >= 2) {
    facts.push({
      weight: 5,
      icon: 'bolt',
      title: 'Power Play',
      text: L(`${ppg} Power Play Goals – ${Math.round((ppg / goals.length) * 100)} % seiner Tore.`, `${ppg} power-play goals – ${Math.round((ppg / goals.length) * 100)}% of his goals.`),
    });
  }
  // Longest point streak
  let longest = 0;
  let run = 0;
  for (const g of careerSkaterLog) {
    run = pts(g) > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  if (longest >= 3) {
    facts.push({
      weight: longest >= 5 ? 8 : 5,
      icon: 'fire',
      title: L('Punkteserie', 'Point streak'),
      text: L(`Die längste Serie waren ${longest} Spiele in Folge mit mindestens einem Punkt.`, `The longest streak was ${longest} straight games with at least one point.`),
    });
  }
  // Goal frequency
  if (goals.length >= 3 && p.career.gp > 0) {
    const every = p.career.gp / p.career.g;
    facts.push({
      weight: every <= 1.5 ? 6 : 3,
      icon: 'target',
      title: L('Torquote', 'Scoring rate'),
      text: every <= 1
        ? L(`Mehr als ein Tor pro Spiel, im Schnitt ${fmt(p.career.g / p.career.gp)}.`, `More than a goal a game, ${fmt(p.career.g / p.career.gp)} on average.`)
        : L(`Trifft im Schnitt alle ${fmt(every, 1)} Spiele.`, `Scores every ${fmt(every, 1)} games on average.`),
    });
  }
  // Assist partners (from full game reports)
  const setUpBy = new Map<number, { name: string; n: number }>();
  for (const g of goals) for (const a of g.assists) {
    const e = setUpBy.get(a.id) ?? { name: `${a.first} ${a.last}`, n: 0 };
    e.n++;
    setUpBy.set(a.id, e);
  }
  const fed = new Map<number, { name: string; n: number }>();
  for (const game of games.values()) {
    for (const gl of game.goals) {
      if (!gl.scorer || !gl.assists.some((a) => a.id === p.id)) continue;
      const e = fed.get(gl.scorer.id) ?? { name: `${gl.scorer.first} ${gl.scorer.last}`, n: 0 };
      e.n++;
      fed.set(gl.scorer.id, e);
    }
  }
  const topSetUp = [...setUpBy.values()].sort((a, b) => b.n - a.n)[0];
  if (topSetUp && topSetUp.n >= 2) {
    facts.push({
      weight: 6,
      icon: 'link',
      title: L('Bester Vorlagengeber', 'Best set-up man'),
      text: L(`${topSetUp.name} hat ihm ${topSetUp.n} Tore aufgelegt.`, `${topSetUp.name} has set up ${topSetUp.n} of his goals.`),
    });
  }
  const topFed = [...fed.values()].sort((a, b) => b.n - a.n)[0];
  if (topFed && topFed.n >= 2) {
    facts.push({
      weight: 6,
      icon: 'link',
      title: L('Lieblingsabnehmer', 'Favourite target'),
      text: L(`Hat ${topFed.name} ${topFed.n} Tore aufgelegt.`, `Has set up ${topFed.name} for ${topFed.n} goals.`),
    });
  }
  // Team record with him in the lineup
  const decided = fullLog.filter((g) => g.result);
  if (decided.length >= 5) {
    const w = decided.filter((g) => g.result === 'W' || g.result === 'OTW').length;
    facts.push({
      weight: 4,
      icon: 'shield',
      title: L('Mit ihm am Eis', 'With him in the lineup'),
      text: L(
        `Die Muskrats gewinnen ${Math.round((w / decided.length) * 100)} % der Spiele, in denen er dabei ist (${w} von ${decided.length}).`,
        `The Muskrats win ${Math.round((w / decided.length) * 100)}% of games he plays (${w} of ${decided.length}).`,
      ),
    });
  }
  // Most PIM in one game
  const pimGame = [...careerSkaterLog].sort((a, b) => b.pim - a.pim)[0];
  if (pimGame && pimGame.pim >= 9) {
    facts.push({
      weight: 4,
      icon: 'bolt',
      title: L('Strafbank-Rekord', 'Sin-bin record'),
      text: L(`${pimGame.pim} Strafminuten in einem Spiel gegen ${teamName(pimGame.opponent)}.`, `${pimGame.pim} penalty minutes in one game against ${teamName(pimGame.opponent)}.`),
    });
  }
  // Goalie facts
  if (isGoalie && careerGoalieLog.length) {
    const bestG = [...careerGoalieLog].sort((a, b) => a.goalie!.ga - b.goalie!.ga)[0];
    facts.push({
      weight: 7,
      icon: 'shield',
      title: L('Bestes Spiel', 'Best game'),
      text: L(
        `Nur ${bestG.goalie!.ga} Gegentor${bestG.goalie!.ga === 1 ? '' : 'e'} gegen ${teamName(bestG.opponent)} am ${formatDate(lang, bestG.date)}.`,
        `Only ${bestG.goalie!.ga} goal${bestG.goalie!.ga === 1 ? '' : 's'} against vs ${teamName(bestG.opponent)} on ${formatDate(lang, bestG.date)}.`,
      ),
    });
    const wins = careerGoalieLog.filter((g) => g.result === 'W' || g.result === 'OTW').length;
    facts.push({
      weight: 6,
      icon: 'trophy',
      title: L('Siege im Tor', 'Wins in net'),
      text: L(`${wins} Siege in ${careerGoalieLog.length} Spielen im Tor.`, `${wins} wins in ${careerGoalieLog.length} games in net.`),
    });
  }

  facts.push(...historyFacts(p, lang), ...crazyFacts(p, lang));

  facts.sort((a, b) => b.weight - a.weight);
  return { tiles, recent, recentSince, seasonBars, splits, facts, isGoalie };
}

/**
 * Club-history facts: where the player ranks among every Muskrats player ever (points, goals, assists,
 * games, PIM, playoff points, best single season, games in net), who he is chasing, and the next milestone.
 * Chases and milestones are only shown for players active this season.
 */
function historyFacts(p: PlayerProfile, lang: Lang): Fact[] {
  const de = lang === 'de';
  const L = (d: string, e: string) => (de ? d : e);
  const out: Fact[] = [];
  const all = derived.players;
  const active = p.seasons.some((s) => s.season === currentSeasonId);
  const name = (x: PlayerProfile) => `${x.first} ${x.last}`;
  const ord = (n: number) => (de ? `${n}.` : n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

  // de: [plural, record title, dative plural, singular]; en: [plural, record title, singular]
  type Metric = { key: string; val: (x: PlayerProfile) => number; de: [string, string, string, string]; en: [string, string, string]; min: number; chase: number; steps: number[] };
  const metrics: Metric[] = [
    { key: 'p', val: (x) => x.career.p, de: ['Punkte', 'Topscorer', 'Punkten', 'Punkt'], en: ['points', 'scorer', 'point'], min: 10, chase: 15, steps: [50, 100, 150, 200, 250, 300] },
    { key: 'g', val: (x) => x.career.g, de: ['Tore', 'Torschütze', 'Toren', 'Tor'], en: ['goals', 'goal scorer', 'goal'], min: 5, chase: 8, steps: [25, 50, 75, 100, 150, 200] },
    { key: 'a', val: (x) => x.career.a, de: ['Assists', 'Vorlagengeber', 'Assists', 'Assist'], en: ['assists', 'playmaker', 'assist'], min: 5, chase: 8, steps: [25, 50, 75, 100, 150] },
    { key: 'gp', val: (x) => x.career.gp + x.career.goalieGp, de: ['Spiele', 'Dauerbrenner', 'Spielen', 'Spiel'], en: ['games', 'ever-present', 'game'], min: 10, chase: 6, steps: [50, 100, 150, 200] },
    { key: 'pim', val: (x) => x.career.pim, de: ['Strafminuten', 'Bad Boy', 'Strafminuten', 'Strafminute'], en: ['penalty minutes', 'bad boy', 'penalty minute'], min: 20, chase: 0, steps: [] },
  ];

  let rankFacts = 0;
  for (const m of metrics) {
    const mine = m.val(p);
    if (mine < m.min) continue;
    const sorted = [...all].filter((x) => m.val(x) > 0).sort((a, b) => m.val(b) - m.val(a));
    const rank = 1 + sorted.filter((x) => m.val(x) > mine).length;
    const label = de ? m.de[0] : m.en[0];
    const dat = de ? m.de[2] : m.en[0];
    const count = (n: number) => `${n} ${n === 1 ? (de ? m.de[3] : m.en[2]) : label}`;

    // Rank in club history (top 10), at most two of these per player.
    if (rank <= 10 && rankFacts < 2) {
      rankFacts++;
      out.push({
        weight: rank === 1 ? 10 : rank <= 3 ? 9 : 6,
        icon: rank === 1 ? 'trophy' : 'star',
        title: rank === 1 ? L(`Rekord-${m.de[1]}`, `Record ${m.en[1]}`) : L('Vereinsgeschichte', 'Club history'),
        text:
          rank === 1
            ? L(`Mit ${mine} die meisten ${label} in der Geschichte der Muskrats.`, `The most ${label} in Muskrats history, with ${mine}.`)
            : L(`Platz ${rank} der ewigen Muskrats-Liste bei den ${dat} (${mine}).`, `${ord(rank)} on the Muskrats all-time ${label} list (${mine}).`),
      });
    }

    // The chase: who is just ahead (or just behind the leader).
    if (active && m.chase > 0) {
      if (rank > 1) {
        const ahead = sorted.filter((x) => m.val(x) > mine).at(-1)!;
        const gap = m.val(ahead) - mine;
        const targetRank = 1 + sorted.filter((x) => m.val(x) > m.val(ahead)).length;
        if (gap <= m.chase && targetRank <= 10) {
          out.push({
            weight: targetRank === 1 ? 10 : 8,
            icon: 'fire',
            title: L('Auf der Jagd', 'The chase'),
            text:
              targetRank === 1
                ? L(
                    `Nur noch ${count(gap)} hinter ${name(ahead)} – dann ist er die Nummer 1 der Muskrats-Geschichte.`,
                    `Just ${count(gap)} behind ${name(ahead)} – then he is number one in Muskrats history.`,
                  )
                : L(
                    `${count(gap)} ${gap === 1 ? 'fehlt' : 'fehlen'} noch auf ${name(ahead)} (Platz ${targetRank} der ewigen Liste).`,
                    `${count(gap)} behind ${name(ahead)} (${ord(targetRank)} all-time).`,
                  ),
          });
        }
      } else {
        const next = sorted.find((x) => x.id !== p.id && m.val(x) <= mine);
        const lead = next ? mine - m.val(next) : 0;
        const chaserActive = next?.seasons.some((s) => s.season === currentSeasonId);
        if (next && chaserActive && lead <= m.chase) {
          out.push({
            weight: 9,
            icon: 'fire',
            title: L('Unter Druck', 'Under pressure'),
            text: L(
              `${name(next)} ist ihm bei den ${dat} dicht auf den Fersen, es ${lead === 1 ? 'fehlt nur noch eins' : `fehlen nur noch ${lead}`}.`,
              `${name(next)} is only ${count(lead)} behind him on the all-time list.`,
            ),
          });
        }
      }
    }

    // Next round-number milestone.
    const nextStep = m.steps.find((s) => s > mine);
    if (active && nextStep && nextStep - mine <= Math.max(5, Math.round(nextStep * 0.1))) {
      out.push({
        weight: 7,
        icon: 'target',
        title: L('Meilenstein', 'Milestone'),
        text: L(
          `Noch ${nextStep - mine} bis zu ${nextStep} ${dat} für die Muskrats.`,
          `${nextStep - mine} more to reach ${nextStep} Muskrats ${label}.`,
        ),
      });
    }
  }

  // Best single season vs every Muskrats season ever.
  const seasonsAll = all.flatMap((x) => x.seasons.map((s) => ({ x, s })));
  const best = [...p.seasons].sort((a, b) => b.p - a.p)[0];
  if (best && best.p >= 10) {
    const rank = 1 + seasonsAll.filter((r) => r.s.p > best.p).length;
    if (rank <= 5) {
      out.push({
        weight: rank === 1 ? 10 : 8,
        icon: 'trophy',
        title: L('Rekordsaison', 'Record season'),
        text:
          rank === 1
            ? L(
                `${best.p} Punkte in ${best.season.replace('-', '/')} – die beste Saison, die je ein Muskrat gespielt hat.`,
                `${best.p} points in ${best.season.replace('-', '/')} – the best season any Muskrat has ever had.`,
              )
            : L(
                `${best.p} Punkte in ${best.season.replace('-', '/')} – Platz ${rank} der besten Muskrats-Saisonen aller Zeiten.`,
                `${best.p} points in ${best.season.replace('-', '/')} – the ${ord(rank)} best Muskrats season of all time.`,
              ),
      });
    }
  }

  // Playoff scoring.
  const po = p.playoffs.career.p;
  if (po >= 3) {
    const rank = 1 + all.filter((x) => x.playoffs.career.p > po).length;
    if (rank <= 5) {
      out.push({
        weight: rank === 1 ? 9 : 7,
        icon: 'trophy',
        title: L('Playoff-Spezialist', 'Playoff performer'),
        text:
          rank === 1
            ? L(`Mit ${po} die meisten Playoff-Punkte der Vereinsgeschichte.`, `The most playoff points in club history, with ${po}.`)
            : L(`Platz ${rank} der ewigen Playoff-Scorerliste (${po} Punkte).`, `${ord(rank)} on the all-time playoff scoring list (${po} points).`),
      });
    }
  }

  // Goalies: games in net all-time.
  if (p.career.goalieGp >= 5) {
    const rank = 1 + all.filter((x) => x.career.goalieGp > p.career.goalieGp).length;
    if (rank <= 3) {
      out.push({
        weight: rank === 1 ? 10 : 8,
        icon: 'shield',
        title: rank === 1 ? L('Rekord-Goalie', 'Record goalie') : L('Vereinsgeschichte', 'Club history'),
        text:
          rank === 1
            ? L(`Mit ${p.career.goalieGp} die meisten Spiele im Muskrats-Tor.`, `The most games in the Muskrats net, with ${p.career.goalieGp}.`)
            : L(`Platz ${rank} bei den Spielen im Muskrats-Tor (${p.career.goalieGp}).`, `${ord(rank)} for games in the Muskrats net (${p.career.goalieGp}).`),
      });
    }
  }

  // Longevity.
  const n = p.seasons.length;
  if (n >= 4) {
    const rank = 1 + all.filter((x) => x.seasons.length > n).length;
    if (rank <= 5) {
      out.push({
        weight: rank === 1 ? 8 : 5,
        icon: 'star',
        title: L('Urgestein', 'Club legend'),
        text:
          rank === 1
            ? L(`${n} Saisonen im Muskrats-Trikot – mehr als jeder andere.`, `${n} seasons in a Muskrats jersey – more than anyone else.`)
            : L(`${n} Saisonen im Muskrats-Trikot – Platz ${rank} der Vereinsgeschichte.`, `${n} seasons in a Muskrats jersey – ${ord(rank)} in club history.`),
      });
    }
  }
  return out;
}

export { round };
