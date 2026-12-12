import { useState } from 'react';
import { useLocalStorage } from './hooks';
import { emptyWorkspace, type Prediction, type Workspace } from './types';
import MapTab from './tabs/MapTab';
import DiagnoseTab, { type TabId } from './tabs/DiagnoseTab';
import SolverTab from './tabs/SolverTab';
import BeliefTab from './tabs/BeliefTab';
import BatnaTab from './tabs/BatnaTab';
import FieldTestTab from './tabs/FieldTestTab';

const TABS: { id: TabId; n: string; label: string }[] = [
  { id: 'map', n: '1', label: 'Map' },
  { id: 'diagnose', n: '2', label: 'Diagnose' },
  { id: 'solver', n: '3', label: 'Solve' },
  { id: 'belief', n: '4', label: 'Beliefs' },
  { id: 'batna', n: '5', label: 'Bargain' },
  { id: 'fieldtest', n: '6', label: 'Test' },
];

export default function App() {
  const [tab, setTab] = useState<TabId>('map');
  const [stored, setWs] = useLocalStorage<Workspace>('gtw.workspace.v1', emptyWorkspace());
  const ws: Workspace = { ...emptyWorkspace(), ...stored }; // tolerate older saved data
  const [checked, setChecked] = useLocalStorage<string[]>('gtw.diagnose.v1', []);
  const [log, setLog] = useLocalStorage<Prediction[]>('gtw.journal.v1', []);

  const reset = () => {
    if (confirm('Clear the current workspace? The prediction journal is kept.')) {
      setWs(emptyWorkspace());
      setChecked([]);
    }
  };

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>
            Game Theory <span>Decision Workbench</span>
          </h1>
          <p>Diagnose the game, test your assumptions, choose a move you can defend.</p>
        </div>
        <button className="link" onClick={reset}>
          New decision
        </button>
      </header>
      {ws.title && <p className="current">Working on: {ws.title}</p>}
      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <b>{t.n}</b> {t.label}
          </button>
        ))}
      </nav>
      <main>
        {tab === 'map' && <MapTab ws={ws} setWs={setWs} />}
        {tab === 'diagnose' && <DiagnoseTab checked={checked} setChecked={setChecked} go={setTab} />}
        {tab === 'solver' && <SolverTab ws={ws} setWs={setWs} />}
        {tab === 'belief' && <BeliefTab ws={ws} setWs={setWs} />}
        {tab === 'batna' && <BatnaTab ws={ws} setWs={setWs} />}
        {tab === 'fieldtest' && <FieldTestTab ws={ws} setWs={setWs} log={log} setLog={setLog} />}
      </main>
      <footer>
        Educational reasoning aid based on the field guide. Payoffs and probabilities are your assumptions; nothing here is a promise of winning. Data stays in this browser.
      </footer>
    </div>
  );
}
