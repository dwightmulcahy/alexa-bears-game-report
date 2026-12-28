const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { skill } = require('../lambda/index.js');
const { feed, setup, teardown, game, regularSeason, withStats } = require('./fake-espn.js');

beforeEach(setup);
afterEach(teardown);

const ask = async () => (await skill.invoke({
  version: '1.0',
  session: {},
  context: { System: { application: {} } },
  request: { type: 'IntentRequest', intent: { name: 'PredictionIntent' } },
})).response.outputSpeech.ssml;
const chance = (bears) => ({
  body: JSON.stringify({ predictor: { homeTeam: { id: '99', gameProjection: '1' }, awayTeam: { id: '3', gameProjection: bears } } }),
});
const schedule = regularSeason(game('2026-10-25T17:00Z', undefined, undefined, 'pre'));

test('gives the ESPN chance, a jab, and a losing score', async () => {
  feed.reply = withStats(chance('61.7'), schedule);
  assert.equal(await ask(), '<speak>ESPN gives the Bears a 62 percent chance against the Green Bay Packers. The computers have clearly never watched the Bears. My prediction: Green Bay Packers 20, Bears 0. The offense will get lost on the way to the end zone.</speak>');
  feed.reply = withStats(chance('12.2'), schedule);
  assert.match(await ask(), /a 12 percent chance .* That seems generous\./);
});

test('works when the routine fires just after kickoff', async () => {
  feed.reply = withStats(chance('50'), regularSeason(game('2026-10-20T11:58Z', 0, 0, 'in')));
  assert.match(await ask(), /a 50 percent chance/);
});

test('still predicts a loss without a win probability', async () => {
  feed.reply = schedule;
  assert.match(await ask(), /The Bears play the Green Bay Packers next\. My prediction: Green Bay Packers \d+, Bears/);
});

test('no game to predict', async () => {
  feed.reply = regularSeason();
  assert.match(await ask(), /no Bears game to predict/);
});
