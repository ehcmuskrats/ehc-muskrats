// Game-night gate for the deploy workflow: is one of our games in its "result window" right now?
// The window runs from 90 minutes after face-off until 3 hours after face-off (with a few minutes of
// slack for late cron starts). A game whose final report is already stored is skipped, so wehv.at is
// only asked again while there is actually something new to fetch.
//
//   node scripts/game-window.ts            prints "yes <game>" or "no"
//   GITHUB_OUTPUT=... node scripts/game-window.ts   also writes active=true|false for the workflow
//
// Plain Node (type stripping), no dependencies, so the workflow can run it before `npm ci`.
import { readFileSync, readdirSync, existsSync, appendFileSync } from 'node:fs';
import { isOurTeam } from '../src/config/team.ts';

const FROM = 85 * 60_000; // 90 min, minus slack: cron slots are 15 min apart
const TO = 190 * 60_000; // 3 h, plus slack for a delayed run
const now = Number(process.env.GAME_WINDOW_NOW ?? Date.now());

const newest = readdirSync('data/seasons')
  .filter((f) => f.endsWith('.json'))
  .sort()
  .at(-1);
const games: any[] = newest ? JSON.parse(readFileSync(`data/seasons/${newest}`, 'utf8')).games : [];

const open = games.filter((g) => {
  if (g.timestamp == null || !(isOurTeam(g.home) || isOurTeam(g.away))) return false;
  if (now < g.timestamp + FROM || now > g.timestamp + TO) return false;
  // Done once the final score and the final game report are both in our data.
  const report = `data/games/${g.id}.json`;
  const reportFinal = existsSync(report) && JSON.parse(readFileSync(report, 'utf8')).status === 'final';
  return !(g.status === 'final' && reportFinal);
});

const active = open.length > 0;
console.log(active ? `yes ${open.map((g) => `${g.date} ${g.time} ${g.home.short}-${g.away.short}`).join(', ')}` : 'no');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `active=${active}\n`);
