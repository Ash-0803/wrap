export interface Nominee {
  id: string;
  name: string;
  votes: number;
  percentage: number;
  isWinner: boolean;
}

export interface RankedNominee extends Nominee {
  rank: number; // 1 = winner(s), N = last among displayed nominees
  coNominees?: Nominee[]; // present when multiple winners share rank #1
}

export interface Question {
  index: number;
  id: string;
  column: string;
  emoji: string;
  rawQuestion: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  totalVotes: number;
  totalUniqueNominees: number;
  isTie: boolean;
  marginVotes: number;
  winners: Nominee[];
  nominees: Nominee[];
}

export interface Person {
  id: string;
  name: string;
  totalVotesReceived: number;
  winsCount: number;
  nominationsCount: number;
  wonCategories: string[];
}

export interface AwardsDataset {
  eventTitle: string;
  totalResponses: number;
  totalQuestions: number;
  people: Person[];
  questions: Question[];
}

export type Stage =
  | 'home'
  | 'question'
  | 'nominees'
  | 'nominee_stats'
  | 'winner'
  | 'video'
  | 'recap'
  | 'finale'
  | 'credits';

export interface PresentationSettings {
  enableConfetti: boolean;
  autoAdvanceVideo: boolean;
}
