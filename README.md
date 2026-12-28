# Bears Game Report

[![CI](https://github.com/dwightmulcahy/alexa-bears-game-report/actions/workflows/ci.yml/badge.svg)](https://github.com/dwightmulcahy/alexa-bears-game-report/actions/workflows/ci.yml)

Alexa skill that announces the Chicago Bears' last final score, then plays cheering and a victory line after a win, or a sad trombone and an insult after a loss.

> "Alexa, ask bears game report did the Bears win"

After a final it also gives the regular season record, plus a backhanded compliment if it is a winning one.

Asked during halftime of a Bears game, it gives the halftime score and one insult, or a sad trombone and three insults if they are losing.

> "Alexa, ask bears game report for the halftime report"

## Hands-free with Alexa Routines

Alexa skills cannot start talking on their own, so use a routine to open this one. In the Alexa app, create two routines:

| When | Wait | Custom action |
|---|---|---|
| Game Halftime: Chicago Bears | 1 minute | `ask bears game report for the halftime report` |
| Game End: Chicago Bears | 5 minutes | `ask bears game report did the bears win` |

1. Under Alexa Will, add the Wait action, then the Custom action with the phrase above. Custom must be the last action.
2. Set Hear Alexa From to the Echo that should speak.

The wait gives ESPN's feed time to update. Adjust it if the report comes too early or too late.

## Install

Alexa-hosted skills closed to new projects on December 8, 2026, so host the code yourself, with Docker or on AWS Lambda.

### Docker with a Cloudflare Tunnel

1. Alexa developer console: create a skill with English (US), Other, Custom, Provision your own, Start from Scratch. Copy its Skill ID.
2. Put the Skill ID in `docker-compose.yml` and start it. On a QNAP NAS, paste the file into Container Station, Create Application.
3. Open `http://<host>:8585/health` on your network. It should say `ok`.
4. Cloudflare: add a published application route to your tunnel, for example `bears.example.com` to `http://<host>:8585`. Do not put Cloudflare Access in front of it.
5. Alexa console, Build, Endpoint: choose HTTPS, enter `https://bears.example.com/` as Default Region, choose the sub-domain (wildcard certificate) option, and save.
6. Alexa console, Build, JSON Editor: paste `skill-package/interactionModels/custom/en-US.json`, save, and build.
7. Alexa console, Test: set the skill to Development.

If Alexa gets no response, look in Cloudflare Security Events: Bot Fight Mode can block Alexa. The server only accepts requests signed by Amazon for your Skill ID. To update, pull the `latest` image and recreate the container.

### AWS Lambda

1. Run `npm ci && npm run package` to build `lambda.zip`.
2. Alexa developer console: create a skill with English (US), Other, Custom, Provision your own, Start from Scratch. Copy its Skill ID.
3. AWS Lambda console, region us-east-1: create a Node.js 24.x function, then upload `lambda.zip`.
4. Lambda, Configuration, General configuration: set the timeout to 10 seconds and memory to 512 MB. The default 3 seconds is too short.
5. Lambda, Add trigger: Alexa, Alexa Skills Kit, and paste the Skill ID. Copy the function ARN.
6. Alexa console, Build, Endpoint: choose AWS Lambda ARN, paste the ARN into Default Region, and save.
7. Alexa console, Build, JSON Editor: paste `skill-package/interactionModels/custom/en-US.json`, save, and build.
8. Alexa console, Test: set the skill to Development.

## Edit

- Sayings: `WIN_LINES`, `LOSS_LINES`, `WINNING_RECORD_LINES`, `HALFTIME_LINES` and `HALFTIME_LOSING_LINES` in `lambda/index.js`.
- Sounds: MP3, 48 kbps, 24 kHz, same filenames. `sounds/generate.py` (needs numpy) writes the source WAV files. After pushing a new sound, update the commit in `SOUNDS` in `lambda/index.js`.

## Test

```sh
npm ci
npm run coverage
```

CI runs the same command on every pull request and push to `main`, and fails below 100% coverage. Tests use simulated scores. Live scores come from ESPN's unofficial feed, which can change without notice. Not affiliated with the Chicago Bears, the NFL or ESPN.
