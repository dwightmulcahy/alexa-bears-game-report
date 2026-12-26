# Bears Game Report

[![CI](https://github.com/dwightmulcahy/alexa-bears-game-report/actions/workflows/ci.yml/badge.svg)](https://github.com/dwightmulcahy/alexa-bears-game-report/actions/workflows/ci.yml)

Alexa skill that announces the Chicago Bears' last final score, then plays cheering and a victory line after a win, or a sad trombone and an insult after a loss.

> "Alexa, ask bears game report did the Bears win"

Asked during halftime of a Bears game, it gives the halftime score and one insult, or a sad trombone and three insults if they are losing.

> "Alexa, ask bears game report for the halftime report"

Alexa skills cannot start talking on their own. For a hands-free report, create an Alexa Routine that opens the skill about 90 minutes after kickoff.

## Install

1. In the Alexa developer console, create a skill: English (US), Custom, Alexa-Hosted (Node.js), Start from Scratch.
2. Build tab, JSON Editor: paste `skill-package/interactionModels/custom/en-US.json`, then save and build.
3. Code tab: replace `index.js` and `package.json` with the versions in `lambda/`, then deploy.
4. Code tab, S3 storage: upload `sounds/cheer.mp3` and `sounds/sad-trombone.mp3` to the `Media` folder.
5. Test tab: set the skill to Development.

## Edit

- Sayings: `WIN_LINES`, `LOSS_LINES`, `HALFTIME_LINES` and `HALFTIME_LOSING_LINES` in `lambda/index.js`.
- Sounds: MP3, 48 kbps, 24 kHz, same filenames. `sounds/generate.py` (needs numpy) writes the source WAV files.

## Test

```sh
npm ci
npm run coverage
```

CI runs the same command on every pull request and push to `main`, and fails below 100% coverage. Tests use simulated scores. Live scores come from ESPN's unofficial feed, which can change without notice. Not affiliated with the Chicago Bears, the NFL or ESPN.
