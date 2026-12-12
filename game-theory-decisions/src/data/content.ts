// Content distilled from the field guide (section numbers refer to the guide).

export const MAP_QUESTIONS: { key: string; label: string; prompt: string }[] = [
  { key: 'players', label: 'Players', prompt: 'Who can change the result? List every decision-maker, including you.' },
  { key: 'actions', label: 'Actions', prompt: 'What can each player actually do? Real options only.' },
  { key: 'incentives', label: 'Incentives', prompt: 'What outcome does each player prefer? Mark guesses as guesses.' },
  { key: 'information', label: 'Information', prompt: 'What is public, and what is hidden from whom?' },
  { key: 'order', label: 'Order', prompt: 'Who moves first, and who reacts?' },
  { key: 'horizon', label: 'Horizon', prompt: 'Will this interaction happen again? How often, for how long?' },
  { key: 'rules', label: 'Rules & obligations', prompt: 'What contracts, laws, authority, fairness norms or relationships constrain the choices?' },
];

export interface GameType {
  id: string;
  name: string;
  question: string;
  signs: string;
  remedy: string;
  levers: string[];
  tool?: 'solver' | 'belief' | 'repeated' | 'bargain';
}

export const GAME_TYPES: GameType[] = [
  {
    id: 'pd',
    name: "Prisoner's dilemma",
    question: 'Would everyone be better off cooperating, yet each person is tempted to defect or free-ride?',
    signs: 'Shared work nobody wants to do; everyone benefits from documentation but hopes someone else writes it.',
    remedy: 'Change long-run incentives: payoffs, visibility, reciprocity, or the horizon.',
    levers: ['Change payoffs', 'Change the horizon', 'Change information'],
    tool: 'repeated',
  },
  {
    id: 'coordination',
    name: 'Coordination game',
    question: 'Would the joint outcome be valuable but risky to attempt alone, with more than one stable result?',
    signs: 'Joint launches, meeting times, standards, anything where being the only one to show up is costly.',
    remedy: 'Make expectations visible: deadline, owner, sign-off condition, evidence of readiness.',
    levers: ['Change information', 'Change sequence'],
    tool: 'belief',
  },
  {
    id: 'bargaining',
    name: 'Bargaining',
    question: 'Is the main dispute about terms: price, pay, scope, or how to split a surplus?',
    signs: 'Salary, contracts, freelance scope, purchases.',
    remedy: 'Improve your real BATNA, negotiate the whole package, and trade across issues.',
    levers: ['Change payoffs', 'Change information'],
    tool: 'bargain',
  },
  {
    id: 'signaling',
    name: 'Signaling / hidden information',
    question: 'Does one side know something the other cannot directly observe (skill, quality, intent)?',
    signs: 'Hiring, used goods, credentials, claims that anyone could make cheaply.',
    remedy: 'Seek verifiable evidence: completed work, inspections, milestones. Costly alone is not enough.',
    levers: ['Change information', 'Change sequence'],
  },
  {
    id: 'sequential',
    name: 'Sequential game',
    question: 'Do players move in order, seeing earlier moves, in a finite interaction?',
    signs: 'Entry/response, staged contracts, threats and promises.',
    remedy: 'Think backward from the final move. A threat is credible only if the follower would really carry it out.',
    levers: ['Change sequence', 'Change payoffs'],
  },
  {
    id: 'auction',
    name: 'Common-value auction',
    question: 'Is the thing being competed for worth roughly the same to everyone, but uncertain?',
    signs: 'Competitive bids, acquisitions, hot deals where winning could mean you were the most optimistic.',
    remedy: 'Set a risk-adjusted price ceiling before you bid, and shade for the winner’s curse.',
    levers: ['Change information'],
  },
  {
    id: 'zerosum',
    name: 'Zero-sum / matching',
    question: 'Is one side’s gain truly the other’s loss, and does predictability get exploited?',
    signs: 'Rare. Check whether a partnership or compromise could create value before accepting this label.',
    remedy: 'Randomize only if the model and your objectives call for it. Everyday consistency is usually a strength.',
    levers: ['Change the horizon'],
    tool: 'solver',
  },
];

export const LEVERS = [
  { name: 'Change payoffs', text: 'Reward shared work and make free-riding less attractive.' },
  { name: 'Change information', text: 'Make completion visible, define standards, surface hidden dependencies.' },
  { name: 'Change sequence', text: 'Use small trials, escrow, milestones or staged decisions instead of one irreversible leap.' },
  { name: 'Change the horizon', text: 'Build durable relationships so tomorrow’s cooperation matters today.' },
];

export const ETHICS_QUESTIONS = [
  'Would this move still seem defensible if the other person understood what I was doing?',
  'Does it depend on deception, coercion, or exploiting a vulnerability?',
  'Does it ignore an important obligation (legal, contractual, personal)?',
  'Is there an honest and less harmful way to pursue the same goal?',
];

export const ERRORS = [
  'Calling every situation zero-sum.',
  'Confusing a dominant strategy with a best response.',
  'Assuming Nash means the best outcome.',
  'Treating model payoffs as measured facts.',
  'Mistaking a signal for proof.',
  'Believing all threats.',
  'Forgetting the next round.',
  'Bluffing your alternatives.',
  'Applying toy-model retaliation to people.',
  'Refusing to revise your assumptions after evidence changes.',
];

export const FIELD_TEST = [
  { day: 1, name: 'Map', task: 'Choose one strategic problem. Write the players, actions, incentives, information, and horizon.' },
  { day: 2, name: 'Compare', task: 'Construct a small hypothetical payoff table and identify the likely best responses. Say where assumptions are uncertain.' },
  { day: 3, name: 'Diagnose', task: 'Is the current result a plausible equilibrium? Is it wasteful? A coordination failure, hidden-information problem, or genuine conflict?' },
  { day: 4, name: 'Alternatives', task: 'Define your real BATNA, including time and switching costs.' },
  { day: 5, name: 'Commit', task: 'Create one credible, ethical agreement or rule.' },
  { day: 6, name: 'Coordinate', task: 'Clarify one deadline, responsibility, or expectation.' },
  { day: 7, name: 'Review', task: 'Compare your predicted response with what actually happened. Update the model.' },
];
