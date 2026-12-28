const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { skill } = require('../lambda/index.js');
const { feed, setup, teardown, game, regularSeason } = require('./fake-espn.js');

let zone;
let request;
beforeEach(() => {
  setup();
  zone = { ok: true, json: async () => 'America/Los_Angeles' };
  mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return zone;
  });
});
afterEach(teardown);

const ask = async () => (await skill.invoke({
  version: '1.0',
  session: {},
  context: { System: { application: {}, apiEndpoint: 'https://api.amazonalexa.com', apiAccessToken: 'token', device: { deviceId: 'echo' } } },
  request: { type: 'IntentRequest', intent: { name: 'NextGameIntent' } },
})).response.outputSpeech.ssml;

const upcoming = (channels, homeAway = 'away', extra = {}) => {
  const next = { ...game('2027-01-03T18:00Z', undefined, undefined, 'pre'), ...extra };
  next.competitions[0].competitors[1].homeAway = homeAway;
  next.competitions[0].broadcasts = channels.map((shortName) => ({ media: { shortName } }));
  return next;
};

test('gives opponent, time in the time zone of the Echo, and channels', async () => {
  feed.reply = regularSeason(upcoming(['ESPN', 'ABC', 'NFL Net']));
  assert.equal(await ask(), '<speak>The next Bears game is on the road against the Green Bay Packers, Sunday, January 3 at 10:00 AM. In the U.S., you can watch it on ESPN, ABC and NFL Network. Clear your schedule, and lower your expectations.</speak>');
  assert.equal(request.url, 'https://api.amazonalexa.com/v2/devices/echo/settings/System.timeZone');
  assert.equal(request.options.headers.Authorization, 'Bearer token');
});

test('falls back to Chicago time and says so', async () => {
  feed.reply = regularSeason(upcoming(['FOX'], 'home'));
  for (const broken of [{ ok: false, status: 403 }, { ok: true, json: async () => 'Mars/Crater' }]) {
    zone = broken;
    assert.match(await ask(), /at home against .* at 12:00 PM Chicago time\. In the U\.S\., you can watch it on FOX\./);
  }
});

test('time and channel not set yet', async () => {
  feed.reply = regularSeason(upcoming([], 'home', { timeValid: false }));
  assert.match(await ask(), /January 3\. The kickoff time is not set yet\. The channel has not been announced yet\./);
});

test('during a game, and with nothing left to play', async () => {
  feed.reply = regularSeason(game('2026-10-20T11:00Z', 3, 0, 'in'));
  assert.match(await ask(), /playing the Green Bay Packers right now\. ESPN has no other Bears game/);
});

test('says so when ESPN is down', async () => {
  feed.reply = () => ({ status: 500 });
  assert.match(await ask(), /could not reach ESPN/);
});
