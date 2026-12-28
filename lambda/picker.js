// Picks random sayings without repeating recent ones. Memory lasts until the process restarts.
const recent = new Map();

// pool may be a filtered part of a list. Pass the full list as key so they share one memory.
function pickSome(pool, count, key = pool) {
  const used = recent.get(key) || [];
  const fresh = pool.filter((item) => !used.includes(item));
  const stale = used.filter((item) => pool.includes(item)); // oldest first
  const chosen = [];
  while (chosen.length < Math.min(count, pool.length)) {
    chosen.push(fresh.length
      ? fresh.splice(Math.floor(Math.random() * fresh.length), 1)[0]
      : stale.shift());
  }
  const history = [...used.filter((item) => !chosen.includes(item)), ...chosen];
  // Remember half the list, so the order stays random.
  recent.set(key, history.slice(Math.max(0, history.length - Math.floor(key.length / 2))));
  return chosen;
}
const pick = (list) => pickSome(list, 1)[0];
const forget = () => recent.clear();

module.exports = { pickSome, pick, forget };
