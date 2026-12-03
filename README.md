# מעריך · Maarich

Maarich is a practice game for powers and fractions on the quantitative section of the Israeli psychometric exam. Every question has four answers. The first questions are warm-ups, and the difficulty rises with each right answer until you answer about 70% correctly. The loop has no end.

## Development

Use Node.js 24 or later. The app needs no database or environment variables. Progress is saved in the browser.

```sh
npm ci
npm run dev
```

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

GitHub Actions runs the same checks.

## Question bank

The questions are in `src/lib/bank`:

- `powers.ts` holds 121 written questions.
- `fractions.ts` holds 85 written questions.
- `generators.ts` holds 20 question families. Each family makes new questions with new numbers.

Every question has a difficulty from 1 to 10. The first choice in each item is the answer. The game shuffles the choices, except that plain numbers are shown in ascending order, as on the exam. After each answer, the game shows the rule, a tip, and a worked solution.

`bank.test.ts` checks the bank with a small TeX evaluator:

- It evaluates every answer key and checks that no wrong answer is equal to it.
- It renders every expression with KaTeX in strict mode.
- It runs each generator 300 times and checks every result.

The questions are original. They follow the exam's format and its range of difficulty.

## Adaptive loop

Each topic has its own level from 1 to 10. A new learner starts at level 1.

The model gives the chance of a right answer as `σ(0.8 × (level − difficulty) + ln(0.7 / 0.3))`, so a question at your level is answered right 70% of the time. After each answer, the level moves by `step × (result − chance)`, where `result` is 1 for a right answer and 0 for a wrong one. The step starts at 1.4 and shrinks to 0.3 as answers add up. As a result, the first questions climb quickly and the level then settles.

The next question is the one closest to your level, with some randomness:

- Questions you haven't seen get a small boost, and so do questions you got wrong before.
- A question you answered in the last 80 is skipped.
- In mixed mode, no more than three questions in a row come from the same topic.

`engine.test.ts` simulates learners at fixed levels. It checks that the level settles within one step of the true level and that accuracy settles between 62% and 78%.
