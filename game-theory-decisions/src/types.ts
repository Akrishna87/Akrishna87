import type { Game } from './engine/game';
import { PRESETS } from './engine/game';

export interface Workspace {
  title: string;
  map: Record<string, string>;
  game: Game;
  /** your belief weights over the opponent's columns (unnormalised) */
  belief: number[];
  repeated: { T: number; R: number; P: number };
  ethics: boolean[];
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
});
