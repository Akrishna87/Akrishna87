// Pure game-theory math. No UI, no side effects.
// A "bimatrix" game: A[i][j] is the row player's payoff, B[i][j] the column player's.

export type Matrix = number[][];

export interface Game {
  rows: string[];
  cols: string[];
  A: Matrix;
  B: Matrix;
}

export interface Cell {
  i: number;
  j: number;
}

const EPS = 1e-9;

export function bestResponseRows(g: Game): boolean[][] {
  // result[i][j] true if row i is a best response to column j
  return g.rows.map((_, i) =>
    g.cols.map((_, j) => {
      const max = Math.max(...g.A.map((r) => r[j]));
      return g.A[i][j] >= max - EPS;
    }),
  );
}

export function bestResponseCols(g: Game): boolean[][] {
  // result[i][j] true if column j is a best response to row i
  return g.rows.map((_, i) =>
    g.cols.map((_, j) => {
      const max = Math.max(...g.B[i]);
      return g.B[i][j] >= max - EPS;
    }),
  );
}

export function pureNash(g: Game): Cell[] {
  const br = bestResponseRows(g);
  const bc = bestResponseCols(g);
  const out: Cell[] = [];
  g.rows.forEach((_, i) =>
    g.cols.forEach((_, j) => {
      if (br[i][j] && bc[i][j]) out.push({ i, j });
    }),
  );
  return out;
}

/** Cells for which no other cell makes both players at least as well off and one strictly better. */
export function paretoOptimal(g: Game): Cell[] {
  const out: Cell[] = [];
  g.rows.forEach((_, i) =>
    g.cols.forEach((_, j) => {
      let dominated = false;
      g.rows.forEach((_, k) =>
        g.cols.forEach((_, l) => {
          if (k === i && l === j) return;
          const geq = g.A[k][l] >= g.A[i][j] - EPS && g.B[k][l] >= g.B[i][j] - EPS;
          const gt = g.A[k][l] > g.A[i][j] + EPS || g.B[k][l] > g.B[i][j] + EPS;
          if (geq && gt) dominated = true;
        }),
      );
      if (!dominated) out.push({ i, j });
    }),
  );
  return out;
}

export type Dominance = 'strict' | 'weak';

export interface DominanceResult {
  /** index of the dominating strategy, with the kind of dominance over EVERY other strategy */
  dominant: { index: number; kind: Dominance } | null;
  /** pairs (dominator, dominated) found, for explanation */
  pairs: { by: number; over: number; kind: Dominance }[];
}

function compareStrategies(payoffs: number[][], a: number, b: number): Dominance | null {
  // payoffs[s][opp] — does strategy a dominate strategy b?
  let allGeq = true;
  let allGt = true;
  let anyGt = false;
  for (let k = 0; k < payoffs[a].length; k++) {
    const d = payoffs[a][k] - payoffs[b][k];
    if (d < -EPS) allGeq = false;
    if (d <= EPS) allGt = false;
    if (d > EPS) anyGt = true;
  }
  if (allGt) return 'strict';
  if (allGeq && anyGt) return 'weak';
  return null;
}

function dominanceFor(payoffs: number[][]): DominanceResult {
  const pairs: DominanceResult['pairs'] = [];
  const n = payoffs.length;
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++) {
      if (a === b) continue;
      const k = compareStrategies(payoffs, a, b);
      if (k) pairs.push({ by: a, over: b, kind: k });
    }
  let dominant: DominanceResult['dominant'] = null;
  for (let a = 0; a < n; a++) {
    const mine = pairs.filter((p) => p.by === a);
    if (mine.length === n - 1) {
      const kind: Dominance = mine.every((p) => p.kind === 'strict') ? 'strict' : 'weak';
      dominant = { index: a, kind };
    }
  }
  return { dominant, pairs };
}

export function rowDominance(g: Game): DominanceResult {
  return dominanceFor(g.A);
}

export function colDominance(g: Game): DominanceResult {
  // transpose B so that payoffs[colStrategy][rowStrategy]
  const T = g.cols.map((_, j) => g.rows.map((_, i) => g.B[i][j]));
  return dominanceFor(T);
}

