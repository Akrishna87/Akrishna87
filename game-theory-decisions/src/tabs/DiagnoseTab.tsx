import { GAME_TYPES, LEVERS } from '../data/content';
import { FieldRule, Section } from '../components';
import type { Workspace } from '../types';

export type TabId = 'map' | 'diagnose' | 'solver' | 'belief' | 'batna' | 'fieldtest';

export default function DiagnoseTab({
  checked,
  setChecked,
  go,
}: {
  checked: string[];
  setChecked: (c: string[]) => void;
  go: (t: TabId) => void;
  ws?: Workspace;
}) {
  const matches = GAME_TYPES.filter((g) => checked.includes(g.id));
  const toggle = (id: string) => setChecked(checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id]);
  return (
    <>
      <Section
        title="Diagnose the game, not the person"
        hint="Guide §31. Tick every pattern that honestly fits. Reality can contain several at once, and similar frustrations can come from different games."
      >
        <ul className="checklist">
          {GAME_TYPES.map((g) => (
            <li key={g.id}>
              <label>
                <input type="checkbox" checked={checked.includes(g.id)} onChange={() => toggle(g.id)} />
                <span>
                  <strong>{g.name}.</strong> {g.question}
                  <small>{g.signs}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Section>

      {matches.length === 0 ? (
        <p className="hint pad">
          Nothing ticked yet. If none fit, it may not be a strategic situation at all: choosing breakfast is ordinary decision-making (guide §1).
        </p>
      ) : (
        matches.map((g) => (
          <Section key={g.id} title={`Likely: ${g.name}`}>
            <p>
              <strong>Remedy.</strong> {g.remedy}
            </p>
            <p>
              <strong>Levers to try.</strong> {g.levers.join(' · ')}
            </p>
            {g.tool && (
              <button className="btn" onClick={() => go(g.tool === 'belief' ? 'belief' : g.tool === 'bargain' ? 'batna' : 'solver')}>
                Open the matching calculator →
              </button>
            )}
          </Section>
        ))
      )}

      <Section title="The four levers that change a bad game" hint="Guide §29. You may lack authority over some. Then find allies, document the problem, escalate legitimately, switch environments, or change your own participation.">
        <ul className="levers">
          {LEVERS.map((l) => (
            <li key={l.name}>
              <strong>{l.name}.</strong> {l.text}
            </li>
          ))}
        </ul>
      </Section>
      <FieldRule>The advanced question is not “What move wins this turn?” It is “What adjustment would make the desirable move rational and repeatable for everyone involved?”</FieldRule>
    </>
  );
}
