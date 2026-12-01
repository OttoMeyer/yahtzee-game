## Submission — Andrey Fits (@andreyfits)

**Student**: Andrey Fits (@andreyfits)
**Partner**: OttoMeyer (@OttoMeyer)

### Application
Browser-based Yahtzee dice game: five dice, up to three rolls per round with hold/release, a 13-category scorecard with live score previews, an upper-section bonus, a game-over screen and a persistent top-10 high-score table stored in `localStorage`.

### My tasks
- `src/types.ts` — the `UIState` contract (rounds, roll counts, dice, category states with `potentialScore`, action-lock flags, high scores)
- `src/game-controller.ts` — `GameController` (PR #18): observable state, `subscribe`/`unsubscribe`, guarded actions, top-10 high scores via `HighScoreStorage`
- `index.html`, `src/styles.scss`, `src/game-view.ts`, `src/main.ts` — UI layer (PR #19): responsive page, CSS dice with pip patterns, scorecard and high-score tables, `GameView` on native DOM APIs subscribed to the controller
- Tooling: Vite + Sass + jsdom, unit tests (78 total), GitHub Pages deploy
- Fixes in shared code found during integration: `record()` accepting zero scores in `score-table.ts`, `toggleSave`/`resetSaves` in `cube-set.ts`

### Links
- **Deploy**: [Yahtzee Game](https://andreyfits.github.io/yahtzee-game)
- **Team repository**: [yahtzee](https://github.com/OttoMeyer/yahtzee-game)
- **Task board**: [Task board](https://github.com/users/OttoMeyer/projects/2)
- **Interview (candidate)**: TODO — add video link after recording

Do not merge until the cross-check is complete.
