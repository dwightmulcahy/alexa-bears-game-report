const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { checkFeed, main } = require('../scripts/check-feed.js');
const {
  feed, setup, teardown, game, regularSeason, scoreboard, withLive, boxscore, withStats,
} = require('./fake-espn.js');

let soundStatus;
beforeEach(() => {
  setup();
  soundStatus = 200;
  mock.method(globalThis, 'fetch', async () => ({ ok: soundStatus === 200, status: soundStatus }));
});
afterEach(() => {
  teardown();
  process.exitCode = undefined;
});

const board = () => scoreboard('9', '17', 'STATUS_SCHEDULED', { state: 'pre' });
const healthy = (live = board(), stats = boxscore()) => withStats(stats, withLive(live, game('2026-10-11T17:00Z', 31, 7)));

test('healthy feed: no problems', async () => {
  feed.reply = healthy();
  assert.deepEqual(await checkFeed(), []);
  await main();
  assert.equal(process.exitCode, undefined);
});

test('reports missing scoreboard fields', async () => {
  const live = board();
  live.events[0].season.type = 'regular';
  live.events[0].competitions[0].status.type.name = undefined;
  live.events[0].competitions[0].competitors[0].score = undefined;
  feed.reply = healthy(live);
  assert.equal((await checkFeed()).length, 3);
});

test('accepts status on the event', async () => {
  const live = board();
  for (const e of live.events) {
    e.status = e.competitions[0].status;
    delete e.competitions[0].status;
  }
  feed.reply = healthy(live);
  assert.deepEqual(await checkFeed(), []);
});

test('reports a missing or renamed box score number', async () => {
  feed.reply = healthy(board(), boxscore({ turnovers: '-' }));
  assert.deepEqual(await checkFeed(), ['Box score: turnovers is missing or not a number']);
  feed.reply = healthy(board(), { body: '{}' });
  assert.match((await checkFeed())[0], /no box score for game/);
});

test('reports no finished game, and an unexpected reply', async () => {
  feed.reply = withLive(board());
  const problems = await checkFeed();
  assert.match(problems[0], /no finished Bears game/);
  assert.match(problems[1], /unexpected reply/);
});

test('reports a missing sound', async () => {
  feed.reply = healthy();
  soundStatus = 404;
  const problems = await checkFeed();
  assert.equal(problems.length, 5);
  assert.match(problems[0], /HTTP 404 .*boo\.mp3/);
});

test('feed down: fails the run', async () => {
  feed.reply = () => ({ status: 500 });
  await main();
  assert.equal(process.exitCode, 1);
});

test('runs from the command line', () => {
  // Points ESPN at a closed port, so this never uses the network.
  const block = 'data:text/javascript,import https from "node:https"; const get = https.get; https.get = (u, o, cb) => get("https://127.0.0.1:1", o, cb);';
  const { status, stderr } = spawnSync(process.execPath, ['--import', block, path.join(__dirname, '../scripts/check-feed.js')], { encoding: 'utf8' });
  assert.equal(status, 1);
  assert.match(stderr, /- Scoreboard:/);
});