export interface MixedNash {
  /** probability the row player plays row 0 */
  p: number;
  /** probability the column player plays column 0 */
  q: number;
  rowValue: number;
  colValue: number;
}

/** Fully mixed equilibrium of a 2x2 game, if one exists (both probabilities strictly inside 0..1). */
export function mixedNash2x2(g: Game): MixedNash | null {
  if (g.rows.length !== 2 || g.cols.length !== 2) return null;
  const { A, B } = g;
  const dp = B[0][0] - B[1][0] - B[0][1] + B[1][1];
  const dq = A[0][0] - A[0][1] - A[1][0] + A[1][1];
  if (Math.abs(dp) < EPS || Math.abs(dq) < EPS) return null;
  const p = (B[1][1] - B[1][0]) / dp; // makes the column player indifferent
  const q = (A[1][1] - A[0][1]) / dq; // makes the row player indifferent
  if (!(p > EPS && p < 1 - EPS && q > EPS && q < 1 - EPS)) return null;
  const rowValue = q * A[0][0] + (1 - q) * A[0][1];
  const colValue = p * B[0][0] + (1 - p) * B[1][0];
  return { p, q, rowValue, colValue };
}

export type GameClass =
  | 'prisoners-dilemma'
  | 'stag-hunt'
  | 'chicken'
  | 'zero-sum'
  | 'coordination'
  | 'dominance-solvable'
  | 'general';

export interface Classification {
  kind: GameClass;
  label: string;
  note: string;
}

const isZeroSum = (g: Game) => {
  const s = g.A[0][0] + g.B[0][0];
  return g.A.every((r, i) => r.every((a, j) => Math.abs(a + g.B[i][j] - s) < EPS));
};

/** Name the game using the standard ordinal patterns (strategy 0 = "cooperate"/"stag"/"swerve" by convention). */
export function classify(g: Game): Classification {
  const nash = pureNash(g);
  if (g.rows.length === 2 && g.cols.length === 2) {
    const { A, B } = g;
    // Symmetric-role ordinal tests: T = temptation, R = reward, P = punishment, S = sucker
    const rowPD = A[1][0] > A[0][0] && A[0][0] > A[1][1] && A[1][1] > A[0][1];
    const colPD = B[0][1] > B[0][0] && B[0][0] > B[1][1] && B[1][1] > B[1][0];
    if (rowPD && colPD)
      return {
        kind: 'prisoners-dilemma',
        label: "Prisoner's dilemma",
        note: 'Each side is tempted to defect even though mutual cooperation is better for both. Change payoffs, information, sequence or horizon.',
      };
    const rowSH = A[0][0] > A[1][0] && A[1][0] >= A[1][1] && A[1][1] > A[0][1];
    const colSH = B[0][0] > B[0][1] && B[0][1] >= B[1][1] && B[1][1] > B[1][0];
    if (rowSH && colSH)
      return {
        kind: 'stag-hunt',
        label: 'Stag hunt (coordination with risk)',
        note: 'Two stable outcomes: a risky high-value one and a safe modest one. Reduce ambiguity and make readiness visible.',
      };
    const rowCh = A[1][0] > A[0][0] && A[0][0] > A[0][1] && A[0][1] > A[1][1];
    const colCh = B[0][1] > B[0][0] && B[0][0] > B[1][0] && B[1][0] > B[1][1];
    if (rowCh && colCh)
      return {
        kind: 'chicken',
        label: 'Chicken / anti-coordination',
        note: 'Each prefers to be the one who holds firm, but mutual holding is the worst outcome. Credible commitment and role-assignment matter.',
      };
  }
  if (isZeroSum(g)) {
    return {
      kind: 'zero-sum',
      label: 'Zero-sum',
      note: 'One side’s gain is the other’s loss within these payoffs. Many real interactions are NOT zero-sum — check that this one truly is.',
    };
  }
  const rowDom = rowDominance(g).dominant;
  const colDom = colDominance(g).dominant;
  if (rowDom && colDom)
    return {
      kind: 'dominance-solvable',
      label: 'Dominance-solvable',
      note: 'Both players have a dominant strategy, so the outcome is predictable from the payoffs alone.',
    };
  if (nash.length >= 2)
    return {
      kind: 'coordination',
      label: 'Multiple equilibria (coordination-type)',
      note: 'More than one stable outcome. Which one occurs depends on expectations — create a focal point or explicit agreement.',
    };
  return { kind: 'general', label: 'General game', note: 'No standard pattern matched; read the best responses below.' };
}

