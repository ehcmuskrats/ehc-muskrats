// Game-night gate for the deploy workflow: should a game watcher start now?
// Yes from 1 hour before face-off until 3 hours after, for our game whose final report isn't stored yet.
// GitHub runs scheduled workflows late and skips many slots, so the window is wide: any one slot that
// does run starts the watcher (sync-data.ts --watch-game), which then waits and checks wehv.at itself.
//
//   node scripts/game-window.ts            prints "yes <game>" or "no"
//   GITHUB_OUTPUT=... node scripts/game-window.ts   also writes active, game and start for the workflow
//
// Plain Node (type stripping), no dependencies, so the workflow can run it before `npm ci`.
import { readFileSync, readdirSync, existsSync, appendFileSync } from 'node:fs';
import { isOurTeam } from '../src/config/team.ts';

const BEFORE = 60 * 60_000;
const AFTER = 180 * 60_000;
const now = Number(process.env.GAME_WINDOW_NOW ?? Date.now());

const newest = readdirSync('data/seasons')
  .filter((f) => f.endsWith('.json'))
  .sort()
  .at(-1);
const games: any[] = newest ? JSON.parse(readFileSync(`data/seasons/${newest}`, 'utf8')).games : [];

const open = games
  .filter((g) => {
    if (g.timestamp == null || !(isOurTeam(g.home) || isOurTeam(g.away))) return false;
    if (now < g.timestamp - BEFORE || now > g.timestamp + AFTER) return false;
    // Done once the final score and the final game report are both in our data.
    const report = `data/games/${g.id}.json`;
    const reportFinal = existsSync(report) && JSON.parse(readFileSync(report, 'utf8')).status === 'final';
    return !(g.status === 'final' && reportFinal);
  })
  .sort((a, b) => a.timestamp - b.timestamp);

const g = open[0];
console.log(g ? `yes ${g.date} ${g.time} ${g.home.short}-${g.away.short}` : 'no');
if (process.env.GITHUB_OUTPUT)
  appendFileSync(process.env.GITHUB_OUTPUT, g ? `active=true\ngame=${g.id}\nstart=${g.timestamp}\n` : 'active=false\n');
