import { reservationPoint, surplus, tradeableIssues, zopa, type Issue, type Side } from '../engine/game';
import { FieldRule, ModelNote, Section } from '../components';
import type { Bargain, Workspace } from '../types';

const num = (v: string) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function RangeBar({ min, max, zone, mine, offer }: { min: number; max: number; zone: { lo: number; hi: number } | null; mine: number; offer: number }) {
  const span = max - min || 1;
  const pct = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / span) * 100))}%`;
  return (
    <div className="rbar" aria-hidden>
      <div className="track" />
      {zone && <div className="zone" style={{ left: pct(zone.lo), width: `calc(${pct(zone.hi)} - ${pct(zone.lo)})` }} />}
      <div className="mark" style={{ left: pct(mine) }}><span>You walk</span></div>
      <div className="mark offer" style={{ left: pct(offer) }}><span>Offer</span></div>
    </div>
  );
}

export default function BatnaTab({ ws, setWs }: { ws: Workspace; setWs: (w: Workspace) => void }) {
  const b = ws.bargain;
  const set = (patch: Partial<Bargain>) => setWs({ ...ws, bargain: { ...b, ...patch } });
  const mine = reservationPoint(b.side, b.batna, b.walkCost);
  const z = zopa(b.side, mine, b.theirLow, b.theirHigh);
  const s = surplus(b.side, mine, b.offer);
  const trades = tradeableIssues(b.issues);
  const seller = b.side === 'seller';
  const theirWord = seller ? 'most they would pay' : 'least they would accept';

  const all = [mine, b.theirLow, b.theirHigh, b.offer, b.batna];
  const pad = (Math.max(...all) - Math.min(...all)) * 0.15 || 5;
  const min = Math.min(...all) - pad;
  const max = Math.max(...all) + pad;

  const updIssue = (i: number, patch: Partial<Issue>) => set({ issues: b.issues.map((x, n) => (n === i ? { ...x, ...patch } : x)) });

  const verdict = {
    certain: `Even on your cautious estimate of their limit, there is a zone of agreement: ${z.lowest?.lo}–${z.lowest?.hi}. A deal is possible, not guaranteed.`,
    possible: `A deal is possible only if their limit is at the favourable end of your estimate (zone up to ${z.highest?.lo}–${z.highest?.hi}). Test that estimate before you rely on it.`,
    none: 'On your current estimates there is no overlap. Improve your alternatives, find out whether your estimate of them is wrong, or consider walking away.',
  }[z.status];

  return (
    <>
      <Section
        title="Negotiation starts outside the room"
        hint="Guide §13–14. BATNA = your best alternative to a negotiated agreement: what you can realistically do if no deal occurs. It is a planning concept, not a bluff. Use one consistent unit (salary units, price, hours)."
      >
        <div className="row-controls">
          <label>
            I am the{' '}
            <select value={b.side} onChange={(e) => set({ side: e.target.value as Side })}>
              <option value="seller">seller / candidate (want higher)</option>
              <option value="buyer">buyer / employer (want lower)</option>
            </select>
          </label>
        </div>
        <div className="grid2">
          <label className="field">
            <span>Value of my real best alternative</span>
            <small>An actual option: another offer, current job, other clients, keeping the item. Not an imaginary one.</small>
            <input type="number" step="any" value={b.batna} onChange={(e) => set({ batna: num(e.target.value) })} />
          </label>
          <label className="field">
            <span>Cost of walking away</span>
            <small>Delay, switching costs, risk. Enter 0 if none. Lowers a seller’s floor; raises a buyer’s ceiling.</small>
            <input type="number" step="any" value={b.walkCost} onChange={(e) => set({ walkCost: num(e.target.value) })} />
          </label>
          <label className="field">
            <span>Their {theirWord}: low guess</span>
            <small>You usually do not know their alternatives exactly. Give a range.</small>
            <input type="number" step="any" value={b.theirLow} onChange={(e) => set({ theirLow: num(e.target.value) })} />
          </label>
          <label className="field">
            <span>Their {theirWord}: high guess</span>
            <small>&nbsp;</small>
            <input type="number" step="any" value={b.theirHigh} onChange={(e) => set({ theirHigh: num(e.target.value) })} />
          </label>
        </div>

        <p className="verdict">
          <strong>Your reservation point: {mine}.</strong> {seller ? 'Below this' : 'Above this'} you are better off with your alternative. Decide it before the conversation, not during it.
        </p>
        <p className={z.status === 'none' ? 'warn' : 'verdict'}>{verdict}</p>

        <RangeBar min={min} max={max} zone={z.highest} mine={mine} offer={b.offer} />

        <label className="field inline offer">
          <span>Evaluate an offer:</span>
          <input type="number" step="any" value={b.offer} onChange={(e) => set({ offer: num(e.target.value) })} />
        </label>
        <p className={s >= 0 ? 'verdict' : 'warn'}>
          {s > 0 && `This offer beats your reservation point by ${+s.toFixed(2)}. It is acceptable on price alone, though check whether more is realistic.`}
          {s === 0 && 'This offer leaves you indifferent between accepting and your alternative.'}
          {s < 0 && `This offer is ${+(-s).toFixed(2)} worse than your alternative. On price alone, you would rather walk away.`}
          {z.status !== 'none' && s > 0 && z.lowest && (
            <> It sits {((b.offer - z.lowest.lo) / (z.lowest.hi - z.lowest.lo || 1) * 100).toFixed(0)}% of the way through the cautious zone, so remember a hidden-information caveat: you are guessing at their limit.</>
          )}
        </p>
        <ModelNote>An opening offer is not itself proof of disrespect or deception: they may have a budget constraint or expect a counteroffer (guide §24). Figures are your estimates, not market data.</ModelNote>
      </Section>

      <Section title="Three questions before you bargain" hint="Guide §14.">
        <ol className="days">
          <li><strong>What will I do if they say no?</strong> Write the concrete next step, and its date.</li>
          <li><strong>How costly is delay,</strong> for me and for them?</li>
          <li><strong>What could I change that creates value for both sides?</strong> See the package below. Examine their alternatives with humility; you usually do not know them exactly.</li>
        </ol>
      </Section>

      <Section title="Negotiate the whole package" hint="Guide §13, §24. Where priorities differ, trading issues creates value instead of splitting a fixed sum. Use the same units for both columns.">
        <table className="plain">
          <thead>
            <tr><th>Issue</th><th>Worth to me</th><th>Cost to them (est.)</th><th>Net</th><th /></tr>
          </thead>
          <tbody>
            {b.issues.map((it, i) => (
              <tr key={i} className={it.valueToMe > it.costToThem ? 'best' : ''}>
                <td><input aria-label="Issue" value={it.name} onChange={(e) => updIssue(i, { name: e.target.value })} /></td>
                <td><input type="number" step="any" value={it.valueToMe} onChange={(e) => updIssue(i, { valueToMe: num(e.target.value) })} /></td>
                <td><input type="number" step="any" value={it.costToThem} onChange={(e) => updIssue(i, { costToThem: num(e.target.value) })} /></td>
                <td>{+(it.valueToMe - it.costToThem).toFixed(2)}</td>
                <td><button className="link" onClick={() => set({ issues: b.issues.filter((_, n) => n !== i) })}>remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn" onClick={() => set({ issues: [...b.issues, { name: 'New issue', valueToMe: 0, costToThem: 0 }] })}>+ Add issue</button>
        {trades.length > 0 ? (
          <p className="verdict">
            <strong>Ask for first:</strong> {trades.map((t) => `${t.name} (+${+t.net.toFixed(2)})`).join(', ')}. These are worth more to you than they likely cost the other side, so they are good candidates to trade for. Ask which terms are negotiable rather than assuming every benefit is worth the same to both parties.
          </p>
        ) : (
          <p className="hint">No issue is cheaper for them than it is valuable to you yet. Add more issues, or revisit your estimates.</p>
        )}
      </Section>
      <FieldRule>Improve your outside options before you demand a better inside deal.</FieldRule>
    </>
  );
}