// ---------- Repeated game (grim trigger) ----------

export interface RepeatedInput {
  T: number; // temptation
  R: number; // mutual cooperation
  P: number; // mutual defection
}

/**
 * Cooperation is sustainable under a grim trigger iff R/(1-d) >= T + d*P/(1-d)
 * which rearranges to d >= (T-R)/(T-P). Requires T > R > P.
 */
export function grimTriggerThreshold({ T, R, P }: RepeatedInput): number | null {
  if (!(T > R && R > P)) return null;
  return (T - R) / (T - P);
}

export const coopValue = ({ R }: RepeatedInput, d: number) => R / (1 - d);
export const deviateValue = ({ T, P }: RepeatedInput, d: number) => T + (d * P) / (1 - d);

// ---------- Beliefs / expected utility ----------

/** Expected utility of each row strategy against a (normalised) belief over columns. */
export function expectedUtilities(A: Matrix, belief: number[]): number[] {
  const total = belief.reduce((s, x) => s + x, 0);
  const w = total > 0 ? belief.map((x) => x / total) : belief.map(() => 1 / belief.length);
  return A.map((row) => row.reduce((s, a, j) => s + a * w[j], 0));
}

/**
 * Put probability `p` on column k and spread the remainder across the other columns
 * in proportion to `rest` weights (equal if omitted).
 */
export function beliefWithShare(nCols: number, k: number, p: number, rest?: number[]): number[] {
  const others = Array.from({ length: nCols }, (_, j) => j).filter((j) => j !== k);
  const weights = others.map((j) => rest?.[j] ?? 1);
  const wsum = weights.reduce((s, x) => s + x, 0) || 1;
  const out = new Array(nCols).fill(0);
  out[k] = p;
  others.forEach((j, idx) => (out[j] = ((1 - p) * weights[idx]) / wsum));
  return out;
}

export interface Crossover {
  p: number;
  from: number;
  to: number;
}

/** Points where the best row strategy changes as the belief share on column k sweeps from 0 to 1. */
export function beliefCrossovers(A: Matrix, k: number, rest?: number[], steps = 1000): Crossover[] {
  const nCols = A[0].length;
  const argmax = (p: number) => {
    const eu = expectedUtilities(A, beliefWithShare(nCols, k, p, rest));
    const m = Math.max(...eu);
    return eu.findIndex((v) => v >= m - 1e-9);
  };
  const out: Crossover[] = [];
  let prev = argmax(0);
  for (let s = 1; s <= steps; s++) {
    const p = s / steps;
    const cur = argmax(p);
    if (cur !== prev) {
      // refine by bisection on the exact crossing
      let lo = (s - 1) / steps;
      let hi = p;
      for (let it = 0; it < 40; it++) {
        const mid = (lo + hi) / 2;
        if (argmax(mid) === prev) lo = mid;
        else hi = mid;
      }
      out.push({ p: (lo + hi) / 2, from: prev, to: cur });
      prev = cur;
    }
  }
  return out;
}

// ---------- Robustness helpers ----------

/** Worst-case, best-case and "most expected" scenario value for each row strategy. */
export function scenarioSummary(A: Matrix, expectedCol: number) {
  return A.map((row) => ({
    worst: Math.min(...row),
    best: Math.max(...row),
    expected: row[expectedCol],
  }));
}

// ---------- Presets from the guide ----------

