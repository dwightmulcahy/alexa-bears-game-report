const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { skill } = require('../lambda/index.js');
const { feed, setup, teardown, standings } = require('./fake-espn.js');

beforeEach(setup);
afterEach(teardown);

const ask = async () => (await skill.invoke({
  version: '1.0',
  session: {},
  context: { System: { application: {} } },
  request: { type: 'IntentRequest', intent: { name: 'StandingsIntent' } },
})).response.outputSpeech.ssml;

test('first place: division in order, and the playoff seed', async () => {
  feed.standings = standings({ seed: 2 });
  assert.equal(await ask(), '<speak>The Bears are first in the NFC North, at 12 and 3. Somebody has to be first. It is still a surprise. The Detroit Lions are 10 and 5. The Green Bay Packers are 8 and 6 and 1. The Minnesota Vikings are 4 and 11. Right now, they are the number 2 seed in the playoffs.</speak>');
});

test('other places and playoff situations', async () => {
  for (const [bears, expected] of [
    [{ seed: 6 }, /second in the NFC North, .* Not good, not terrible\. .* number 6 seed in the playoffs/],
    [{ seed: 10 }, /third in the NFC North, .* number 10 in the conference, and only 7 teams/],
    [{ seed: 16, clincher: 'e' }, /last in the NFC North, .* like a foundation\. .* out of the playoffs/],
    [{ seed: 1, clincher: 'z' }, /clinched a playoff spot, and they are the number 1 seed/],
  ]) {
    feed.standings = standings(bears);
    assert.match(await ask(), expected);
  }
});

test('says so when ESPN is down', async () => {
  feed.standings = { status: 500 };
  assert.match(await ask(), /could not reach ESPN/);
});
