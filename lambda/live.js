// What to say while a Bears game is being played, outside halftime.
const { pick } = require('./picker');

const LOSING_LINES = [
  'There is still time to turn it off and save your evening.',
  'They are not out of it yet, but they are packing.',
  'Do not worry. It can always get worse, and it probably will.',
  'They suck in real time.',
  'Everything is going according to somebody else\'s plan.',
  'Ditka has started yelling at the television.',
];
const WINNING_LINES = [
  'Do not touch anything. Do not even breathe.',
  'They are winning. Please stay calm, this has happened before.',
  'Plenty of time left to blow it.',
  'Even Ditka is leaning forward.',
  'Enjoy it now, in case it does not last.',
  'Someone should tell them which team they are.',
];
const TIED_LINES = [
  'Nobody deserves to win this.',
  'Both teams are equally bad at this.',
  'It is a tie, which for the Bears is progress.',
  'Two teams, one ball, and no clue.',
];
const QUARTERS = ['first', 'second', 'third', 'fourth'];

function clockSpeech({ status, period, clock }) {
  if (!period) return '';
  const part = QUARTERS[period - 1] ? `the ${QUARTERS[period - 1]} quarter` : 'overtime';
  const [minutes, seconds] = String(clock).split(':').map(Number);
  if (status.name === 'STATUS_END_PERIOD' || !(minutes || seconds)) return `, at the end of ${part}`;
  const say = (n, unit) => (n ? [`${n} ${unit}${n === 1 ? '' : 's'}`] : []);
  return `, with ${[...say(minutes, 'minute'), ...say(seconds, 'second')].join(' and ')} left in ${part}`;
}

function liveSpeech(game) {
  const { us, them, opponent } = game;
  const clock = clockSpeech(game);
  if (us < them) return `The Bears are losing to the ${opponent}, ${them} to ${us}${clock}. ${pick(LOSING_LINES)}`;
  if (us > them) return `The Bears are beating the ${opponent}, ${us} to ${them}${clock}. ${pick(WINNING_LINES)}`;
  return `The Bears are tied with the ${opponent}, ${us} to ${them}${clock}. ${pick(TIED_LINES)}`;
}

module.exports = { liveSpeech };
