// Power play intervals of a game, worked out from the penalty list and the goals.
// WEHV publishes each team's total power play time, but not when the power plays were, so the result is
// checked against those totals: `reliable` is false when they don't agree, and the graph then leaves them out.
import type { Game } from '../types/models.ts';

type Side = 'home' | 'away';
export interface PowerPlay {
  team: Side;
  from: number;
  to: number;
}

export function powerPlays(game: Game): { list: PowerPlay[]; reliable: boolean; off: number } {
  const goals = game.goals.filter((g) => g.period !== 'SO');
  const end = Math.max(game.numberOfPeriods * game.periodLength, ...goals.map((g) => g.time));
  // Players in the box. Misconducts (10 minutes and more) don't leave a team shorthanded.
  type Box = { team: Side; from: number; to: number; minor: boolean };
  const box: Box[] = [];
  const pens = game.penalties.filter((p) => p.minutes > 0 && p.minutes < 10).sort((a, b) => a.time - b.time);
  // Penalties to both teams at the same moment cancel out.
  const rest = [...pens];
  for (const p of pens) {
    if (p.team !== 'home' || !rest.includes(p)) continue;
    const other = rest.find((q) => q.team === 'away' && q.time === p.time && q.minutes === p.minutes);
    if (other) {
      rest.splice(rest.indexOf(p), 1);
      rest.splice(rest.indexOf(other), 1);
    }
  }
  for (const p of rest) box.push({ team: p.team, from: p.time, to: Math.min(end, p.time + p.minutes * 60), minor: p.minutes < 5 });
  // A power play goal ends the minor penalty that has been running longest.
  for (const g of goals) {
    if (!g.situation.startsWith('PP')) continue;
    const running = box.filter((b) => b.team !== g.team && b.minor && b.from < g.time && b.to > g.time).sort((a, b) => a.to - b.to)[0];
    if (running) running.to = g.time;
  }
  const cuts = [...new Set(box.flatMap((b) => [b.from, b.to]))].sort((a, b) => a - b);
  const list: PowerPlay[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i], cuts[i + 1]];
    const n = (s: Side) => box.filter((b) => b.team === s && b.from <= from && b.to >= to).length;
    const [h, a] = [n('home'), n('away')];
    if (h === a) continue;
    const team: Side = h > a ? 'away' : 'home';
    const last = list.at(-1);
    if (last && last.team === team && last.to === from) last.to = to;
    else list.push({ team, from, to });
  }
  const sum = (s: Side) => list.filter((x) => x.team === s).reduce((n, x) => n + x.to - x.from, 0);
  const off = Math.max(
    Math.abs(sum('home') - game.teamStats.home.timeOnPP),
    Math.abs(sum('away') - game.teamStats.away.timeOnPP),
  );
  return { list, reliable: list.length > 0 && off <= 60, off };
}
