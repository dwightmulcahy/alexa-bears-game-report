// "Who is going to win?" A pessimistic forecast for the next Bears game.
const { answer } = require('./answer');
const {
  ESPN, TEAM_ID, getJson, getUpcoming,
} = require('./espn');
const { log } = require('./log');
const { pick } = require('./picker');

const FAVORED_LINES = [
  'The computers have clearly never watched the Bears.',
  'That is exactly the kind of number that comes before a disaster.',
  'Even Ditka thinks that is too high.',
  'They have never met a sure thing they could not ruin.',
];
const UNDERDOG_LINES = [
  'That seems generous.',
  'So there is a chance. It is just not a good one.',
  'The computer rounded up, out of pity.',
  'You have better odds of finding parking at Soldier Field.',
];
const REASONS = [
  'The offense will get lost on the way to the end zone.',
  'The defense will wave them through like airport security on a slow day.',
  'They will win the coin toss, and that will be the highlight.',
  'It will be close until the national anthem ends.',
  'They will suck, but they will suck with confidence.',
  'The punter will be named player of the game.',
];

// ESPN's win probability for the Bears, from 0 to 100. NaN if there is none.
async function getChance(id) {
  try {
    const { predictor } = await getJson(`${ESPN}/summary?event=${id}`, 2000);
    const bears = [predictor.homeTeam, predictor.awayTeam].find((t) => String(t.id) === TEAM_ID);
    return Math.round(Number(bears.gameProjection));
  } catch (err) {
    log.warn('No win probability', { game: id, error: err });
    return NaN;
  }
}

const random = (count) => Math.floor(Math.random() * count);

module.exports = answer('PredictionIntent', async () => {
  const { live, next } = await getUpcoming();
  const game = live || next;
  if (!game) return 'There is no Bears game to predict. That is their best chance of not losing.';

  const chance = await getChance(game.id);
  const odds = Number.isFinite(chance)
    ? `ESPN gives the Bears a ${chance} percent chance against the ${game.opponent}. ${pick(chance >= 50 ? FAVORED_LINES : UNDERDOG_LINES)}`
    : `The Bears play the ${game.opponent} next.`;
  const them = pick([20, 24, 27, 31, 34, 38, 45]);
  const us = 3 * random(5);
  return `${odds} My prediction: ${game.opponent} ${them}, Bears ${us}. ${pick(REASONS)}`;
});
