const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { liveSpeech } = require('../lambda/live.js');
const { forget } = require('../lambda/picker.js');

beforeEach(forget);

const say = (us, them, period, clock, name = 'STATUS_IN_PROGRESS') => liveSpeech({
  us, them, period, clock, opponent: 'Detroit Lions', status: { name },
});

test('losing, winning and tied', () => {
  assert.match(say(9, 17, 3, '4:12'), /^The Bears are losing to the Detroit Lions, 17 to 9, with 4 minutes and 12 seconds left in the third quarter\. ./);
  assert.match(say(17, 9, 1, '1:01'), /^The Bears are beating the Detroit Lions, 17 to 9, with 1 minute and 1 second left in the first quarter\. ./);
  assert.match(say(7, 7, 5, '10:00'), /^The Bears are tied with the Detroit Lions, 7 to 7, with 10 minutes left in overtime\. ./);
});

test('under a minute, between quarters, and without a clock', () => {
  assert.match(say(9, 17, 4, '0:45'), /, with 45 seconds left in the fourth quarter\./);
  assert.match(say(9, 17, 1, '0:00', 'STATUS_END_PERIOD'), /, at the end of the first quarter\./);
  assert.match(say(9, 17, 4, '0:00'), /, at the end of the fourth quarter\./);
  assert.match(say(9, 17), /, 17 to 9\. /);
});
