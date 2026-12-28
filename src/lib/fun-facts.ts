// The odd ones: player facts and team records dug out of the full game reports (goal times, penalties, attendance,
// nationalities). Everything is computed from league data at build time, nothing is typed in.
import type { Game, Goal, PlayerProfile, TeamRef } from '../types/models.ts';
import type { Lang } from '../i18n/index.ts';
import { mmss, formatNumber } from '../i18n/index.ts';
import { games, derived, side, teamName, currentSeasonId } from './data.ts';
import { PENALTY_LABELS as PENALTIES } from '../config/penalties.ts';
import type { Fact } from './player-insights.ts';

interface Rep {
  g: Game;
  us: 'home' | 'away';
  opp: TeamRef;
  ours: number;
  theirs: number;
  goals: Goal[];
}
/** Every played game with a report, oldest first; shootout goals left out. */
const REPS: Rep[] = [...games.values()]
  .filter((g) => g.status === 'final' && g.date && g.homeScore != null && g.awayScore != null)
  .sort((a, b) => (a.date! < b.date! ? -1 : 1))
  .map((g) => {
    const us = side(g);
    return {
      g,
      us,
      opp: us === 'home' ? g.away : g.home,
      ours: us === 'home' ? g.homeScore! : g.awayScore!,
      theirs: us === 'home' ? g.awayScore! : g.homeScore!,
      goals: g.goals.filter((x) => x.period !== 'SO').sort((a, b) => a.time - b.time),
    };
  });
/**
 * Goal times are typed in by hand at the rink. One game (12 Dec 2016) has six goals in the first 27 seconds, and a few
 * have two goals at the same second. Facts about speed skip such games and gaps too short for a new faceoff.
 */
const clockOk = (r: Rep) => r.goals.filter((g) => g.time < 60).length < 5;
const MIN_GAP = 4;
const BY_ID = new Map(REPS.map((r) => [r.g.id, r]));
const FIRST_SEASON = REPS[0]?.g.season;
/** Second teams and renamed ids count as one club. */
const club = (t: TeamRef) => (t.short || t.name).replace(/[\s\d]/g, '');

