import { useState } from 'react';
import { beliefCrossovers, beliefWithShare, expectedUtilities, scenarioSummary } from '../engine/game';
import { FieldRule, LineChart, ModelNote, Section } from '../components';
import type { Workspace } from '../types';

const COLORS = ['#111', '#9b1c1c', '#6b7280'];

export default function BeliefTab({ ws, setWs }: { ws: Workspace; setWs: (w: Workspace) => void }) {
  const { game: g } = ws;
  const [k, setK] = useState(0);
  const total = ws.belief.reduce((s, x) => s + x, 0) || 1;
  const norm = ws.belief.map((x) => x / total);
  const eu = expectedUtilities(g.A, ws.belief);
  const maxEu = Math.max(...eu);
  const tops = eu.filter((v) => v >= maxEu - 1e-9).length;
  const cross = beliefCrossovers(g.A, k, ws.belief);
  const likely = norm.indexOf(Math.max(...norm));
  const scen = scenarioSummary(g.A, likely);

  const sweep = g.rows.map((r, i) => ({
    name: r,
    color: COLORS[i % COLORS.length],
    points: Array.from({ length: 51 }, (_, s) => {
      const p = s / 50;
      return { x: p, y: expectedUtilities(g.A, beliefWithShare(g.cols.length, k, p, ws.belief))[i] };
    }),
  }));

  return (
    <>
      <Section
        title="Expectations are assumptions, not facts"
        hint="Guide §27. Using your payoffs from the Solver tab, say how likely you think each of their options is. Then check whether the choice survives reasonable errors in that guess."
      >
        {g.cols.map((c, j) => (
          <label className="slider" key={j}>
            <span>
              P({c}) = <strong>{(norm[j] * 100).toFixed(0)}%</strong>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={ws.belief[j] ?? 0}
              onChange={(e) => {
                const b = [...ws.belief];
                b[j] = Number(e.target.value);
                setWs({ ...ws, belief: b });
              }}
            />
          </label>
        ))}
        <p className="hint">Sliders are weights; they are normalised to 100%. Label it honestly: is this belief from evidence (past behaviour, contracts, direct conversation) or from resentment and wishful thinking?</p>

        <table className="plain">
          <thead>
            <tr>
              <th>Your option</th>
              <th>Expected utility</th>
              <th>Worst case</th>
              <th>If they do their likeliest ({g.cols[likely]})</th>
            </tr>
          </thead>
          <tbody>
            {g.rows.map((r, i) => (
              <tr key={i} className={eu[i] >= maxEu - 1e-9 ? 'best' : ''}>
                <td>
                  {r} {eu[i] >= maxEu - 1e-9 && <b className="tag">{tops > 1 ? 'tied' : 'highest EU'}</b>}
                </td>
                <td>{eu[i].toFixed(2)}</td>
                <td>{scen[i].worst}</td>
                <td>{scen[i].expected}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Where does the best choice flip?" hint="Sweep your belief about one of their options and watch for the crossing points.">
        <label className="row-controls">
          Vary the probability of{' '}
          <select value={k} onChange={(e) => setK(+e.target.value)}>
            {g.cols.map((c, j) => (
              <option key={j} value={j}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <LineChart xLabel={`probability they choose ${g.cols[k]}`} yLabel="your expected utility" series={sweep} />
        {cross.length === 0 ? (
          <p className="verdict">
            <strong>Robust:</strong> the same option is best across the whole range. Your choice does not depend on this estimate.
          </p>
        ) : (
          <ul className="findings">
            {cross.map((c, n) => (
              <li key={n}>
                Best option switches from <strong>{g.rows[c.from]}</strong> to <strong>{g.rows[c.to]}</strong> at probability{' '}
                <strong>{c.p.toFixed(3)}</strong>. Ask honestly whether your estimate could be wrong by that much.
              </li>
            ))}
          </ul>
        )}
        <p className="hint">If you can’t responsibly estimate a probability, use scenarios (cooperative, adverse, most likely) and prefer a reversible pilot that improves your information before a major commitment.</p>
        <ModelNote />
      </Section>
      <FieldRule>Never disguise a guess as a measurement.</FieldRule>
    </>
  );
}
