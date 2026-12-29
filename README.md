# Bears Game Report

[![CI](https://github.com/dwightmulcahy/alexa-bears-game-report/actions/workflows/ci.yml/badge.svg)](https://github.com/dwightmulcahy/alexa-bears-game-report/actions/workflows/ci.yml)

Alexa skill that announces the Chicago Bears' last final score, then plays cheering and a victory line after a win. A loss gets an insult and a sound that fits the score: a sad trombone, a groan (10 or more points) or boos (21 or more). A tie gets crickets.

> "Alexa, ask bears game report did the Bears win"

After a final it also gives the regular season record, plus a backhanded compliment if it is a winning one.

It roasts the worst numbers in the box score, adds more insults for bigger losses, and has extra lines for the Packers, Vikings and Lions. It avoids recent sayings until it restarts.

Playoff games name the round, use their own sayings and give the playoff record. A playoff loss gets three insults, and a Super Bowl win gets double cheering.

Asked during halftime of a Bears game, it gives the halftime score and one insult, or a losing sound and three insults if they are losing.

> "Alexa, ask bears game report for the halftime report"

During the rest of a game it gives the live score and time left.

## What you can ask

Say "Alexa, ask bears game report" followed by one of these. "Alexa, open bears game report" gives the score.

| Topic | Questions | Answer |
|---|---|---|
| Score | "did the bears win"<br>"did the bears lose"<br>"did the bears win or lose"<br>"if the bears won"<br>"if the bears lost"<br>"how did the bears do"<br>"what was the bears score"<br>"what was the score"<br>"for the score"<br>"for the live score"<br>"what is the score"<br>"what is the score right now"<br>"are the bears winning"<br>"are the bears losing"<br>"who won the bears game"<br>"did they win"<br>"did they lose"<br>"for the halftime report"<br>"for the halftime score"<br>"what is the halftime score"<br>"how are the bears doing at halftime"<br>"how are the bears doing" | The live score during a game, the halftime report at halftime, or the last final score and season record. Every phrase here gives the same report. |
| Next game | "when do the bears play next"<br>"when do the bears play"<br>"when is the next bears game"<br>"when is the next game"<br>"for the next game"<br>"who do the bears play next"<br>"who are the bears playing next"<br>"what channel is the bears game on"<br>"what channel are the bears on"<br>"what channel is the next game on" | The opponent, kickoff in your Echo's time zone, and U.S. channels. |
| Prediction | "for a prediction"<br>"for the prediction"<br>"for your prediction"<br>"who is going to win"<br>"who will win"<br>"will the bears win"<br>"will the bears lose"<br>"are the bears going to win"<br>"are the bears going to lose" | ESPN's win probability for the next game, then a much worse forecast. |
| Standings | "for the standings"<br>"what are the standings"<br>"what place are the bears in"<br>"are the bears in first place"<br>"are the bears in the playoffs"<br>"are the bears going to make the playoffs"<br>"how is the division looking" | The Bears' place and record, the rest of the NFC North, and their playoff seed. |
| Help | "help" | An example of what to ask. |

Alexa also understands close variations of these.

## Hands-free with Alexa Routines

Alexa skills cannot start talking on their own, so use a routine to open this one. In the Alexa app, create two routines:

| When | Wait | Custom action |
|---|---|---|
| Game Halftime: Chicago Bears | 1 minute | `ask bears game report for the halftime report` |
| Game End: Chicago Bears | 5 minutes | `ask bears game report did the bears win` |

1. Under Alexa Will, add the Wait action, then the Custom action with the phrase above. Custom must be the last action.
2. Set Hear Alexa From to the Echo that should speak.

The wait gives ESPN's feed time to update. Adjust it if the report comes too early or too late.

Ask "for a prediction" to hear ESPN's win probability for the next game, followed by a much worse forecast. For a pregame routine, use the Custom action `ask bears game report for a prediction`.

## Install

Alexa-hosted skills closed to new projects on December 8, 2026, so host the code yourself, with Docker or on AWS Lambda.

### Register the skill and get its ID

Both hosting options need a Skill ID. You do not have to publish the skill or pay for a developer account.

1. Sign in at <https://developer.amazon.com/alexa/console/ask> with the same Amazon account as your Echo. The first time, accept the developer registration form.
2. Click **Create Skill**.
3. Enter the name `Bears Game Report`, choose **English (US)** as the primary locale, and click **Next**.
4. Choose **Other** as the type of experience, **Custom** as the model, and **Provision your own** as the hosting service. Click **Next**.
5. Choose the **Start from Scratch** template, click **Next**, then **Create Skill**. Wait for the build to finish.
6. Go back to the [skill list](https://developer.amazon.com/alexa/console/ask) and click **Copy Skill ID** under the skill's name.

The ID looks like `amzn1.ask.skill.12345678-abcd-1234-abcd-1234567890ab`. Use the whole value, including `amzn1.ask.skill.`. It stays the same when you edit or rebuild the skill. Deleting the skill and creating it again gives a new ID.

### Docker with a Cloudflare Tunnel

1. [Register the skill](#register-the-skill-and-get-its-id) and copy its Skill ID.
2. Put the Skill ID in `docker-compose.yml` and start it. On a QNAP NAS, paste the file into Container Station, Create Application.
3. Open `http://<host>:8585/health` on your network. It should say `ok`.
4. Cloudflare: add a published application route to your tunnel, for example `bears.example.com` to `http://<host>:8585`. Do not put Cloudflare Access in front of it.
5. Alexa console, Build, Endpoint: choose HTTPS, enter `https://bears.example.com/` as Default Region, choose the sub-domain (wildcard certificate) option, and save.
6. Alexa console, Build, JSON Editor: paste `skill-package/interactionModels/custom/en-US.json`, save, and build.
7. Alexa console, Test: set the skill to Development.

If Alexa gets no response, look in Cloudflare Security Events: Bot Fight Mode can block Alexa. The server only accepts requests signed by Amazon for your Skill ID. To update, pull the `latest` image and recreate the container.

#### Logs

See them in Container Station, or run `docker logs -f bears-game-report`. Times are UTC. Each line shows one event:

| Message | Meaning |
|---|---|
| `Listening on port` | The server started. `skill` is the release version, such as `v0.3.0`. `v0.3.0-2-gabc1234` means two commits after that release. |
| `Alexa request`, `Reply` | What Alexa asked, what it was told, and how long it took. Alexa gives up after 8 seconds. |
| `Game` | The game and score the report is based on. |
| `ESPN call`, `ESPN call failed` | Each request to ESPN. |
| `Web request` with `status=400` or `404` | Not a request signed by Amazon, usually a bot. |
| `Web request` with `status=500` | A real Alexa request that failed. `reason` says why, such as a wrong Skill ID. |
| `Alexa rejected a reply` | Alexa could not play the answer. |

No `Alexa request` line when you talk to the skill means the request never reached the server, so check Cloudflare and the endpoint in the Alexa console. Set `LOG_LEVEL: debug` to also see health checks and successful web requests. Logs never include your Amazon user ID, device ID or access tokens.

### AWS Lambda

1. Run `npm ci && npm run package` to build `lambda.zip`.
2. [Register the skill](#register-the-skill-and-get-its-id) and copy its Skill ID.
3. AWS Lambda console, region us-east-1: create a Node.js 24.x function, then upload `lambda.zip`.
4. Lambda, Configuration, General configuration: set the timeout to 10 seconds and memory to 512 MB. The default 3 seconds is too short.
5. Lambda, Add trigger: Alexa, Alexa Skills Kit, and paste the Skill ID. Copy the function ARN.
6. Alexa console, Build, Endpoint: choose AWS Lambda ARN, paste the ARN into Default Region, and save.
7. Alexa console, Build, JSON Editor: paste `skill-package/interactionModels/custom/en-US.json`, save, and build.
8. Alexa console, Test: set the skill to Development.

## Release

Changes go to `main` through pull requests. The `release` branch holds what is live. To release what is on `main`:

```sh
git checkout main && git pull
git checkout release && git merge main
git tag v0.3.0
git push origin release v0.3.0
```

CI tests it, then publishes these images:

| Image tag | What it is |
|---|---|
| `latest` | The newest commit on `release`. `docker-compose.yml` uses this one. |
| `v0.3.0` | That release. Use it to stay on one version. |
| `main` | The newest commit on `main`, not released yet. |

## Edit

- Sayings: `lambda/sayings.js`. `STAT_LINES` are roasts from the box score, and `RIVALS` holds the Packers, Vikings and Lions lines.
- Sounds: MP3, 48 kbps, 24 kHz, same filenames. `sounds/generate.py` (needs numpy) writes the source WAV files. After pushing a new sound, update the commit in `SOUNDS` in `lambda/index.js`.

## Test

```sh
npm ci
npm run coverage
```

CI runs the same command on every pull request and push to `main`, and fails below 100% coverage. Tests use simulated scores. Live scores come from ESPN's unofficial feed, which can change without notice. 

The Feed check workflow runs the skill against the live feed every day and opens a GitHub issue if something breaks. Run it yourself with `npm run check-feed`. GitHub pauses scheduled workflows after 60 days without repository activity.

Not affiliated with the Chicago Bears, the NFL or ESPN.
