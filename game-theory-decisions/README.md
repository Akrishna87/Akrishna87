# Game Theory Decision Workbench

Personal decision tool based on the "How to Use Game Theory to Win at Life" field guide.
Tabs: Map → Diagnose → Solve (payoff matrix, Nash, dominance, Pareto, mixed, repeated game) → Beliefs (expected utility and flip points) → Test (ethics check, prediction journal, 7-day field test).

```
npm install
npm run dev     # develop
npm test        # game-math unit tests
npm run build   # production build in dist/
```

Everything runs in the browser; data is stored in localStorage. Outputs follow only from the payoffs and probabilities you enter.
