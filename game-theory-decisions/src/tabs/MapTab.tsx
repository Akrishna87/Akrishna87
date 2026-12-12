import { MAP_QUESTIONS } from '../data/content';
import { FieldRule, Section } from '../components';
import type { Workspace } from '../types';

export default function MapTab({ ws, setWs }: { ws: Workspace; setWs: (w: Workspace) => void }) {
  const done = MAP_QUESTIONS.filter((q) => ws.map[q.key]?.trim()).length;
  return (
    <>
      <Section title="Map the game before making a move" hint="Guide §2. Write plain facts; mark guesses as guesses.">
        <label className="field">
          <span>The decision, stated as actions, not an accusation</span>
          <input
            value={ws.title}
            placeholder="e.g. Whether to accept the first salary offer"
            onChange={(e) => setWs({ ...ws, title: e.target.value })}
          />
        </label>
        {MAP_QUESTIONS.map((q, i) => (
          <label className="field" key={q.key}>
            <span>
              {i + 1}. {q.label}
            </span>
            <small>{q.prompt}</small>
            <textarea
              rows={2}
              value={ws.map[q.key] ?? ''}
              onChange={(e) => setWs({ ...ws, map: { ...ws.map, [q.key]: e.target.value } })}
            />
          </label>
        ))}
        <p className="progress">
          {done} of {MAP_QUESTIONS.length} answered
        </p>
      </Section>
      <FieldRule>Do not ask only, “What should I do?” Ask, “What would each person have an incentive to do next?”</FieldRule>
    </>
  );
}
