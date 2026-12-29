const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { log, timer } = require('../lambda/log.js');
const { skill } = require('../lambda/index.js');
const { feed, setup, teardown, game, regularSeason } = require('./fake-espn.js');

let lines;
beforeEach(() => {
  setup();
  lines = [];
  console.log.mock.mockImplementation((line) => lines.push(line));
  console.error.mock.mockImplementation((line) => lines.push(line));
});
afterEach(() => {
  delete process.env.LOG_LEVEL;
  teardown();
});

test('formats one line, quoting anything unusual', () => {
  log.info('Hello', { id: 7, missing: undefined, text: 'two words', evil: 'a\nb', error: new Error('bad thing') });
  assert.deepEqual(lines, ['2026-10-20T12:00:00.000Z INFO  Hello id=7 text="two words" evil="a\\nb" error="bad thing"']);
  log.error('No message', { error: Object.assign(new Error(), { code: 'ECONNREFUSED' }) });
  log.error('Nothing at all', { error: new TypeError() });
  assert.match(lines[1], /ERROR No message error=ECONNREFUSED$/);
  assert.match(lines[2], /error=TypeError$/);
  assert.equal(typeof timer()(), 'number');
});

test('LOG_LEVEL hides less important lines, and a wrong value means info', () => {
  const shown = (level) => {
    process.env.LOG_LEVEL = level;
    lines = [];
    ['debug', 'info', 'warn', 'error'].forEach((l) => log[l](l));
    return lines.map((line) => line.split(' ').at(-1));
  };
  assert.deepEqual(shown('debug'), ['debug', 'info', 'warn', 'error']);
  assert.deepEqual(shown('loud'), ['info', 'warn', 'error']);
  assert.deepEqual(shown('error'), ['error']);
});

const invoke = (request) => skill.invoke({
  version: '1.0',
  session: { new: true, user: { userId: 'SECRET-USER' } },
  context: { System: { application: {}, apiAccessToken: 'SECRET-TOKEN', device: { deviceId: 'SECRET-DEVICE' } } },
  request,
});

test('logs the request, ESPN calls, game and reply, without personal data', async () => {
  feed.reply = regularSeason(game('2026-10-11T17:00Z', 31, 7));
  await invoke({ type: 'IntentRequest', locale: 'en-US', intent: { name: 'GetResultIntent' } });
  const all = lines.join('\n');
  assert.match(all, /INFO {2}Alexa request type=IntentRequest intent=GetResultIntent locale=en-US new=true/);
  assert.match(all, /INFO {2}ESPN call path=nfl\/scoreboard ms=\d+ kb=\d+/);
  assert.match(all, /WARN {2}No box score, skipping the roast game=2026-10-11T17:00Z/);
  assert.match(all, /INFO {2}Game id=2026-10-11T17:00Z bears=31 opponent="Green Bay Packers" them=7/);
  assert.match(all, /INFO {2}Reply ms=\d+ text="On Sunday, .* 31 to 7\. \[cheer\.mp3\] Their regular season record is 1 and 0\. Bear down!/);
  assert.doesNotMatch(all, /SECRET/);
});

test('logs why an ESPN call failed', async () => {
  feed.reply = () => ({ status: 503 });
  await invoke({ type: 'LaunchRequest' });
  assert.match(lines.join('\n'), /WARN {2}ESPN call failed path=nfl\/scoreboard ms=\d+ error="ESPN returned HTTP 503"/);
  assert.match(lines.join('\n'), /ERROR Score lookup failed/);
});

test('logs the end of a session, and what Alexa rejected', async () => {
  await invoke({ type: 'SessionEndedRequest', reason: 'USER_INITIATED' });
  assert.match(lines.join('\n'), /INFO {2}Session ended reason=USER_INITIATED/);
  await invoke({ type: 'SessionEndedRequest', reason: 'ERROR', error: { type: 'INVALID_RESPONSE', message: 'bad audio' } });
  assert.match(lines.join('\n'), /ERROR Alexa rejected a reply type=INVALID_RESPONSE error="bad audio"/);
});
