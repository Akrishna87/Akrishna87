import { ERRORS, ETHICS_QUESTIONS, FIELD_TEST } from '../data/content';
import { FieldRule, Section } from '../components';
import type { Prediction, Workspace } from '../types';

export default function FieldTestTab({
  ws,
  setWs,
  log,
  setLog,
}: {
  ws: Workspace;
  setWs: (w: Workspace) => void;
  log: Prediction[];
  setLog: (l: Prediction[]) => void;
}) {
  const add = () =>
    setLog([
      {
        id: crypto.randomUUID(),
        date: new Date().toISOString().slice(0, 10),
        decision: ws.title,
        prediction: '',
        deadline: '',
        outcome: '',
        verdict: '',
        lesson: '',
      },
      ...log,
    ]);
  const upd = (id: string, patch: Partial<Prediction>) => setLog(log.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const flagged = ws.ethics.filter(Boolean).length;
  const reviewed = log.filter((p) => p.verdict);
  const right = reviewed.filter((p) => p.verdict === 'right').length;

  return (
    <>
      <Section title="Ethics check before you commit" hint="Guide §26. Strategy is not an exemption from responsibility. Tick if the answer is concerning.">
        <ul className="checklist">
          {ETHICS_QUESTIONS.map((q, i) => (
            <li key={i}>
              <label>
                <input
                  type="checkbox"
                  checked={ws.ethics[i] ?? false}
                  onChange={(e) => setWs({ ...ws, ethics: ws.ethics.map((v, n) => (n === i ? e.target.checked : v)) })}
                />
                <span>
                  {q} <small>(tick to flag a concern; for the 4th, tick if NO honest alternative has been checked)</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <p className={flagged ? 'warn' : 'verdict'}>
          {flagged
            ? `${flagged} concern${flagged > 1 ? 's' : ''} flagged. Rework the move before acting, or choose a more honest, less harmful route.`
            : 'No concerns flagged. Still: revisit if the other person would feel deceived or coerced.'}
        </p>
      </Section>

      <Section
        title="Falsifiable prediction journal"
        hint="Guide §30. Write one prediction you could be wrong about, with a deadline. If the result differs, update the model rather than moving the goalposts."
      >
        <p className="hint">Example: “If I send an explicit scope and deadline, I expect the client to approve or identify a specific objection within two working days.”</p>
        <button className="btn" onClick={add}>
          + New prediction
        </button>
        {reviewed.length > 0 && (
          <p className="verdict">
            Your calibration so far: {right} of {reviewed.length} reviewed predictions came out right. A small, personal sample, not a score of your strategic IQ.
          </p>
        )}
        {log.map((p) => (
          <article className="entry" key={p.id}>
            <header>
              <span>{p.date}</span>
              <button className="link" onClick={() => setLog(log.filter((x) => x.id !== p.id))}>
                delete
              </button>
            </header>
            <label className="field">
              <span>Decision</span>
              <input value={p.decision} onChange={(e) => upd(p.id, { decision: e.target.value })} />
            </label>
            <label className="field">
              <span>Prediction (falsifiable)</span>
              <textarea rows={2} value={p.prediction} onChange={(e) => upd(p.id, { prediction: e.target.value })} />
            </label>
            <label className="field inline">
              <span>Check by</span>
              <input type="date" value={p.deadline} onChange={(e) => upd(p.id, { deadline: e.target.value })} />
            </label>
            <label className="field">
              <span>What actually happened</span>
              <textarea rows={2} value={p.outcome} onChange={(e) => upd(p.id, { outcome: e.target.value })} />
            </label>
            <label className="field inline">
              <span>Verdict</span>
              <select value={p.verdict} onChange={(e) => upd(p.id, { verdict: e.target.value as Prediction['verdict'] })}>
                <option value="">Not reviewed</option>
                <option value="right">Prediction held</option>
                <option value="partly">Partly</option>
                <option value="wrong">Prediction failed</option>
              </select>
            </label>
            <label className="field">
              <span>What would change my model?</span>
              <textarea rows={2} value={p.lesson} onChange={(e) => upd(p.id, { lesson: e.target.value })} />
            </label>
          </article>
        ))}
      </Section>

      <Section title="Seven-day field test" hint="A proposed reflection exercise, not a trial-validated intervention. Progress = clearer decisions and observable outcomes.">
        <ol className="days">
          {FIELD_TEST.map((d) => (
            <li key={d.day}>
              <strong>
                Day {d.day} – {d.name}.
              </strong>{' '}
              {d.task}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Ten errors that ruin good strategy" hint="Guide §22.">
        <ol className="days">
          {ERRORS.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ol>
        <p>
          <strong>Final test: what would change your mind?</strong> If the answer is “nothing,” you are defending a story, not using a model.
        </p>
      </Section>
      <FieldRule>The goal is not to become a master manipulator. It is to recognise the incentives, the information you lack, and the value of cooperation.</FieldRule>
    </>
  );
}
