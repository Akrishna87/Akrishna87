import { describe, expect, it } from 'vitest';
import {
  PRESETS,
  beliefCrossovers,
  classify,
  colDominance,
  expectedUtilities,
  grimTriggerThreshold,
  mixedNash2x2,
  paretoOptimal,
  pureNash,
  rowDominance,
} from './game';

describe('prisoners dilemma (guide §3)', () => {
  const g = PRESETS.pd.game;
  it('has defect strictly dominant for both and (1,1) as the only Nash', () => {
    expect(rowDominance(g).dominant).toEqual({ index: 1, kind: 'strict' });
    expect(colDominance(g).dominant).toEqual({ index: 1, kind: 'strict' });
    expect(pureNash(g)).toEqual([{ i: 1, j: 1 }]);
  });
  it('is Pareto-dominated at the equilibrium', () => {
    const po = paretoOptimal(g);
    expect(po.some((c) => c.i === 1 && c.j === 1)).toBe(false);
    expect(po.some((c) => c.i === 0 && c.j === 0)).toBe(true);
  });
  it('is classified as a prisoner’s dilemma', () => {
    expect(classify(g).kind).toBe('prisoners-dilemma');
  });
});

describe('stag hunt (guide §5, §27)', () => {
  const g = PRESETS.stag.game;
  it('has two pure equilibria', () => {
    expect(pureNash(g)).toEqual([
      { i: 0, j: 0 },
      { i: 1, j: 1 },
    ]);
  });
  it('is classified as a stag hunt', () => {
    expect(classify(g).kind).toBe('stag-hunt');
  });
  it('has a mixed equilibrium at p = q = 0.5', () => {
    const m = mixedNash2x2(g)!;
    expect(m.p).toBeCloseTo(0.5);
    expect(m.q).toBeCloseTo(0.5);
    expect(m.rowValue).toBeCloseTo(2);
  });
  it('expected utility matches the guide: 60% -> 2.4, 30% -> 1.2', () => {
    expect(expectedUtilities(g.A, [0.6, 0.4])[0]).toBeCloseTo(2.4);
    expect(expectedUtilities(g.A, [0.3, 0.7])[0]).toBeCloseTo(1.2);
  });
  it('flips from safe to stag at belief 0.5', () => {
    const x = beliefCrossovers(g.A, 0);
    expect(x).toHaveLength(1);
    expect(x[0].p).toBeCloseTo(0.5, 3);
    expect(x[0].from).toBe(1);
    expect(x[0].to).toBe(0);
  });
});

describe('matching pennies (guide §16)', () => {
  const g = PRESETS.pennies.game;
  it('has no pure equilibrium and a 1/2, 1/2 mixed one', () => {
    expect(pureNash(g)).toEqual([]);
    const m = mixedNash2x2(g)!;
    expect(m.p).toBeCloseTo(0.5);
    expect(m.q).toBeCloseTo(0.5);
    expect(classify(g).kind).toBe('zero-sum');
  });
});

describe('repeated game (guide §7)', () => {
  it('threshold for T=5, R=3, P=1 is 0.5', () => {
    expect(grimTriggerThreshold({ T: 5, R: 3, P: 1 })).toBeCloseTo(0.5);
  });
  it('is null when payoffs are not a dilemma', () => {
    expect(grimTriggerThreshold({ T: 3, R: 3, P: 1 })).toBeNull();
  });
});

describe('chicken', () => {
  it('has two asymmetric pure equilibria and a mixed one', () => {
    const g = PRESETS.chicken.game;
    expect(classify(g).kind).toBe('chicken');
    expect(pureNash(g)).toEqual([
      { i: 0, j: 1 },
      { i: 1, j: 0 },
    ]);
    expect(mixedNash2x2(g)).not.toBeNull();
  });
});