// de: [noun with article, plural, adjective stem]; en: [noun, plural, adjective]
const NATIONS: Record<string, { de: [string, string, string]; en: [string, string, string] }> = {
  AUT: { de: ['Österreicher', 'Österreicher', 'österreichisch'], en: ['Austrian', 'Austrians', 'Austrian'] },
  CAN: { de: ['Kanadier', 'Kanadier', 'kanadisch'], en: ['Canadian', 'Canadians', 'Canadian'] },
  LAT: { de: ['Lette', 'Letten', 'lettisch'], en: ['Latvian', 'Latvians', 'Latvian'] },
  GER: { de: ['Deutsche', 'Deutschen', 'deutsch'], en: ['German', 'Germans', 'German'] },
  UKR: { de: ['Ukrainer', 'Ukrainer', 'ukrainisch'], en: ['Ukrainian', 'Ukrainians', 'Ukrainian'] },
  SVK: { de: ['Slowake', 'Slowaken', 'slowakisch'], en: ['Slovak', 'Slovaks', 'Slovak'] },
  CZE: { de: ['Tscheche', 'Tschechen', 'tschechisch'], en: ['Czech', 'Czechs', 'Czech'] },
  RUS: { de: ['Russe', 'Russen', 'russisch'], en: ['Russian', 'Russians', 'Russian'] },
  FIN: { de: ['Finne', 'Finnen', 'finnisch'], en: ['Finn', 'Finns', 'Finnish'] },
  SWE: { de: ['Schwede', 'Schweden', 'schwedisch'], en: ['Swede', 'Swedes', 'Swedish'] },
  ESP: { de: ['Spanier', 'Spanier', 'spanisch'], en: ['Spaniard', 'Spaniards', 'Spanish'] },
  USA: { de: ['US-Amerikaner', 'US-Amerikaner', 'US-amerikanisch'], en: ['American', 'Americans', 'American'] },
};
const hasPlayed = (p: PlayerProfile) => p.career.gp + p.career.goalieGp > 0;
const ROSTER = derived.players.filter(hasPlayed);
const MONTHS: Record<Lang, string[]> = {
  de: ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const join = (de: boolean, xs: (string | number)[]) =>
  xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${de ? 'und' : 'and'} ${xs.at(-1)}`;

/** Facts about one player that need the full reports. */
export function crazyFacts(p: PlayerProfile, lang: Lang): Fact[] {
  const de = lang === 'de';
  const L = (d: string, e: string) => (de ? d : e);
  const out: Fact[] = [];
  const add = (weight: number, icon: Fact['icon'], title: [string, string], d: string, e: string) =>
    out.push({ weight, icon, title: L(...title), text: L(d, e) });
  const played = [...p.games].filter((x) => x.date && (!x.goalie || x.goalie.toi > 0)).sort((a, b) => (a.date! < b.date! ? -1 : 1));
  const skated = played.filter((x) => !x.goalie);
  const mine = played.flatMap((x) => {
    const r = BY_ID.get(x.gameId);
    return r ? r.goals.filter((g) => g.scorer?.id === p.id && g.team === r.us).map((g) => ({ g, r, x })) : [];
  });

  // ---------- nationality ----------
  const nat = p.nation ? NATIONS[p.nation] : undefined;
  if (nat && p.nation !== 'AUT' && hasPlayed(p)) {
    const same = ROSTER.filter((x) => x.nation === p.nation);
    if (same.length === 1) {
      const n = p.career.g;
      add(
        10,
        'star',
        ['Einzigartig', 'One of a kind'],
        `Der einzige ${nat.de[0]}, der je für die Muskrats gespielt hat.${n >= 2 ? ` Alle ${n} ${nat.de[2]}en Tore der Vereinsgeschichte gehören ihm.` : ''}`,
        `The only ${nat.en[0]} ever to play for the Muskrats.${n >= 2 ? ` All ${n} ${nat.en[2]} goals in club history are his.` : ''}`,
      );
    } else if (same.length <= 3) {
      const w = same.length === 2 ? L('zwei', 'two') : L('drei', 'three');
      add(8, 'star', ['Seltene Spezies', 'Rare breed'], `Einer von nur ${w} ${nat.de[1]}, die je für die Muskrats gespielt haben.`, `One of only ${w} ${nat.en[1]} ever to play for the Muskrats.`);
    }
    const imports = ROSTER.filter((x) => x.nation && x.nation !== 'AUT').sort((a, b) => b.career.p - a.career.p);
    if (imports[0]?.id === p.id && p.career.p > (imports[1]?.career.p ?? 0))
      add(8, 'trophy', ['Import-König', 'King of the imports'], `Kein Nicht-Österreicher hat für die Muskrats mehr Punkte gesammelt (${p.career.p}).`, `No Muskrat from outside Austria has more points (${p.career.p}).`);
  }

  // ---------- goals ----------
  const own = mine.find(({ g, x }) => x.number != null && Math.floor(g.time / 60) + 1 === x.number);
  if (own)
    add(10, 'clock', ['Kein Zufall', 'Written on his back'], `Hat mit der Nummer ${own.x.number} in der ${own.x.number}. Minute getroffen, gegen ${teamName(own.r.opp)}.`, `Wearing number ${own.x.number}, he scored in minute ${own.x.number} against ${teamName(own.r.opp)}.`);

  const quick = mine.filter((m) => clockOk(m.r)).sort((a, b) => a.g.time - b.g.time)[0];
  if (quick && quick.g.time <= 120)
    add(9, 'bolt', ['Blitzstart', 'Fast start'], `Sein schnellstes Tor fiel nach nur ${quick.g.time < 60 ? `${quick.g.time} Sekunden` : `${mmss(quick.g.time)} Minuten`}, gegen ${teamName(quick.r.opp)}.`, `His quickest goal came just ${quick.g.time < 60 ? `${quick.g.time} seconds` : mmss(quick.g.time)} into a game against ${teamName(quick.r.opp)}.`);

  let gap = Infinity;
  let gapOpp: TeamRef | null = null;
  for (let i = 1; i < mine.length; i++) {
    const d = mine[i].g.time - mine[i - 1].g.time;
    if (mine[i].r === mine[i - 1].r && clockOk(mine[i].r) && d >= MIN_GAP && d < gap) [gap, gapOpp] = [d, mine[i].r.opp];
  }
  if (gapOpp && gap <= 150)
    add(9, 'bolt', ['Doppelschlag', 'Double strike'], `Zwei Tore in ${gap} Sekunden gegen ${teamName(gapOpp)}.`, `Two goals in ${gap} seconds against ${teamName(gapOpp)}.`);

  const buzzer = mine
    .filter(({ g }) => /^\d$/.test(g.period))
    .map((m) => ({ ...m, left: Number(m.g.period) * m.r.g.periodLength - m.g.time }))
    .filter((m) => m.left >= 0 && m.left <= 20)
    .sort((a, b) => a.left - b.left)[0];
  if (buzzer)
    add(
      9,
      'clock',
      ['Mit der Sirene', 'Buzzer beater'],
      `Hat ${buzzer.left <= 1 ? 'in der letzten Sekunde' : `${buzzer.left} Sekunden vor dem Ende`} eines Drittels getroffen, gegen ${teamName(buzzer.r.opp)}.`,
      `Scored ${buzzer.left <= 1 ? 'in the last second' : `with ${buzzer.left} seconds left`} in a period against ${teamName(buzzer.r.opp)}.`,
    );

  const openers = mine.filter(({ g, r }) => r.goals[0] === g).length;
  if (openers >= 3) add(6, 'target', ['Eisbrecher', 'Ice breaker'], `Hat ${openers} Mal das erste Tor des Spiels geschossen.`, `Has scored the first goal of the game ${openers} times.`);

  // Goals that tied the game or put us ahead in the last five minutes, or in overtime.
  const clutch = mine.filter(({ g, r }) => {
    const [h, a] = g.score.split(':').map(Number);
    const diff = r.us === 'home' ? h - a : a - h;
    return (diff === 0 || diff === 1) && g.time >= r.g.numberOfPeriods * r.g.periodLength - 300;
  }).length;
  if (clutch >= 1)
    add(8, 'fire', ['Nervenstark', 'Ice in his veins'], `${clutch === 1 ? 'Ein Tor' : `${clutch} Tore`} zum Ausgleich oder zur Führung in den letzten fünf Minuten oder in der Verlängerung.`, `${clutch === 1 ? 'One goal' : `${clutch} goals`} to tie or take the lead in the last five minutes or overtime.`);

  const solo = p.goals.filter((g) => g.assists.length === 0).length;
  if (solo >= 3) add(6, 'star', ['Alleingang', 'Solo artist'], `${solo} seiner ${p.goals.length} Tore hat er ganz ohne Assist geschossen.`, `${solo} of his ${p.goals.length} goals were unassisted.`);

  const victims = new Set(p.goals.map((g) => club(g.opponent))).size;
  if (victims >= 7) add(7, 'target', ['Sammler', 'Collector'], `Hat gegen ${victims} verschiedene Vereine getroffen.`, `Has scored against ${victims} different clubs.`);

  const scoredIn = skated.filter((x) => x.g > 0 && x.result);
  const wonThen = scoredIn.filter((x) => x.result === 'W' || x.result === 'OTW').length;
  if (scoredIn.length >= 4 && wonThen / scoredIn.length >= 0.75)
    add(
      8,
      'trophy',
      ['Glücksbringer', 'Lucky charm'],
      wonThen === scoredIn.length ? `Wenn er trifft, gewinnen die Muskrats. Bisher in allen ${wonThen} Spielen.` : `Wenn er trifft, gewinnen die Muskrats fast immer (${wonThen} von ${scoredIn.length} Spielen).`,
      wonThen === scoredIn.length ? `When he scores, the Muskrats win. All ${wonThen} times so far.` : `When he scores, the Muskrats nearly always win (${wonThen} of ${scoredIn.length} games).`,
    );

  if (p.goals.length >= 8) {
    const m = new Map<number, number>();
    for (const g of p.goals) if (g.date) m.set(Number(g.date.slice(5, 7)) - 1, (m.get(Number(g.date.slice(5, 7)) - 1) ?? 0) + 1);
    const [mo, n] = [...m].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
    if (n / p.goals.length >= 0.35) add(6, 'clock', ['Sein Monat', 'His month'], `Am gefährlichsten ist er im ${MONTHS.de[mo]}, mit ${n} seiner ${p.goals.length} Tore.`, `He is at his best in ${MONTHS.en[mo]}, with ${n} of his ${p.goals.length} goals.`);
  }

  // Share of the team's goals in one season
  const share = p.seasons
    .map((s) => ({ s, team: REPS.filter((r) => r.g.season === s.season).reduce((n, r) => n + r.ours, 0) }))
    .filter((x) => x.s.g >= 6 && x.team > 0)
    .map((x) => ({ sid: x.s.season, pct: Math.round((x.s.g / x.team) * 100) }))
    .sort((a, b) => b.pct - a.pct)[0];
  if (share && share.pct >= 20) {
    const y = share.sid.replace('-', '/');
    const now = share.sid === currentSeasonId;
    add(8, 'fire', ['Ein-Mann-Show', 'One-man show'], `${share.pct} % aller Muskrats-Tore ${now ? 'dieser Saison' : `der Saison ${y}`} hat er selbst geschossen.`, `He scored ${share.pct}% of all Muskrats goals ${now ? 'this season' : `in ${y}`}.`);
  }

  // ---------- partners ----------
  const duo = new Map<number, { name: string; n: number }>();
  for (const r of REPS)
    for (const g of r.goals) {
      if (g.team !== r.us || !g.scorer) continue;
      const on = [g.scorer, ...g.assists];
      if (!on.some((x) => x.id === p.id)) continue;
      for (const x of on) if (x.id !== p.id) duo.set(x.id, { name: `${x.first} ${x.last}`, n: (duo.get(x.id)?.n ?? 0) + 1 });
    }
  const mate = [...duo.values()].sort((a, b) => b.n - a.n)[0];
  if (mate && mate.n >= 5) add(7, 'link', ['Dream-Team', 'Dynamic duo'], `Er und ${mate.name} waren gemeinsam an ${mate.n} Toren beteiligt.`, `He and ${mate.name} have combined on ${mate.n} goals.`);

  // ---------- career oddities ----------
  const first = skated[0];
  if (first && first.season !== FIRST_SEASON && !p.isGoalie) {
    if (first.g > 0) add(8, 'fire', ['Traumdebüt', 'Dream debut'], `Hat gleich in seinem ersten Spiel getroffen, gegen ${teamName(first.opponent)}.`, `Scored in his very first game, against ${teamName(first.opponent)}.`);
    else {
      const wait = skated.findIndex((x) => x.g > 0) + 1;
      if (wait >= 8) add(7, 'clock', ['Geduld zahlt sich aus', 'Worth the wait'], `Sein erstes Tor für die Muskrats kam im ${wait}. Spiel.`, `His first Muskrats goal came in game number ${wait}.`);
    }
  }
  if (p.numbers.length >= 2) {
    const nums = [...p.numbers].sort((a, b) => a - b);
    add(nums.length >= 3 ? 8 : 5, 'star', ['Nummernwechsel', 'Number swapper'], `Hat für die Muskrats schon die Nummern ${join(true, nums)} getragen.`, `Has worn numbers ${join(false, nums)} for the Muskrats.`);
  }
  const ids = new Set(played.map((x) => x.gameId));
  let run = 0;
  let iron = 0;
  for (const r of REPS) {
    run = ids.has(r.g.id) ? run + 1 : 0;
    iron = Math.max(iron, run);
  }
  if (iron >= 12) add(iron >= 25 ? 9 : 6, 'shield', ['Immer da', 'Iron man'], `Hat ${iron} Muskrats-Spiele in Folge gespielt, ohne eines zu verpassen.`, `Played ${iron} straight Muskrats games without missing one.`);
  let pause = 0;
  for (let i = 1; i < played.length; i++) pause = Math.max(pause, (Date.parse(played[i].date!) - Date.parse(played[i - 1].date!)) / 86400000);
  if (pause >= 900) add(8, 'clock', ['Comeback', 'The return'], `Kam nach ${formatNumber(lang, Math.round(pause))} Tagen Pause zu den Muskrats zurück.`, `Came back to the Muskrats after ${formatNumber(lang, Math.round(pause))} days away.`);

  // ---------- penalty box ----------
  const codes = new Map<string, number>();
  for (const r of REPS) for (const x of r.g.penalties) if (x.team === r.us && x.player?.id === p.id) codes.set(x.code, (codes.get(x.code) ?? 0) + 1);
  const [code, times] = [...codes].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const pen = PENALTIES[code];
  if (pen && times >= 4) add(7, 'bolt', ['Lieblingsstrafe', 'Signature move'], `${times} Mal auf der Strafbank wegen ${pen.de}.`, `Sent to the box ${times} times for ${pen.en.toLowerCase()}.`);
  if (p.career.pim >= 60)
    add(8, 'bolt', ['Stammplatz', 'Reserved seat'], `Zusammengerechnet ${formatNumber(lang, p.career.pim)} Strafminuten. Ein ganzes Fußballspiel ist ${p.career.pim >= 90 ? 'kürzer' : 'nur wenig länger'}.`, `${formatNumber(lang, p.career.pim)} penalty minutes in total. A full soccer game is ${p.career.pim >= 90 ? 'shorter' : 'only a little longer'} than that.`);
  if (!p.isGoalie && skated.length >= 8 && p.career.pim === 0) add(9, 'shield', ['Musterschüler', 'Model citizen'], `${skated.length} Spiele und keine einzige Strafminute.`, `${skated.length} games and not a single penalty minute.`);
  else if (!p.isGoalie) {
    let clean = 0;
    let best = 0;
    for (const x of skated) best = Math.max(best, (clean = x.pim === 0 ? clean + 1 : 0));
    if (best >= 10) add(6, 'shield', ['Gentleman', 'Gentleman'], `Blieb einmal ${best} Spiele in Folge ohne Strafe.`, `Once went ${best} straight games without a penalty.`);
  }

  // ---------- goalies ----------
  if (p.isGoalie) {
    const net = played.filter((x) => x.goalie);
    const zero = net.filter((x) => x.goalie!.ga === 0 && x.goalie!.toi >= 2400).length;
    if (zero) add(9, 'shield', ['Zu Null', 'Shutout'], `${zero} ${zero === 1 ? 'Spiel' : 'Spiele'} ohne Gegentor.`, `${zero} ${zero === 1 ? 'game' : 'games'} without conceding.`);
    const hours = net.reduce((n, x) => n + x.goalie!.toi, 0) / 3600;
    if (hours >= 5) add(7, 'clock', ['Überstunden', 'Overtime pay'], `Stand insgesamt ${formatNumber(lang, Math.round(hours))} Stunden im Muskrats-Tor.`, `Has spent ${formatNumber(lang, Math.round(hours))} hours in the Muskrats net.`);
    if (p.career.a > 0) add(9, 'link', ['Spielmacher', 'Playmaker'], `${p.career.a} ${p.career.a === 1 ? 'Assist' : 'Assists'} als Goalie.`, `${p.career.a} ${p.career.a === 1 ? 'assist' : 'assists'} as a goalie.`);
    if (p.career.pim > 0) add(7, 'bolt', ['Böser Goalie', 'Goalie gone bad'], `${p.career.pim} Strafminuten. Als Goalie muss man sich da schon bemühen.`, `${p.career.pim} penalty minutes. As a goalie, that takes some effort.`);
  }
  return out;
}

export interface FunRecord {
  label: string;
  value: string;
  lead: string;
  gameId?: string;
  opponent?: TeamRef;
  date?: string | null;
}

/** Extra team record cards for the all-time stats page. */
export function funRecords(lang: Lang): FunRecord[] {
  const de = lang === 'de';
  const L = (d: string, e: string) => (de ? d : e);
  const num = (n: number) => formatNumber(lang, n);
  const out: FunRecord[] = [];
  const game = (r: Rep) => ({ gameId: r.g.id, opponent: r.opp, date: r.g.date });
  const score = (r: Rep) => `${r.ours}:${r.theirs}`;
  const who = (g: Goal) => (g.scorer ? `${g.scorer.first} ${g.scorer.last}` : '');
  const top = <T,>(xs: T[], val: (x: T) => number) => xs.reduce<T | null>((b, x) => (b === null || val(x) > val(b) ? x : b), null);

  // Quickest two and three goals
  for (const n of [2, 3]) {
    let best = Infinity;
    let at: Rep | null = null;
    for (const r of REPS.filter(clockOk)) {
      const gs = r.goals.filter((g) => g.team === r.us);
      for (let i = n - 1; i < gs.length; i++) if (gs[i].time - gs[i - n + 1].time >= MIN_GAP * (n - 1) && gs[i].time - gs[i - n + 1].time < best) [best, at] = [gs[i].time - gs[i - n + 1].time, r];
    }
    if (at) out.push({ label: n === 2 ? L('Schnellster Doppelschlag', 'Quickest two goals') : L('Drei Tore am schnellsten', 'Quickest three goals'), value: mmss(best), lead: L(`Minuten für ${n === 2 ? 'zwei' : 'drei'} Tore`, `for ${n === 2 ? 'two' : 'three'} goals`), ...game(at) });
  }
  // Latest winning goal in regulation or overtime
  const wins = REPS.filter((r) => r.ours > r.theirs && !r.g.shootout);
  const late = top(wins.flatMap((r) => r.goals.filter((g) => g.gwg && g.team === r.us).map((g) => ({ g, r }))), (x) => x.g.time / (x.r.g.numberOfPeriods * x.r.g.periodLength));
  if (late) out.push({ label: L('Spätestes Siegtor', 'Latest winning goal'), value: late.g.timeLabel, lead: who(late.g), ...game(late.r) });
  // Different scorers in one game
  const many = top(REPS.map((r) => ({ r, n: new Set(r.goals.filter((g) => g.team === r.us && g.scorer).map((g) => g.scorer!.id)).size })), (x) => x.n);
  if (many) out.push({ label: L('Meiste Torschützen in einem Spiel', 'Most different scorers in a game'), value: String(many.n), lead: L(`verschiedene Torschützen · ${score(many.r)}`, `different scorers · ${score(many.r)}`), ...game(many.r) });
  // Power play goals in one game
  const pp = top(REPS.map((r) => ({ r, n: r.goals.filter((g) => g.team === r.us && /^PP/.test(g.situation)).length })), (x) => x.n);
  if (pp && pp.n >= 2) out.push({ label: L('Meiste Power Play Goals in einem Spiel', 'Most power play goals in a game'), value: String(pp.n), lead: `Power Play Goals · ${score(pp.r)}`, ...game(pp.r) });
  // Biggest crowd
  const crowd = top(REPS.filter((r) => r.g.attendance), (r) => r.g.attendance!);
  if (crowd) out.push({ label: L('Größte Kulisse', 'Biggest crowd'), value: num(crowd.g.attendance!), lead: L('Zuschauer laut Spielbericht', 'spectators on the game sheet'), ...game(crowd) });
  // Penalties
  const box = top(REPS.map((r) => ({ r, n: r.g.penalties.filter((x) => x.team === r.us).reduce((n, x) => n + x.minutes, 0) })), (x) => x.n);
  if (box) out.push({ label: L('Meiste Strafminuten in einem Spiel', 'Most penalty minutes in a game'), value: String(box.n), lead: L(`Strafminuten · ${score(box.r)}`, `penalty minutes · ${score(box.r)}`), ...game(box.r) });
  const pens = REPS.flatMap((r) => r.g.penalties.filter((x) => x.team === r.us));
  const pim = pens.reduce((n, x) => n + x.minutes, 0);
  out.push({ label: L('Zeit auf der Strafbank', 'Time in the box'), value: `${Math.round(pim / 60)} h`, lead: L(`${num(pim)} Strafminuten seit ${FIRST_SEASON.slice(0, 4)}`, `${num(pim)} penalty minutes since ${FIRST_SEASON.slice(0, 4)}`) });
  const byCode = new Map<string, number>();
  for (const x of pens) byCode.set(x.code, (byCode.get(x.code) ?? 0) + 1);
  const fav = [...byCode].sort((a, b) => b[1] - a[1])[0];
  if (fav && PENALTIES[fav[0]]) out.push({ label: L('Lieblingsstrafe', 'Favourite penalty'), value: `${fav[1]}×`, lead: PENALTIES[fav[0]][lang] });
  // Biggest lead that got away
  const blown = top(
    REPS.filter((r) => r.ours <= r.theirs).map((r) => {
      let d = 0;
      let m = 0;
      for (const g of r.goals) m = Math.max(m, (d += g.team === r.us ? 1 : -1));
      return { r, m };
    }),
    (x) => x.m,
  );
  if (blown && blown.m >= 2) out.push({ label: L('Reden wir nicht drüber', "Let's not talk about it"), value: String(blown.m), lead: L(`Tore Vorsprung noch verspielt · ${score(blown.r)}`, `goal lead that got away · ${score(blown.r)}`), ...game(blown.r) });
  // Opponent beaten most often
  const beaten = new Map<string, { t: TeamRef; n: number }>();
  for (const r of REPS) if (r.ours > r.theirs) beaten.set(club(r.opp), { t: r.opp, n: (beaten.get(club(r.opp))?.n ?? 0) + 1 });
  const prey = top([...beaten.values()], (x) => x.n);
  if (prey) out.push({ label: L('Am öftesten geschlagen', 'Beaten most often'), value: String(prey.n), lead: L('Siege', 'wins'), opponent: prey.t });
  // Golden minute
  const minute = new Map<number, number>();
  const ours = REPS.flatMap((r) => r.goals.filter((g) => g.team === r.us).map((g) => ({ g, r })));
  for (const { g } of ours) minute.set(Math.floor(g.time / 60) + 1, (minute.get(Math.floor(g.time / 60) + 1) ?? 0) + 1);
  const gold = [...minute].sort((a, b) => b[1] - a[1])[0];
  if (gold) out.push({ label: L('Goldene Minute', 'Golden minute'), value: de ? `${gold[0]}.` : `${gold[0]}`, lead: L(`Minute, in der die meisten Tore fallen (${gold[1]})`, `is the minute with the most goals (${gold[1]})`) });
  // Round-number goals
  const step = Math.floor(ours.length / 100) * 100;
  if (step >= 100) {
    const x = ours[step - 1];
    out.push({ label: L('Jubiläumstor', 'Milestone goal'), value: String(step), lead: L(`Tore seit ${FIRST_SEASON.slice(0, 4)}, das letzte davon von ${who(x.g)}`, `goals since ${FIRST_SEASON.slice(0, 4)}, the last of them by ${who(x.g)}`), ...game(x.r) });
  }
  // Hat tricks, nations, most common win
  const hats = derived.players.map((p) => ({ p, n: p.games.filter((x) => x.g >= 3).length })).filter((x) => x.n);
  const king = top(hats, (x) => x.n);
  if (king) out.push({ label: L('Hattricks', 'Hat tricks'), value: String(hats.reduce((n, x) => n + x.n, 0)), lead: L(`davon ${king.n} von ${king.p.first} ${king.p.last}`, `${king.n} of them by ${king.p.first} ${king.p.last}`) });
  const nations = new Set(ROSTER.map((p) => p.nation).filter(Boolean)).size;
  if (nations > 2) out.push({ label: L('Kleine WM', 'Our own World Championship'), value: String(nations), lead: L(`Nationen unter ${ROSTER.length} eingesetzten Spielern`, `nations among the ${ROSTER.length} who have played for us`) });
  const results = new Map<string, number>();
  for (const r of REPS) results.set(score(r), (results.get(score(r)) ?? 0) + 1);
  const usual = [...results].sort((a, b) => b[1] - a[1])[0];
  if (usual) out.push({ label: L('Häufigstes Ergebnis', 'Most common score'), value: usual[0], lead: L(`schon ${usual[1]} Mal`, `${usual[1]} times so far`) });
  const lastMin = ours.filter(({ g, r }) => { const end = r.g.numberOfPeriods * r.g.periodLength; return g.time >= end - 60 && g.time <= end; }).length;
  if (lastMin >= 3) out.push({ label: L('Bis zur letzten Minute', 'Never leave early'), value: String(lastMin), lead: L('Tore in der letzten Spielminute', 'goals in the final minute of a game') });
  return out;
}
