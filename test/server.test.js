const { test, after, mock } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { once } = require('node:events');
const { spawn } = require('node:child_process');

const SKILL_ID = 'amzn1.ask.skill.00000000-0000-4000-8000-000000000000';
process.env.SKILL_ID = SKILL_ID;
const { skill } = require('../lambda/index.js');
const { createApp } = require('../server/index.js');

const servers = [];
after(() => servers.forEach((s) => s.close()));
async function start(options) {
  const server = createApp(skill, options).listen(0);
  servers.push(server);
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}
const post = (url, applicationId = SKILL_ID) => fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    version: '1.0',
    session: {},
    context: { System: { application: { applicationId } } },
    request: {
      type: 'IntentRequest',
      timestamp: new Date().toISOString(),
      intent: { name: 'AMAZON.HelpIntent' },
    },
  }),
});

test('answers a skill request', async () => {
  const res = await post(await start({ verify: false }));
  assert.equal(res.status, 200);
  assert.match((await res.json()).response.outputSpeech.ssml, /did the Bears win/);
});

test('rejects a request meant for another skill, and logs why', async () => {
  const error = mock.method(console, 'error', () => {});
  const res = await post(await start({ verify: false }), 'amzn1.ask.skill.other');
  assert.notEqual(res.status, 200);
  assert.match(error.mock.calls.at(-1).arguments[0], /WARN {2}Web request method=POST path=\/ status=500 ms=\d+ reason=".*[Ss]kill ID/);
  error.mock.restore();
});

test('rejects a request without an Alexa signature by default', async () => {
  assert.equal((await post(await start())).status, 400);
});

const run = (env) => spawn(process.execPath, [path.join(__dirname, '../server/index.js')], {
  env: { ...process.env, ...env },
});

test('process: starts, reports healthy, verifies signatures, stops on SIGTERM', async () => {
  const child = run({ PORT: '0', VERSION: 'v1.2.3', COMMIT: 'abc1234' });
  const [line] = await once(child.stdout, 'data');
  assert.match(String(line), / skill=v1\.2\.3 commit=abc1234 node=v/);
  const url = `http://127.0.0.1:${String(line).match(/port (\d+)/)[1]}`;
  assert.equal(await (await fetch(`${url}/health`)).text(), 'ok');
  assert.equal((await post(url)).status, 400);
  child.kill('SIGTERM');
  assert.deepEqual(await once(child, 'exit'), [0, null]);
});

test('process: refuses to start with a placeholder skill ID', async () => {
  const env = { ...process.env, SKILL_ID: 'amzn1.ask.skill.REPLACE-ME' };
  const child = spawn(process.execPath, [path.join(__dirname, '../server/index.js')], { env });
  assert.deepEqual(await once(child, 'exit'), [1, null]);
});