export const PRESETS: Record<string, { name: string; source: string; game: Game }> = {
  pd: {
    name: "Prisoner's dilemma",
    source: 'Guide §3',
    game: {
      rows: ['Cooperate', 'Defect'],
      cols: ['Cooperate', 'Defect'],
      A: [
        [3, 0],
        [5, 1],
      ],
      B: [
        [3, 5],
        [0, 1],
      ],
    },
  },
  stag: {
    name: 'Stag hunt',
    source: 'Guide §5',
    game: {
      rows: ['Stag', 'Safe'],
      cols: ['Stag', 'Safe'],
      A: [
        [4, 0],
        [2, 2],
      ],
      B: [
        [4, 2],
        [0, 2],
      ],
    },
  },
  pennies: {
    name: 'Matching pennies',
    source: 'Guide §16',
    game: {
      rows: ['Heads', 'Tails'],
      cols: ['Heads', 'Tails'],
      A: [
        [1, -1],
        [-1, 1],
      ],
      B: [
        [-1, 1],
        [1, -1],
      ],
    },
  },
  chicken: {
    name: 'Chicken',
    source: 'Extra',
    game: {
      rows: ['Swerve', 'Hold firm'],
      cols: ['Swerve', 'Hold firm'],
      A: [
        [3, 1],
        [4, 0],
      ],
      B: [
        [3, 4],
        [1, 0],
      ],
    },
  },
  blank: {
    name: 'Blank 2x2',
    source: 'Start from scratch',
    game: {
      rows: ['Option A', 'Option B'],
      cols: ['Their A', 'Their B'],
      A: [
        [0, 0],
        [0, 0],
      ],
      B: [
        [0, 0],
        [0, 0],
      ],
    },
  },
};

// ---------- Bargaining: BATNA, reservation point, ZOPA ----------

export type Side = 'seller' | 'buyer'; // seller/candidate wants higher; buyer/employer wants lower

/** Reservation point: BATNA value net of the cost of walking away (delay, switching, risk). */
export function reservationPoint(side: Side, batna: number, walkAwayCost: number): number {
  // A seller's floor rises with a better outside deal and falls when walking away is costly.
  return side === 'seller' ? batna - walkAwayCost : batna + walkAwayCost;
}

export type ZopaStatus = 'certain' | 'possible' | 'none';

export interface Zopa {
  status: ZopaStatus;
  /** the interval where both could accept, using the optimistic / pessimistic estimates of their limit */
  lowest: { lo: number; hi: number } | null; // pessimistic estimate of their limit
  highest: { lo: number; hi: number } | null; // optimistic estimate of their limit
}

/**
 * `mine` is your reservation point; `theirLow`/`theirHigh` bracket your estimate of THEIR reservation point.
 * For a seller: their limit is the most they'd pay. For a buyer: the least they'd accept.
 */
export function zopa(side: Side, mine: number, theirLow: number, theirHigh: number): Zopa {
  const lo = Math.min(theirLow, theirHigh);
  const hi = Math.max(theirLow, theirHigh);
  const interval = (their: number) => {
    const [a, b] = side === 'seller' ? [mine, their] : [their, mine];
    return a <= b ? { lo: a, hi: b } : null; // seller: mine..their ; buyer: their..mine
  };
  if (side === 'seller') {
    const pess = interval(lo);
    const opt = interval(hi);
    return { status: pess ? 'certain' : opt ? 'possible' : 'none', lowest: pess, highest: opt };
  }
  // buyer: their limit is a minimum price; a LOWER estimate is optimistic for the buyer
  const pess = interval(hi);
  const opt = interval(lo);
  return { status: pess ? 'certain' : opt ? 'possible' : 'none', lowest: pess, highest: opt };
}

/** Your surplus at a given price: how much better than your reservation point. */
export function surplus(side: Side, mine: number, price: number): number {
  return side === 'seller' ? price - mine : mine - price;
}

export interface Issue {
  name: string;
  /** what getting this is worth to you */
  valueToMe: number;
  /** estimated cost to them of granting it */
  costToThem: number;
}

/** Issues cheap for them to give and valuable to you are the trades that create value (guide §13). */
export function tradeableIssues(issues: Issue[]) {
  return issues
    .map((i) => ({ ...i, net: i.valueToMe - i.costToThem }))
    .filter((i) => i.net > 0)
    .sort((a, b) => b.net - a.net);
}
