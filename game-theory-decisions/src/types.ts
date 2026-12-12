import type { Game } from './engine/game';
import { PRESETS, type Issue, type Side } from './engine/game';

export interface Workspace {
  title: string;
  map: Record<string, string>;
  game: Game;
  /** your belief weights over the opponent's columns (unnormalised) */
  belief: number[];
  repeated: { T: number; R: number; P: number };
  ethics: boolean[];
  bargain: Bargain;
}

export interface Bargain {
  side: Side;
  batna: number;
  walkCost: number;
  theirLow: number;
  theirHigh: number;
  offer: number;
  issues: Issue[];
}

export interface Prediction {
  id: string;
  date: string;
  decision: string;
  prediction: string;
  deadline: string;
  outcome: string;
  verdict: '' | 'right' | 'wrong' | 'partly';
  lesson: string;
}

export const emptyWorkspace = (): Workspace => ({
  title: '',
  map: {},
  game: structuredClone(PRESETS.stag.game),
  belief: [0.5, 0.5],
  repeated: { T: 5, R: 3, P: 1 },
  ethics: [false, false, false, false],
  bargain: {
    side: 'seller',
    batna: 70,
    walkCost: 0,
    theirLow: 80,
    theirHigh: 85,
    offer: 72,
    issues: [
      { name: 'Remote days', valueToMe: 8, costToThem: 2 },
      { name: 'Learning budget', valueToMe: 5, costToThem: 3 },
    ],
  },
});
