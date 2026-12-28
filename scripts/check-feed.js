// Checks that ESPN's live feed and the sounds still work the way the skill needs.
const fs = require('node:fs');
const path = require('node:path');
const espn = require('../lambda/espn');
const { skill, SOUNDS } = require('../lambda/index');

async function ask(request) {
  const { response } = await skill.invoke({
    version: '1.0',
    session: {},
    context: { System: { application: { applicationId: process.env.SKILL_ID } } },
    request,
  });
  return response.outputSpeech.ssml;
}

async function checkFeed() {
  const problems = [];
  const expect = (ok, problem) => { if (!ok) problems.push(problem); };
  const attempt = async (name, check) => {
    try { await check(); } catch (err) { problems.push(`${name}: ${err.message}`); }
  };

  await attempt('Scoreboard', async () => {
    const { events } = await espn.getJson(`${espn.ESPN}/scoreboard`);
    for (const e of events) {
      const [comp] = e.competitions;
      expect(Number.isInteger(e.season.type), `Scoreboard: game ${e.id} has no season type`);
      expect((comp.status || e.status).type.name, `Scoreboard: game ${e.id} has no status`);
      expect(comp.competitors.every((c) => c.id && c.score !== undefined), `Scoreboard: game ${e.id} has no scores`);
    }
  });
  await attempt('Schedule', async () => {
    const { last } = await espn.getLatest();
    if (!last) throw new Error('no finished Bears game');
    const stats = await espn.getStats(last.id);
    if (!stats) throw new Error(`no box score for game ${last.id}`);
    for (const [name, value] of Object.entries(stats)) {
      expect(Number.isFinite(value), `Box score: ${name} is missing or not a number`);
    }
  });
  await attempt('Skill', async () => {
    const speech = await ask({ type: 'LaunchRequest' });
    console.log(speech);
    expect(/the Bears (are|beat|lost to|tied)/.test(speech), `Skill: unexpected reply: ${speech}`);
  });
  await attempt('Sounds', async () => {
    const files = fs.readdirSync(path.join(__dirname, '../sounds')).filter((f) => f.endsWith('.mp3'));
    for (const url of files.map((f) => `${SOUNDS}/${f}`)) {
      const res = await fetch(url, { method: 'HEAD' });
      expect(res.ok, `Sound: HTTP ${res.status} for ${url}`);
    }
  });
  const { intents } = require('../skill-package/interactionModels/custom/en-US.json')
    .interactionModel.languageModel;
  for (const { name } of intents.filter((i) => !i.name.startsWith('AMAZON.') && i.name !== 'GetResultIntent')) {
    await attempt(name, async () => {
      const speech = await ask({ type: 'IntentRequest', intent: { name } });
      console.log(speech);
      expect(!/could not reach|undefined|NaN/.test(speech), `${name}: unexpected reply: ${speech}`);
    });
  }
  return problems;
}

async function main() {
  const problems = await checkFeed();
  if (problems.length) {
    console.error(problems.map((p) => `- ${p}`).join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Feed OK');
  }
}

module.exports = { checkFeed, main };
if (require.main === module) main();
