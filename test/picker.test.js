const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { pickSome, pick, forget } = require('../lambda/picker.js');

beforeEach(forget);

test('never repeats recent picks', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f'];
  const picks = Array.from({ length: 300 }, () => pick(list));
  for (let i = 3; i < picks.length; i += 1) assert.ok(!picks.slice(i - 3, i).includes(picks[i]));
  assert.equal(new Set(picks).size, 6);
});

test('several picks at once are all different, also from the previous time', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f'];
  const first = pickSome(list, 3);
  const second = pickSome(list, 3);
  assert.equal(new Set([...first, ...second]).size, 6);
});

test('a short pool reuses the oldest pick first and never returns blanks', () => {
  const list = ['a', 'b', 'c', 'd'];
  const [one] = pickSome(['a', 'b'], 1, list);
  const [two] = pickSome(['a', 'b'], 1, list);
  assert.notEqual(one, two);
  assert.deepEqual(pickSome(['a', 'b'], 1, list), [one]);
  assert.equal(pickSome(['a'], 3, list).length, 1);
  assert.deepEqual(pickSome([], 1, list), []);
});

test('a list of one keeps working', () => {
  const list = ['only'];
  assert.deepEqual([pick(list), pick(list)], ['only', 'only']);
});
