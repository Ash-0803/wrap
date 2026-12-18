import rawData from './awardsData.json';
import type { AwardsDataset, Question, RankedNominee } from '../types/awards';

export const AWARDS_DATA: AwardsDataset = rawData as AwardsDataset;

export interface PersonPalette {
  bg: string;
  accent: string;
  text: string;
  stackColors: [string, string, string];
}

const PALETTES: PersonPalette[] = [
  {
    bg: 'linear-gradient(145deg, #0f3d4c 0%, #1b6578 55%, #d97736 100%)',
    accent: '#f59e0b',
    text: '#fef3c7',
    stackColors: ['#0f3d4c', '#135466', '#1e7187'],
  },
  {
    bg: 'linear-gradient(145deg, #27223e 0%, #4b3d70 55%, #c96480 100%)',
    accent: '#f472b6',
    text: '#fdf2f8',
    stackColors: ['#221d38', '#392e59', '#574680'],
  },
  {
    bg: 'linear-gradient(145deg, #1b362d 0%, #2d5a4a 55%, #c48f45 100%)',
    accent: '#fbbf24',
    text: '#ecfdf5',
    stackColors: ['#162c24', '#224538', '#326352'],
  },
  {
    bg: 'linear-gradient(145deg, #431c1a 0%, #7d3228 55%, #e3914b 100%)',
    accent: '#fb923c',
    text: '#fff7ed',
    stackColors: ['#361513', '#5c231c', '#82342a'],
  },
  {
    bg: 'linear-gradient(145deg, #182a45 0%, #284b7a 55%, #5aa0b8 100%)',
    accent: '#38bdf8',
    text: '#f0f9ff',
    stackColors: ['#111f33', '#1d3659', '#2b5182'],
  },
  {
    bg: 'linear-gradient(145deg, #3b2a19 0%, #6b4b28 55%, #c9a15d 100%)',
    accent: '#fcd34d',
    text: '#fffbeb',
    stackColors: ['#2b1e12', '#4d361d', '#70502b'],
  },
];

export function getPersonPalette(slug: string): PersonPalette {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return PALETTES[hash % PALETTES.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Returns the top 5 nominees ordered from LAST place up to #1 (Winner).
 * When multiple winners tie for #1, runners-up are ranked 2, 3, 4...
 * and all winners are grouped into a single #1 step so both winners show together.
 */
export function getSequentialNomineesFromLast(
  question: Question
): RankedNominee[] {
  const topList = question.nominees.slice(0, 5);
  const winners = topList.filter((n) => n.isWinner);
  const runnersUp = topList.filter((n) => !n.isWinner);

  const rankedRunnersUp: RankedNominee[] = runnersUp.map((n, idx) => ({
    ...n,
    rank: idx + 2,
  }));

  const winnerList = winners.length > 0 ? winners : topList.slice(0, 1);
  const winnerStep: RankedNominee = {
    ...winnerList[0],
    rank: 1,
    coNominees: winnerList,
  };

  // Reverse so presentation starts from LAST (#4/#5 -> ... -> #2 -> #1)
  return [winnerStep, ...rankedRunnersUp].reverse();
}

const QUESTION_THEMES = [
  'linear-gradient(155deg, #102542 0%, #24486b 50%, #e09f3e 100%)',
  'linear-gradient(155deg, #3c1e16 0%, #7f3f2b 52%, #e8b878 100%)',
  'linear-gradient(155deg, #183a37 0%, #3d7a74 52%, #f4d58d 100%)',
  'linear-gradient(155deg, #2d1e2f 0%, #6b3b5b 52%, #e88873 100%)',
  'linear-gradient(155deg, #0d1b2a 0%, #415a77 52%, #e0e1dd 100%)',
  'linear-gradient(155deg, #331832 0%, #694d75 52%, #9fc2cc 100%)',
];

export function getQuestionTheme(index: number): string {
  return QUESTION_THEMES[(index - 1) % QUESTION_THEMES.length];
}
