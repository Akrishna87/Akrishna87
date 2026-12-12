import { useMemo } from 'react';
import {
  PRESETS,
  bestResponseCols,
  bestResponseRows,
  classify,
  colDominance,
  coopValue,
  deviateValue,
  grimTriggerThreshold,
  mixedNash2x2,
  paretoOptimal,
  pureNash,
  rowDominance,
  type Game,
} from '../engine/game';
import { FieldRule, LineChart, ModelNote, Section } from '../components';
import type { Workspace } from '../types';

function resize(g: Game, nr: number, nc: number): Game {
  const rows = Array.from({ length: nr }, (_, i) => g.rows[i] ?? `Option ${String.fromCharCode(65 + i)}`);
  const cols = Array.from({ length: nc }, (_, j) => g.cols[j] ?? `Their ${String.fromCharCode(65 + j)}`);
  const m = (M: number[][]) => rows.map((_, i) => cols.map((_, j) => M[i]?.[j] ?? 0));
  return { rows, cols, A: m(g.A), B: m(g.B) };
}

export default function SolverTab({ ws, setWs }: { ws: Workspace; setWs: (w: Workspace) => void }) {
  const g = ws.game;
  const setGame = (game: Game) => setWs({ ...ws, game, belief: game.cols.map((_, j) => ws.belief[j] ?? 1) });

  const a = useMemo(() => {
    const nash = pureNash(g);
    const pareto = paretoOptimal(g);
    return {
      nash,
      pareto,
      br: bestResponseRows(g),
      bc: bestResponseCols(g),
      rd: rowDominance(g),
      cd: colDominance(g),
      mixed: mixedNash2x2(g),
      cls: classify(g),
    };
  }, [g]);

  const isNash = (i: number, j: number) => a.nash.some((c) => c.i === i && c.j === j);
  const isPareto = (i: number, j: number) => a.pareto.some((c) => c.i === i && c.j === j);
  const inefficient = a.nash.filter((c) => !isPareto(c.i, c.j));

  const setCell = (which: 'A' | 'B', i: number, j: number, v: string) => {
    const n = Number(v);
    const M = g[which].map((r) => [...r]);
    M[i][j] = Number.isFinite(n) ? n : 0;
    setGame({ ...g, [which]: M });
  };
  const setName = (which: 'rows' | 'cols', i: number, v: string) => {
    const arr = [...g[which]];
    arr[i] = v;
    setGame({ ...g, [which]: arr });
  };

  const rep = ws.repeated;
  const thr = grimTriggerThreshold(rep);
  const pts = (f: (d: number) => number) =>
    Array.from({ length: 80 }, (_, k) => {
      const d = (k / 80) * 0.9;
      return { x: d, y: f(d) };
    });

  return (
    <>
      <Section title="Payoff matrix solver" hint="Guide §3–5. Enter utilities, not necessarily money: reputation, time, fairness, relationships. Cells read: you, them.">
        <div className="row-controls">
          <label>
            Load preset{' '}
            <select
              value=""
              onChange={(e) => e.target.value && setGame(structuredClone(PRESETS[e.target.value].game))}
            >
              <option value="">Choose…</option>
              {Object.entries(PRESETS).map(([k, p]) => (
                <option key={k} value={k}>
                  {p.name} ({p.source})
                </option>
              ))}
            </select>
          </label>
          <label>
            Your options{' '}
            <select value={g.rows.length} onChange={(e) => setGame(resize(g, +e.target.value, g.cols.length))}>
              {[2, 3].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Their options{' '}
            <select value={g.cols.length} onChange={(e) => setGame(resize(g, g.rows.length, +e.target.value))}>
              {[2, 3].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="matrix-wrap">
          <table className="matrix">
            <thead>
              <tr>
                <th />
                {g.cols.map((c, j) => (
                  <th key={j}>
                    <input aria-label={`Column ${j + 1} name`} value={c} onChange={(e) => setName('cols', j, e.target.value)} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {g.rows.map((r, i) => (
                <tr key={i}>
                  <th>
                    <input aria-label={`Row ${i + 1} name`} value={r} onChange={(e) => setName('rows', i, e.target.value)} />
                  </th>
                  {g.cols.map((_, j) => (
                    <td key={j} className={[isNash(i, j) ? 'nash' : '', isPareto(i, j) ? 'pareto' : ''].join(' ')}>
                      <div className="pair">
                        <input
                          type="number"
                          step="any"
                          aria-label={`Your payoff ${r} / ${g.cols[j]}`}
                          className={a.br[i][j] ? 'br' : ''}
                          value={g.A[i][j]}
                          onChange={(e) => setCell('A', i, j, e.target.value)}
                        />
                        <span>,</span>
                        <input
                          type="number"
                          step="any"
                          aria-label={`Their payoff ${r} / ${g.cols[j]}`}
                          className={a.bc[i][j] ? 'br' : ''}
                          value={g.B[i][j]}
                          onChange={(e) => setCell('B', i, j, e.target.value)}
                        />
                      </div>
                      <div className="tags">
                        {isNash(i, j) && <b>Nash</b>}
                        {isPareto(i, j) && <b className="p">Pareto</b>}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="legend-line">
          <span className="swatch br" /> underlined payoff = best response · <span className="swatch nash" /> red cell = pure Nash equilibrium ·{' '}
          <span className="swatch pareto" /> Pareto = nobody can gain without someone losing
        </p>
      </Section>

      <Section title="What the model says">
        <p className="verdict">
          <strong>{a.cls.label}.</strong> {a.cls.note}
        </p>
        <ul className="findings">
          <li>
            <strong>Pure Nash equilibria:</strong>{' '}
            {a.nash.length ? a.nash.map((c) => `(${g.rows[c.i]}, ${g.cols[c.j]})`).join(' and ') : 'none in pure strategies'}
          </li>
          {inefficient.length > 0 && (
            <li className="warn">
              <strong>Nash is not victory:</strong> {inefficient.map((c) => `(${g.rows[c.i]}, ${g.cols[c.j]})`).join(', ')} is stable
              but Pareto-dominated. Both sides could do better, so the rules, information or horizon may need to change (guide §4).
            </li>
          )}
          <li>
            <strong>Your dominant strategy:</strong>{' '}
            {a.rd.dominant ? `${g.rows[a.rd.dominant.index]} (${a.rd.dominant.kind})` : 'none. Your best response depends on what they do.'}
          </li>
          <li>
            <strong>Their dominant strategy:</strong>{' '}
            {a.cd.dominant ? `${g.cols[a.cd.dominant.index]} (${a.cd.dominant.kind})` : 'none.'}
          </li>
          {g.rows.length === 2 && g.cols.length === 2 && (
            <li>
              <strong>Mixed equilibrium:</strong>{' '}
              {a.mixed
                ? `you play ${g.rows[0]} with probability ${a.mixed.p.toFixed(3)}; they play ${g.cols[0]} with probability ${a.mixed.q.toFixed(3)} (values ${a.mixed.rowValue.toFixed(2)}, ${a.mixed.colValue.toFixed(2)}).`
                : 'no fully mixed equilibrium.'}
            </li>
          )}
        </ul>
        <ModelNote />
      </Section>

      <Section
        title="Does the long game rescue cooperation?"
        hint="Guide §7. Grim trigger: cooperate until the other defects, then defect forever. T = temptation, R = mutual cooperation, P = mutual defection (T > R > P)."
      >
        <div className="row-controls">
          {(['T', 'R', 'P'] as const).map((k) => (
            <label key={k}>
              {k}{' '}
              <input
                type="number"
                step="any"
                value={rep[k]}
                onChange={(e) => setWs({ ...ws, repeated: { ...rep, [k]: Number(e.target.value) } })}
              />
            </label>
          ))}
        </div>
        {thr === null ? (
          <p className="warn">Needs T &gt; R &gt; P to be a dilemma. Currently it is not one.</p>
        ) : (
          <>
            <p className="verdict">
              Cooperation is sustainable when the discount factor δ ≥ <strong>{thr.toFixed(3)}</strong>, i.e. (T − R) / (T − P). δ is how much you value
              tomorrow relative to today. A toy-model threshold, not a fact about real loyalty.
            </p>
            <LineChart
              xLabel="discount factor δ"
              yLabel="model value"
              vlines={[{ x: thr, label: `δ = ${thr.toFixed(2)}` }]}
              series={[
                { name: 'Cooperate', color: '#111', points: pts((d) => coopValue(rep, d)) },
                { name: 'Deviate once', color: '#9b1c1c', points: pts((d) => deviateValue(rep, d)) },
              ]}
            />
          </>
        )}
        <p className="hint">With a known, finite end date, textbook backward induction predicts defection every round. Real people often cooperate because those assumptions don’t fully hold.</p>
      </Section>
      <FieldRule>The question is not just whether a situation is stable. It is whether the rules can support a better stable result.</FieldRule>
    </>
  );
}
