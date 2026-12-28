import { isOurTeam } from '../config/team.ts';
import type { TeamRef } from '../types/models.ts';

// One colour per opponent, picked by eye from their logo. Decoration only (triangles and thin lines on the game page),
// chosen to show on both black and white. Black-and-white logos and unknown teams get a neutral grey.
const COLORS: Record<string, string> = {
  CSH: '#1f93a0',
  DRA: '#1f8a3b',
  DUK: '#ffd800',
  EVE: '#c8342b',
  HZB: '#f05a1e',
  RAB: '#e8622a',
  RAC: '#d8232a',
  RAN: '#1fc41f',
  RAN2: '#1fc41f',
  SBL: '#1d6a80',
  SCO: '#3b5c94',
  TFL2: '#d7372f',
  TST: '#c8232c',
  UNO: '#5aa5dc',
  UTD: '#c8102e',
  WIZ: '#2f86c9',
  WOF: '#2b3fb0',
};

export const teamColor = (team: TeamRef): string =>
  isOurTeam(team) ? 'var(--brand-blue)' : (COLORS[(team.short ?? '').replace(/\s/g, '')] ?? '#8c8c8c');
