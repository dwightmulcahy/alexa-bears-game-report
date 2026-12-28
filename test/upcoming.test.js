const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { getUpcoming } = require('../lambda/espn.js');
const { feed, setup, teardown, game, regularSeason } = require('./fake-espn.js');

beforeEach(setup);
afterEach(teardown);

test('finds the next game with its channels, and ignores finished ones', async () => {
  const next = game('2026-10-25T17:00Z', undefined, undefined, 'pre');
  const [comp] = next.competitions;
  comp.competitors[1].homeAway = 'home';
  comp.broadcasts = [{ media: { shortName: 'FOX' } }, { names: ['FOX', 'A&E'] }];
  feed.reply = regularSeason(game('2026-11-01T17:00Z', undefined, undefined, 'pre'), game('2026-10-11T17:00Z', 31, 7), next);
  const upcoming = await getUpcoming();
  assert.equal(upcoming.live, undefined);
  assert.equal(upcoming.next.id, '2026-10-25T17:00Z');
  assert.deepEqual(upcoming.next.channels, ['FOX', 'A&amp;E']);
  assert.equal(upcoming.next.home, true);
  assert.equal(upcoming.next.timeSet, true);
});

test('separates a game being played from the one after it', async () => {
  feed.reply = regularSeason(
    game('2026-10-20T10:00Z', 3, 0, 'in'),
    game('2026-10-13T10:00Z', undefined, undefined, 'pre'), // postponed, never played
    { ...game('2026-10-25T17:00Z', undefined, undefined, 'pre'), timeValid: false },
  );
  const { live, next } = await getUpcoming();
  assert.equal(live.id, '2026-10-20T10:00Z');
  assert.equal(next.id, '2026-10-25T17:00Z');
  assert.equal(next.timeSet, false);
  assert.deepEqual(next.channels, []);
});

test('looks at next season once this one is over', async () => {
  feed.reply = (url) => ({ events: url.endsWith('season=2027&seasontype=2') ? [game('2027-09-12T17:00Z', undefined, undefined, 'pre')] : [] });
  assert.equal((await getUpcoming(new Date('2027-06-01T12:00:00Z'))).next.id, '2027-09-12T17:00Z');
  feed.reply = () => ({ events: [] });
  assert.equal((await getUpcoming()).next, undefined);
});
